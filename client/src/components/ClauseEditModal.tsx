import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { ClauseCounselStatus, ClauseTableRow } from "../lib/clause-review";
import type { copy, UiLocale } from "../copy";
import { accentBtn, secondaryBtn } from "./ui";

type T = (typeof copy)[UiLocale];

export function ClauseEditModal({
  t,
  locale,
  row,
  onClose,
  onSave,
}: {
  t: T;
  locale: UiLocale;
  row: ClauseTableRow;
  onClose: () => void;
  onSave: (input: {
    status: ClauseCounselStatus;
    title: string;
    text: string;
    note: string;
  }) => void;
}) {
  const titleId = useId();
  const panelRef = useRef<HTMLElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const [title, setTitle] = useState(row.displayTitle);
  const [text, setText] = useState(row.displayText);
  const [note, setNote] = useState(row.note);
  const [status, setStatus] = useState<ClauseCounselStatus>(
    row.counsel === "pending" ? "edited" : row.counsel,
  );

  useEffect(() => {
    setTitle(row.displayTitle);
    setText(row.displayText);
    setNote(row.note);
    setStatus(row.counsel === "pending" ? "edited" : row.counsel);
  }, [row]);

  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeRef.current?.focus();
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function onKey(event: KeyboardEvent): void {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = originalOverflow;
      previous?.focus();
    };
  }, [onClose]);

  return createPortal(
    <div className="inspector-layer clause-edit-layer" role="presentation">
      <button type="button" className="inspector-backdrop" aria-label={t.clauseEditClose} onClick={onClose} />
      <aside
        ref={panelRef}
        className="inspector-sheet clause-edit-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        dir={locale === "ar" ? "rtl" : "ltr"}
      >
        <header className="clause-edit-head">
          <div>
            <p className="clause-edit-kicker">{t.clauseEditKicker}</p>
            <h2 id={titleId} className="clause-edit-title">
              {t.clauseIndexLabel.replace("{n}", String(row.index))} · {row.clause.category}
            </h2>
          </div>
          <button ref={closeRef} type="button" className="clause-edit-close" onClick={onClose}>
            ×
          </button>
        </header>

        <div className="clause-edit-body">
          <label className="clause-edit-field">
            <span>{t.clauseEditTitle}</span>
            <input
              className="clause-edit-input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              dir="auto"
            />
          </label>
          <label className="clause-edit-field">
            <span>{t.clauseEditText}</span>
            <textarea
              className="clause-edit-textarea"
              rows={10}
              value={text}
              onChange={(e) => setText(e.target.value)}
              dir="auto"
            />
          </label>
          <label className="clause-edit-field">
            <span>{t.clauseEditNote}</span>
            <textarea
              className="clause-edit-textarea is-note"
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              dir="auto"
              placeholder={t.clauseEditNoteHint}
            />
          </label>

          <fieldset className="clause-edit-status">
            <legend>{t.clauseEditStatus}</legend>
            {(
              [
                ["edited", t.clauseStatusEdited],
                ["approved", t.clauseStatusApproved],
                ["rejected", t.clauseStatusRejected],
                ["pending", t.clauseStatusPending],
              ] as const
            ).map(([value, label]) => (
              <label key={value} className={`clause-edit-status-option ${status === value ? "is-active" : ""}`}>
                <input
                  type="radio"
                  name="clause-status"
                  value={value}
                  checked={status === value}
                  onChange={() => setStatus(value)}
                />
                {label}
              </label>
            ))}
          </fieldset>
        </div>

        <footer className="clause-edit-foot">
          <button type="button" className={secondaryBtn} onClick={onClose}>
            {t.clauseEditClose}
          </button>
          <button
            type="button"
            className={accentBtn}
            onClick={() =>
              onSave({
                status,
                title: title.trim(),
                text: text.trim(),
                note: note.trim(),
              })
            }
          >
            {t.clauseEditSave}
          </button>
        </footer>
      </aside>
    </div>,
    document.body,
  );
}
