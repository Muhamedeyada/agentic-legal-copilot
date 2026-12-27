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

function isUploadUuid(id: string): boolean {
  return /^upload-[0-9a-f-]{8,}$/i.test(id);
}

function isArabicText(text: string): boolean {
  const ar = (text.match(/[\u0600-\u06FF]/g) ?? []).length;
  const en = (text.match(/[A-Za-z]/g) ?? []).length;
  return ar > 0 && ar >= en;
}

function cleanExcerptText(text: string): string {
  return text.replace(/^#+\s*/gm, "").trim().slice(0, 1400);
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
        excerpt: cleanExcerptText(part.text),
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
      return this.askScopedContract(query, documentId, input.language, topK);
    }

    return this.askLibrary(query, input.language, topK);
  }

  private async askScopedContract(
    query: string,
    documentId: string,
    language: "ar" | "en" | undefined,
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

    const ar = isArabicText(query) || (!query.match(/[A-Za-z]/) && language === "ar");
    const docName = isUploadUuid(doc.id) ? doc.title : `${doc.title} (${doc.id})`;
    const header = ar
      ? `النتائج المطابقة داخل العقد «${docName}» (${ranked.length} بنود داعمة):`
      : `Supporting clauses from "${docName}" (${ranked.length} excerpts):`;

    return {
      answer: formatAnswer(header, ranked, ar, true),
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
    const docTitles = new Map<string, string>();
    const summaries = await this.catalog.list();
    const limited = summaries.slice(0, MAX_LIBRARY_DOCS);

    for (const summary of limited) {
      const doc = await this.catalog.get(summary.id);
      if (doc) {
        docTitles.set(doc.id, doc.title);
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
          excerpt: cleanExcerptText(clause.text),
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

    const ar = isArabicText(query) || (!query.match(/[A-Za-z]/) && language === "ar");
    const header = ar
      ? `النتائج المطابقة في مكتبة العقود (${ranked.length} نصوص داعمة):`
      : `Supporting excerpts from your contract library (${ranked.length} excerpts):`;

    return {
      answer: formatAnswer(header, ranked, ar, false, docTitles),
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

function formatAnswer(
  header: string,
  ranked: readonly RagCitation[],
  arabic: boolean,
  singleContract: boolean,
  docTitles?: ReadonlyMap<string, string>,
): string {
  const lines = ranked.map((c) => {
    const title =
      c.source === "playbook"
        ? arabic
          ? `${c.locator} (دليل المراجعة)`
          : `${c.locator} (Playbook)`
        : singleContract
          ? c.locator
          : `${docTitles?.get(c.documentId) ?? (isUploadUuid(c.documentId) ? "" : c.documentId)}${
              docTitles?.get(c.documentId) || !isUploadUuid(c.documentId) ? " · " : ""
            }${c.locator}`;
    return `- **${title}:** ${c.excerpt}`;
  });
  return [header, "", lines.join("\n")].join("\n");
}
