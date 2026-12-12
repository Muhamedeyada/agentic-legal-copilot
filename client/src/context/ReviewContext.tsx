import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from "react";
import { copy } from "../copy";
import { useLocale } from "../locale";
import { useAuth } from "./AuthContext";
import {
  approveRun,
  askRag,
  cancelRun,
  DecisionError,
  editAndApproveRun,
  fetchHealth,
  getContract,
  listContracts,
  rejectRun,
  startWorkflow,
  uploadContractFile,
  UploadError,
} from "../api/client";
import { canDecideMemo } from "../lib/roles";
import type { ContractRecord, ContractSummary, RagAnswer, WorkflowSnapshot } from "../api/types";
import { useWorkflowStream, type LiveProgress } from "../hooks/useWorkflowStream";
import { getReviewLanguagePref } from "../lib/preferences";

export type ReviewStepId = "select" | "extract" | "risks" | "memo" | "research";

type ReviewContextValue = {
  health: boolean | null;
  items: ContractSummary[];
  selected: ContractRecord | null;
  runId: string | null;
  busy: boolean;
  deciding: boolean;
  ragBusy: boolean;
  rag: RagAnswer | null;
  memoDraft: string;
  draftPulse: number;
  counselId: string;
  reason: string;
  toast: string | null;
  snapshot: WorkflowSnapshot | null;
  clauses: ReturnType<typeof useWorkflowStream>["clauses"];
  findings: ReturnType<typeof useWorkflowStream>["findings"];
  progress: LiveProgress;
  lastEvent: string | null;
  liveTokens: number;
  liveMemo: ReturnType<typeof useWorkflowStream>["liveMemo"];
  liveClauses: ReturnType<typeof useWorkflowStream>["clauses"];
  liveFindings: ReturnType<typeof useWorkflowStream>["findings"];
  tokens: number;
  streaming: boolean;
  setCounselId: (id: string) => void;
  setReason: (reason: string) => void;
  setMemoDraft: Dispatch<SetStateAction<string>>;
  setToast: (msg: string | null) => void;
  handleSelect: (id: string) => Promise<void>;
  handleUpload: (file: File) => Promise<void>;
  handleRun: () => Promise<void>;
  handleCancel: () => Promise<void>;
  handleApprove: () => Promise<void>;
  handleReject: () => Promise<void>;
  handleEditApprove: () => Promise<void>;
  handleAsk: (query: string) => void;
  applyPlaybookToMemo: (block: string) => "applied" | "duplicate";
};

const ReviewContext = createContext<ReviewContextValue | null>(null);

export function ReviewProvider({ children }: { children: ReactNode }) {
  const { locale } = useLocale();
  const t = copy[locale];
  const [health, setHealth] = useState<boolean | null>(null);
  const [items, setItems] = useState<ContractSummary[]>([]);
  const [selected, setSelected] = useState<ContractRecord | null>(null);
  const [runId, setRunId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [deciding, setDeciding] = useState(false);
  const [ragBusy, setRagBusy] = useState(false);
  const [rag, setRag] = useState<RagAnswer | null>(null);
  const [memoDraft, setMemoDraft] = useState("");
  const [draftPulse, setDraftPulse] = useState(0);
  const auth = useAuth();
  const [counselId, setCounselId] = useState(auth.user?.displayName ?? "");
  const [reason, setReason] = useState("");
  const [toast, setToast] = useState<string | null>(null);
  const { snapshot, setSnapshot, clauses, findings, progress, lastEvent, liveTokens, liveMemo } =
    useWorkflowStream(runId);

  useEffect(() => {
    if (auth.user?.displayName) {
      setCounselId(auth.user.displayName);
    }
  }, [auth.user?.displayName]);

  const liveClauses = snapshot?.clauses.length ? snapshot.clauses : clauses;
  const liveFindings = snapshot?.findings.length ? snapshot.findings : findings;
  const tokens = snapshot
    ? snapshot.tokenUsage.promptTokens + snapshot.tokenUsage.completionTokens
    : liveTokens;
  const streaming =
    progress.extract === "active" || progress.risk === "active" || progress.memo === "active";

  const refreshList = useCallback(async () => {
    setItems(await listContracts());
  }, []);

  useEffect(() => {
    void fetchHealth().then(setHealth);
    void refreshList().catch(() => setHealth(false));
  }, [refreshList]);

  function resetRun(): void {
    setRunId(null);
    setRag(null);
    setMemoDraft("");
    setReason("");
  }

  const handleSelect = useCallback(async (id: string): Promise<void> => {
    setSelected(await getContract(id));
    resetRun();
  }, []);

  const handleUpload = useCallback(
    async (file: File): Promise<void> => {
      try {
        const record = await uploadContractFile(file);
        await refreshList();
        setSelected(record);
        resetRun();
        const redacted = (record.redactions ?? []).reduce((sum, r) => sum + r.count, 0);
        if (redacted > 0) setToast(t.redactedToast.replace("{n}", String(redacted)));
      } catch (err) {
        const status = err instanceof UploadError ? err.status : 0;
        setToast(
          status === 413
            ? t.uploadTooLarge
            : status === 415
              ? t.dropInvalid
              : status === 422
                ? t.uploadUnreadable
                : t.uploadFailed,
        );
      }
    },
    [refreshList, t],
  );

  const handleRun = useCallback(async (): Promise<void> => {
    if (!selected) return;
    setBusy(true);
    try {
      const pref = getReviewLanguagePref();
      const language =
        pref === "both" && (selected.language === "ar" || selected.language === "en")
          ? selected.language
          : pref;
      const started = await startWorkflow({
        contractId: selected.id,
        language,
        text: selected.text,
      });
      setMemoDraft("");
      setReason("");
      setRunId(started.runId);
    } finally {
      setBusy(false);
    }
  }, [selected]);

  const decide = useCallback(
    async (action: () => Promise<WorkflowSnapshot>, success: string): Promise<void> => {
      if (!canDecideMemo(auth.user?.role)) {
        setToast(t.authCounselOnly);
        return;
      }
      setDeciding(true);
      try {
        setSnapshot(await action());
        setToast(success);
      } catch (err) {
        if (err instanceof DecisionError && err.status === 403) {
          setToast(t.authCounselOnly);
        } else {
          setToast(t.actionFailed);
        }
      } finally {
        setDeciding(false);
      }
    },
    [auth.user?.role, setSnapshot, t.actionFailed, t.authCounselOnly],
  );

  const handleCancel = useCallback(async (): Promise<void> => {
    if (!runId) return;
    await cancelRun(runId);
  }, [runId]);

  const signerId = auth.user?.displayName?.trim() || counselId;

  const handleApprove = useCallback(async (): Promise<void> => {
    if (!runId) return;
    await decide(() => approveRun(runId, signerId), t.approvedToast);
  }, [runId, signerId, decide, t.approvedToast]);

  const handleReject = useCallback(async (): Promise<void> => {
    if (!runId) return;
    await decide(() => rejectRun(runId, reason, signerId), t.rejectedToast);
  }, [runId, reason, signerId, decide, t.rejectedToast]);

  const handleEditApprove = useCallback(async (): Promise<void> => {
    if (!runId) return;
    await decide(
      () =>
        editAndApproveRun(
          runId,
          signerId,
          locale === "ar" ? { bodyAr: memoDraft } : { bodyEn: memoDraft },
        ),
      t.editedToast,
    );
  }, [runId, signerId, locale, memoDraft, decide, t.editedToast]);

  const handleAsk = useCallback(
    (query: string): void => {
      setRagBusy(true);
      void askRag({
        query,
        language: locale,
        ...(selected ? { documentId: selected.id } : {}),
      })
        .then(setRag)
        .catch(() => setToast(t.actionFailed))
        .finally(() => setRagBusy(false));
    },
    [locale, selected, t.actionFailed],
  );

  const applyPlaybookToMemo = useCallback(
    (block: string): "applied" | "duplicate" => {
      if (memoDraft.includes(block.trim())) return "duplicate";
      setMemoDraft((prev) =>
        prev.trim().length === 0 ? block : `${prev.replace(/\s+$/u, "")}\n\n${block}`,
      );
      setDraftPulse((n) => n + 1);
      return "applied";
    },
    [memoDraft],
  );

  const value = useMemo<ReviewContextValue>(
    () => ({
      health,
      items,
      selected,
      runId,
      busy,
      deciding,
      ragBusy,
      rag,
      memoDraft,
      draftPulse,
      counselId,
      reason,
      toast,
      snapshot,
      clauses,
      findings,
      progress,
      lastEvent,
      liveTokens,
      liveMemo,
      liveClauses,
      liveFindings,
      tokens,
      streaming,
      setCounselId,
      setReason,
      setMemoDraft,
      setToast,
      handleSelect,
      handleUpload,
      handleRun,
      handleCancel,
      handleApprove,
      handleReject,
      handleEditApprove,
      handleAsk,
      applyPlaybookToMemo,
    }),
    [
      health,
      items,
      selected,
      runId,
      busy,
      deciding,
      ragBusy,
      rag,
      memoDraft,
      draftPulse,
      counselId,
      reason,
      toast,
      snapshot,
      clauses,
      findings,
      progress,
      lastEvent,
      liveTokens,
      liveMemo,
      liveClauses,
      liveFindings,
      tokens,
      streaming,
      handleSelect,
      handleUpload,
      handleRun,
      handleCancel,
      handleApprove,
      handleReject,
      handleEditApprove,
      handleAsk,
      applyPlaybookToMemo,
    ],
  );

  return <ReviewContext.Provider value={value}>{children}</ReviewContext.Provider>;
}

export function useReview(): ReviewContextValue {
  const ctx = useContext(ReviewContext);
  if (!ctx) throw new Error("useReview must be used inside ReviewProvider");
  return ctx;
}
