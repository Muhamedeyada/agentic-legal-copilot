import { useMemo, useState, type DragEvent } from "react";
import type { ContractRecord, ContractSummary, ExtractedClause, RiskFinding, RiskSeverity } from "../api/types";
import type { copy, UiLocale } from "../copy";
import { useCitationFocus } from "../citation-focus";
import { CheckIcon, FileTextIcon, FolderIcon, UploadCloudIcon } from "./Icons";
import { focusRing, severityBadge, severityRank, tone } from "./ui";

type T = (typeof copy)[UiLocale];

const ACCEPTED = /\.(pdf|docx|txt|md|markdown)$/i;

const dotClass: Record<RiskSeverity, string> = {
  critical: "bg-red-500",
  high: "bg-amber-500",
  medium: "bg-blue-500",
  low: "bg-slate-400 dark:bg-slate-500",
};

export function worstSeverity(findings: readonly RiskFinding[]): RiskSeverity | null {
  return findings.reduce<RiskSeverity | null>(
    (worst, f) => (worst === null || severityRank[f.severity] > severityRank[worst] ? f.severity : worst),
    null,
  );
}

export function DocumentNavigator({
  t,
  items,
  selected,
  clauses,
  findings,
  loadingList,
  loadingClauses,
  onSelect,
  onUpload,
  variant = "navigator",
}: {
  t: T;
  items: ContractSummary[];
  selected: ContractRecord | null;
  clauses: readonly ExtractedClause[];
  findings: readonly RiskFinding[];
  loadingList: boolean;
  loadingClauses: boolean;
  onSelect: (id: string) => void;
  onUpload: (file: File) => void;
  variant?: "picker" | "navigator";
}) {
  const { focusedClauseId, focusClauseId } = useCitationFocus();
  const corpus = items.filter((i) => i.source === "corpus");
  const uploads = items.filter((i) => i.source === "upload");
  const omissions = findings.filter((f) => f.omitted);
  const worst = worstSeverity(findings);
  const showClauses = variant === "navigator";
  const [listOpen, setListOpen] = useState(variant === "picker");

  const severityByClause = useMemo(() => {
    const map = new Map<string, RiskSeverity>();
    for (const f of findings) {
      const prev = map.get(f.clauseId);
      if (!f.omitted && (!prev || severityRank[f.severity] > severityRank[prev])) {
        map.set(f.clauseId, f.severity);
      }
    }
    return map;
  }, [findings]);

  function pick(id: string): void {
    onSelect(id);
    if (variant === "navigator") {
      setListOpen(false);
    }
  }

  return (
    <div className={`doc-nav${variant === "picker" ? " is-picker" : ""}`}>
      <div className="doc-nav-head">
        <div className="doc-nav-head-row">
          <h2 className="doc-nav-title">
            <FolderIcon size={15} className="doc-nav-title-icon" />
            <span>{t.explorer}</span>
            {items.length > 0 ? <span className="doc-nav-count">{items.length}</span> : null}
          </h2>
          {variant === "navigator" && selected ? (
            <button type="button" className="doc-nav-toggle" onClick={() => setListOpen((v) => !v)}>
              {listOpen ? t.docNavHideList : t.docNavChangeContract}
            </button>
          ) : null}
        </div>

        {selected && !listOpen ? (
          <div className="doc-nav-selected">
            <p className="doc-nav-selected-title" dir="auto">
              {selected.title}
            </p>
            <div className="doc-nav-chips">
              {selected.contractType ? <span className="meta-chip">{selected.contractType}</span> : null}
              <span className="meta-chip">{selected.language === "ar" ? "AR · RTL" : "EN · LTR"}</span>
              {selected.source === "upload" ? <span className="meta-chip">{t.uploaded}</span> : null}
              {worst ? (
                <span className={`type-caption inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-bold uppercase ${severityBadge[worst]}`}>
                  {t.severity[worst]}
                  <span className="tabular-nums opacity-80">
                    · {findings.filter((f) => f.severity === worst).length}
                  </span>
                </span>
              ) : selected.highRisk ? (
                <span className={`type-caption inline-flex rounded-full px-2.5 py-0.5 font-bold uppercase ${tone.danger.box} ${tone.danger.text}`}>
                  {t.highRisk}
                </span>
              ) : null}
            </div>
          </div>
        ) : null}
      </div>

      {listOpen || variant === "picker" ? (
        <div className={`doc-nav-list-wrap ${variant === "picker" ? "is-picker" : ""}`}>
          {loadingList ? (
            <div className="doc-nav-skeleton">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="skeleton h-14 w-full rounded-xl" />
              ))}
            </div>
          ) : items.length === 0 ? (
            <p className="doc-nav-empty">{t.noContract}</p>
          ) : (
            <div className="doc-nav-groups">
              {corpus.length > 0 ? (
                <ContractGroup
                  label={t.corpus}
                  items={corpus}
                  selectedId={selected?.id}
                  highRiskLabel={t.highRisk}
                  onSelect={pick}
                />
              ) : null}
              {uploads.length > 0 ? (
                <ContractGroup
                  label={t.uploaded}
                  items={uploads}
                  selectedId={selected?.id}
                  highRiskLabel={t.highRisk}
                  onSelect={pick}
                />
              ) : null}
            </div>
          )}
        </div>
      ) : null}

      {showClauses ? (
        <div className="doc-nav-clauses ws-pane-scroll">
          <nav aria-label={t.clauseIndex} className="doc-clause-nav">
            <p className="doc-clause-head">
              <span>{t.clauseIndex}</span>
              {clauses.length > 0 ? (
                <span className="doc-clause-count tabular-nums">
                  {clauses.length} {t.clausesUnit}
                </span>
              ) : null}
            </p>
            {loadingClauses ? (
              <div className="doc-nav-skeleton px-3">
                {[0, 1, 2, 3, 4].map((i) => (
                  <div key={i} className="skeleton h-8 w-full rounded-lg" />
                ))}
              </div>
            ) : clauses.length === 0 ? (
              <p className="doc-nav-empty">{selected ? t.emptyRisks : t.noContract}</p>
            ) : (
              <ol className="doc-clause-list">
                {clauses.map((c, index) => {
                  const severity = severityByClause.get(c.id);
                  return (
                    <li key={c.id}>
                      <button
                        type="button"
                        className={`clause-nav-item w-full text-start ${focusRing} focus-visible:ring-inset`}
                        data-active={focusedClauseId === c.id}
                        dir={c.language === "ar" ? "rtl" : "ltr"}
                        onClick={() => focusClauseId(c.id)}
                      >
                        <span className="clause-nav-index">{String(index + 1).padStart(2, "0")}</span>
                        <span className="clause-nav-label">
                          {c.heading.replace(/^#+\s*/, "") || c.title}
                        </span>
                        {severity && severity !== "low" ? (
                          <span className={`clause-nav-dot ${dotClass[severity]}`} title={t.severity[severity]} />
                        ) : null}
                      </button>
                    </li>
                  );
                })}
              </ol>
            )}
          </nav>

          {omissions.length > 0 ? (
            <div className="px-3 pb-3">
              <div className={`rounded-xl p-3 ${tone.danger.box}`} role="note">
                <p className={`type-kicker ${tone.danger.text}`}>{t.filterMissing}</p>
                <ul className="mt-1.5 space-y-1">
                  {omissions.map((f) => (
                    <li key={f.id} className={`type-label ${tone.danger.text}`}>
                      {t.category[f.category]}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      <div className="doc-nav-upload">
        <UploadDropzone t={t} onUpload={onUpload} />
      </div>
    </div>
  );
}

function ContractGroup({
  label,
  items,
  selectedId,
  highRiskLabel,
  onSelect,
}: {
  label: string;
  items: ContractSummary[];
  selectedId?: string;
  highRiskLabel: string;
  onSelect: (id: string) => void;
}) {
  return (
    <section className="doc-contract-group">
      <h3 className="doc-contract-group-label">{label}</h3>
      <ul className="doc-contract-list">
        {items.map((c) => {
          const active = c.id === selectedId;
          return (
            <li key={c.id}>
              <button
                type="button"
                className={`doc-contract-card ${focusRing} ${active ? "is-active" : ""}`}
                aria-current={active ? "true" : undefined}
                onClick={() => onSelect(c.id)}
              >
                <span className="doc-contract-icon" aria-hidden="true">
                  {c.source === "upload" ? <UploadCloudIcon size={16} /> : <FileTextIcon size={16} />}
                </span>
                <span className="doc-contract-body">
                  <span className="doc-contract-title" dir="auto">
                    {c.title}
                  </span>
                  <span className="doc-contract-meta">
                    <span className="doc-contract-pill">{c.language.toUpperCase()}</span>
                    {c.contractType ? <span className="doc-contract-pill">{c.contractType}</span> : null}
                    {c.highRisk ? <span className="doc-contract-risk">{highRiskLabel}</span> : null}
                  </span>
                </span>
                {active ? (
                  <span className="doc-contract-check" aria-hidden="true">
                    <CheckIcon size={15} />
                  </span>
                ) : null}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function UploadDropzone({ t, onUpload }: { t: T; onUpload: (file: File) => void }) {
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function accept(file: File | undefined): void {
    if (!file) return;
    if (!ACCEPTED.test(file.name)) {
      setError(t.dropInvalid);
      return;
    }
    setError(null);
    onUpload(file);
  }

  function onDragOver(event: DragEvent<HTMLLabelElement>): void {
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
    setDragging(true);
  }

  function onDrop(event: DragEvent<HTMLLabelElement>): void {
    event.preventDefault();
    setDragging(false);
    accept(event.dataTransfer.files[0]);
  }

  return (
    <>
      <label
        className="dropzone block has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-[color-mix(in_oklab,var(--accent)_55%,transparent)]"
        data-drag={dragging}
        onDragEnter={onDragOver}
        onDragOver={onDragOver}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false);
        }}
        onDrop={onDrop}
      >
        <span className="dropzone-icon-wrap" aria-hidden="true">
          <UploadCloudIcon size={18} />
        </span>
        <p className="type-label text-ink">{t.upload}</p>
        <p className="type-caption mt-0.5 text-muted">{t.dropHint}</p>
        <input
          type="file"
          accept=".pdf,.docx,.txt,.md,.markdown,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain,text/markdown"
          className="sr-only"
          onChange={(e) => {
            accept(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </label>
      {error ? (
        <p role="alert" className="type-caption mt-1.5 font-medium text-red-700 dark:text-red-400">
          {error}
        </p>
      ) : null}
    </>
  );
}
