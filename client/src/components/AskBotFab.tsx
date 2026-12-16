import { useEffect, useId, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { copy } from "../copy";
import { useLocale } from "../locale";
import { useReview } from "../context/ReviewContext";
import { AskBotIcon } from "./AskBotIcon";
import { ArrowRightIcon, XIcon } from "./Icons";
import { RagChat } from "./RagChat";
import { secondaryBtn } from "./ui";

export function AskBotFab() {
  const { locale } = useLocale();
  const t = copy[locale];
  const review = useReview();
  const location = useLocation();
  const panelId = useId();
  const [open, setOpen] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const onResearch = location.pathname.startsWith("/review/research");

  useEffect(() => {
    if (onResearch) setOpen(false);
  }, [onResearch]);

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    function onPointer(e: MouseEvent) {
      const target = e.target as Node | null;
      if (!target) return;
      if (panelRef.current?.contains(target)) return;
      const fab = document.getElementById("ask-bot-fab");
      if (fab?.contains(target)) return;
      setOpen(false);
    }
    window.addEventListener("keydown", onKey);
    window.addEventListener("mousedown", onPointer);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("mousedown", onPointer);
    };
  }, [open]);

  if (onResearch) return null;

  return (
    <div className="ask-bot" dir={locale === "ar" ? "rtl" : "ltr"}>
      {open ? (
        <div
          id={panelId}
          ref={panelRef}
          className="ask-bot-panel"
          role="dialog"
          aria-label={t.rag}
        >
          <div className="ask-bot-panel-top">
            <p className="ask-bot-panel-title">
              <span className="ask-bot-badge-icon" aria-hidden="true">
                <AskBotIcon size={16} />
              </span>
              <span>{t.askBotTitle}</span>
            </p>
            <button
              type="button"
              className="ask-bot-close"
              aria-label={t.askBotClose}
              onClick={() => setOpen(false)}
            >
              <XIcon size={16} />
            </button>
          </div>
          <div className="ask-bot-panel-body">
            <RagChat
              t={t}
              locale={locale}
              compact
              {...(review.selected
                ? { documentId: review.selected.id, documentTitle: review.selected.title }
                : {})}
              result={review.rag}
              busy={review.ragBusy}
              streamText={review.ragStreamText}
              streamPhase={review.ragStreamPhase}
              onAsk={review.handleAsk}
            />
          </div>
          <div className="ask-bot-panel-foot">
            <Link to="/review/research" className={secondaryBtn} onClick={() => setOpen(false)}>
              <span>{t.askBotOpenPage}</span>
              <ArrowRightIcon size={15} className="rtl-flip" />
            </Link>
          </div>
        </div>
      ) : null}

      <button
        id="ask-bot-fab"
        type="button"
        className={`ask-bot-fab ${open ? "is-open" : ""}`}
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={open ? t.askBotClose : t.askBotOpen}
        onClick={() => setOpen((v) => !v)}
      >
        {open ? <XIcon size={20} /> : <AskBotIcon size={22} />}
      </button>
    </div>
  );
}
