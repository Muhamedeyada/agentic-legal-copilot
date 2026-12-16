import { splitClauses } from "../../domain/chunking/split-clauses.js";
import { queryCoverage } from "../../domain/retrieval/arabic-normalize.js";
import { expandBilingualQuery } from "../../domain/retrieval/bilingual-expand.js";
import type {
  ContractCatalogPort,
  ContractRecord,
} from "../../domain/ports/contract-catalog.port.js";
import type { PlaybookPort } from "../../domain/ports/playbook.port.js";
import type { EmbeddingPort } from "../../domain/ports/embedding.port.js";
import { HybridRanker, MIN_FUSED_SCORE, type HybridCandidate } from "../retrieval/hybrid-rank.js";

export interface RagCitation {
  readonly chunkId: string;
  readonly documentId: string;
  readonly source: "contract" | "playbook";
  readonly locator: string;
  readonly excerpt: string;
  readonly language: "ar" | "en";
  readonly score: number;
}

export interface RagAnswer {
  readonly answer: string;
  readonly refused: boolean;
  readonly reason?: string;
  readonly citations: readonly RagCitation[];
  readonly scope?: "contract" | "library";
}

export type RagScope = "contract" | "library";

export interface DirectRagInput {
  readonly query: string;
  readonly language?: "ar" | "en";
  readonly documentId?: string;
  readonly scope?: RagScope;
  readonly topK?: number;
}

const MIN_LEXICAL = 0.22;
const MAX_LIBRARY_DOCS = 80;

type CandidateRow = HybridCandidate & { citation: Omit<RagCitation, "score"> };

function refuse(reason: string, citations: readonly RagCitation[] = []): RagAnswer {
  return {
    answer: "",
    refused: true,
    reason,
    citations,
  };
}

function lexicalScore(query: string, expanded: string, heading: string, blob: string): number {
  const body = Math.max(queryCoverage(query, blob), queryCoverage(expanded, blob));
  const titleBoost = 0.3 * Math.max(queryCoverage(query, heading), queryCoverage(expanded, heading));
  return body + titleBoost;
}

function pushContractChunks(doc: ContractRecord, query: string, expanded: string, into: CandidateRow[]): void {
  for (const [index, part] of splitClauses(doc.text).entries()) {
    const rawHeading = part.heading || part.title || doc.title;
    const heading = rawHeading.replace(/^#+\s*/, "").trim() || doc.title;
    const blob = `${heading} ${part.text}`;
    const chunkId = `${doc.id}:clause:${index + 1}`;
    into.push({
      id: chunkId,
      text: blob,
      lexicalRelevance: lexicalScore(query, expanded, heading, blob),
      citation: {
        chunkId,
        documentId: doc.id,
        source: "contract",
        locator: heading,
        excerpt: part.text.slice(0, 1400),
        language: part.language === "ar" ? "ar" : "en",
      },
    });
  }
}

export class DirectRagUseCase {
  private readonly ranker: HybridRanker;

  constructor(
    private readonly catalog: ContractCatalogPort,
    private readonly playbook: PlaybookPort,
    embeddings?: EmbeddingPort,
  ) {
    this.ranker = new HybridRanker(embeddings);
  }

  async ask(input: DirectRagInput): Promise<RagAnswer> {
    const query = input.query.trim();
    if (query.length === 0) {
      return refuse("not_enough_information");
    }

    const topK = input.topK ?? 6;
    const scope: RagScope =
      input.scope === "library" ? "library" : input.documentId?.trim() ? "contract" : "library";

    if (scope === "contract") {
      const documentId = input.documentId?.trim();
      if (!documentId) {
        return refuse("document_required");
      }
      return this.askScopedContract(query, documentId, topK);
    }

    return this.askLibrary(query, input.language, topK);
  }

  private async askScopedContract(
    query: string,
    documentId: string,
    topK: number,
  ): Promise<RagAnswer> {
    const doc = await this.catalog.get(documentId);
    if (!doc) {
      return refuse("document_not_found");
    }

    const expanded = expandBilingualQuery(query);
    const candidates: CandidateRow[] = [];
    pushContractChunks(doc, query, expanded, candidates);
    if (candidates.length === 0) {
      return refuse("not_enough_information");
    }

    const ranked = await this.rankAndFilter(expanded, candidates, topK, (c) => c.documentId === documentId);
    const best = ranked[0];
    if (!best || best.score < MIN_FUSED_SCORE) {
      return { ...refuse("not_enough_information", ranked), scope: "contract" };
    }

    return {
      answer: formatAnswer(
        `Scoped to opened contract ${documentId} only. Retrieved ${ranked.length} supporting chunk(s).`,
        ranked,
      ),
      refused: false,
      citations: ranked,
      scope: "contract",
    };
  }

  private async askLibrary(
    query: string,
    language: "ar" | "en" | undefined,
    topK: number,
  ): Promise<RagAnswer> {
    const expanded = expandBilingualQuery(query);
    const candidates: CandidateRow[] = [];
    const summaries = await this.catalog.list();
    const limited = summaries.slice(0, MAX_LIBRARY_DOCS);

    for (const summary of limited) {
      const doc = await this.catalog.get(summary.id);
      if (doc) {
        pushContractChunks(doc, query, expanded, candidates);
      }
    }

    const playbook = await this.playbook.list();
    for (const clause of playbook) {
      if (language && clause.language !== language) continue;
      const blob = `${clause.title} ${clause.text}`;
      candidates.push({
        id: clause.id,
        text: blob,
        lexicalRelevance: lexicalScore(query, expanded, clause.title, blob),
        citation: {
          chunkId: clause.id,
          documentId: clause.id,
          source: "playbook",
          locator: clause.title,
          excerpt: clause.text.slice(0, 1400),
          language: clause.language,
        },
      });
    }

    if (candidates.length === 0) {
      return { ...refuse("not_enough_information"), scope: "library" };
    }

    const allowedIds = new Set(candidates.map((c) => c.id));
    const ranked = await this.rankAndFilter(expanded, candidates, topK, (c) => allowedIds.has(c.chunkId));
    const best = ranked[0];
    if (!best || best.score < MIN_FUSED_SCORE) {
      return { ...refuse("not_enough_information", ranked), scope: "library" };
    }

    const contractHits = new Set(ranked.filter((c) => c.source === "contract").map((c) => c.documentId));
    return {
      answer: formatAnswer(
        `Library search across ${limited.length} contract(s)` +
          (contractHits.size ? ` · hits in ${contractHits.size} file(s)` : "") +
          `. Retrieved ${ranked.length} supporting chunk(s).`,
        ranked,
      ),
      refused: false,
      citations: ranked,
      scope: "library",
    };
  }

  private async rankAndFilter(
    query: string,
    candidates: CandidateRow[],
    topK: number,
    keep: (citation: RagCitation) => boolean,
  ): Promise<RagCitation[]> {
    const byId = new Map(candidates.map((c) => [c.id, c.citation]));
    const hits = await this.ranker.rank(candidates, {
      query,
      minLexicalRelevance: MIN_LEXICAL,
      minDenseSimilarity: 0,
    });
    return hits.slice(0, topK).flatMap((hit) => {
      const citation = byId.get(hit.id);
      if (!citation) return [];
      const scored = { ...citation, score: hit.score };
      return keep(scored) ? [scored] : [];
    });
  }
}

function formatAnswer(header: string, ranked: readonly RagCitation[]): string {
  const lines = ranked.map((c, i) => {
    const docLabel = c.source === "contract" ? c.documentId : "playbook";
    return `${i + 1}. [${docLabel} · ${c.locator}] ${c.excerpt}`;
  });
  return [
    header,
    "Use the citations; do not treat this as legal advice.",
    "",
    lines.join("\n\n"),
  ].join("\n");
}
