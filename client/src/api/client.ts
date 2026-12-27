import type {
  ContractRecord,
  ContractSummary,
  RagAnswer,
  WorkflowSnapshot,
} from "./types";

function resolveBaseUrl(): string {
  const envUrl = (import.meta.env.VITE_API_URL ?? "").trim().replace(/\/+$/, "");

  if (import.meta.env.PROD) {
    if (!envUrl || envUrl.includes("localhost") || envUrl.includes("127.0.0.1")) {
      return "";
    }
    return envUrl;
  }

  return envUrl;
}

const base = resolveBaseUrl();

const TOKEN_KEY = "alc.auth.token";
const REFRESH_TOKEN_KEY = "alc.auth.refresh_token";

export function getAccessToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setAccessToken(token: string | null): void {
  try {
    if (token) {
      localStorage.setItem(TOKEN_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_KEY);
    }
  } catch {}
}

export function getRefreshToken(): string | null {
  try {
    return localStorage.getItem(REFRESH_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setRefreshToken(token: string | null): void {
  try {
    if (token) {
      localStorage.setItem(REFRESH_TOKEN_KEY, token);
    } else {
      localStorage.removeItem(REFRESH_TOKEN_KEY);
    }
  } catch {}
}

function authHeaders(token?: string | null): Record<string, string> {
  const value = token === undefined ? getAccessToken() : token;
  if (!value) {
    return {};
  }
  return { Authorization: `Bearer ${value}` };
}

function jsonHeaders(token?: string | null): Record<string, string> {
  return { "Content-Type": "application/json", ...authHeaders(token) };
}

async function parseJson<T>(res: Response): Promise<T> {
  const data = (await res.json()) as T;
  return data;
}

function requireToken(): string {
  const token = getAccessToken();
  if (!token) {
    throw new Error("Sign in to continue.");
  }
  return token;
}

export interface AiHealth {
  readonly ok: boolean;
  readonly llmAdapter?: "mock" | "hosted" | "local";
  readonly llmLive?: boolean;
  readonly llmReachable?: boolean;
  readonly llmModel?: string;
  readonly llmBaseHost?: string;
  readonly allowMockLlm?: boolean;
}

export async function fetchAiHealth(): Promise<AiHealth | null> {
  try {
    const res = await fetch(`${base}/api/health`);
    if (!res.ok) {
      const fallbackRes = await fetch(`${base}/health`);
      if (!fallbackRes.ok) return null;
      return { ok: true };
    }
    const data = (await res.json()) as {
      llmAdapter?: "mock" | "hosted" | "local";
      llmLive?: boolean;
      llmReachable?: boolean;
      llmModel?: string;
      llmBaseHost?: string;
      allowMockLlm?: boolean;
    };
    return {
      ok: true,
      ...(data.llmAdapter ? { llmAdapter: data.llmAdapter } : {}),
      ...(typeof data.llmLive === "boolean" ? { llmLive: data.llmLive } : {}),
      ...(typeof data.llmReachable === "boolean" ? { llmReachable: data.llmReachable } : {}),
      ...(data.llmModel ? { llmModel: data.llmModel } : {}),
      ...(data.llmBaseHost ? { llmBaseHost: data.llmBaseHost } : {}),
      ...(typeof data.allowMockLlm === "boolean" ? { allowMockLlm: data.allowMockLlm } : {}),
    };
  } catch {
    return null;
  }
}

export async function fetchHealth(): Promise<boolean> {
  const health = await fetchAiHealth();
  return Boolean(health?.ok);
}

export async function listContracts(): Promise<ContractSummary[]> {
  const res = await fetch(`${base}/api/contracts`, { headers: authHeaders() });
  if (!res.ok) {
    throw new Error("Failed to list contracts");
  }
  const data = await parseJson<{ items: ContractSummary[] }>(res);
  return data.items;
}

export async function getContract(id: string): Promise<ContractRecord> {
  const res = await fetch(`${base}/api/contracts/${encodeURIComponent(id)}`, { headers: authHeaders() });
  if (!res.ok) {
    throw new Error("Failed to load contract");
  }
  return parseJson<ContractRecord>(res);
}

export async function uploadContract(input: {
  title: string;
  language: "ar" | "en";
  text: string;
}): Promise<ContractRecord> {
  const res = await fetch(`${base}/api/contracts/upload`, {
    method: "POST",
    headers: jsonHeaders(),
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    throw new Error("Upload failed");
  }
  return parseJson<ContractRecord>(res);
}

export interface UploadedContract extends ContractRecord {
  readonly redactions?: ReadonlyArray<{ kind: string; count: number }>;
}

export class UploadError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

export async function uploadContractFile(file: File): Promise<UploadedContract> {
  const form = new FormData();
  form.append("file", file, file.name);
  const res = await fetch(`${base}/api/contracts/upload-file`, { method: "POST", headers: authHeaders(), body: form });
  const data = (await res.json().catch(() => ({}))) as Partial<UploadedContract> & { error?: string; message?: string };
  if (!res.ok) {
    throw new UploadError(res.status, data.error ?? "", data.message ?? "Upload failed");
  }
  return data as UploadedContract;
}

export async function startWorkflow(input: {
  contractId: string;
  language: "ar" | "en" | "both";
  text?: string;
}): Promise<{ runId: string }> {
  const res = await fetch(`${base}/api/workflow/run`, {
    method: "POST",
    headers: jsonHeaders(),
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    throw new Error("Failed to start workflow");
  }
  return parseJson<{ runId: string }>(res);
}

export async function getRun(runId: string): Promise<WorkflowSnapshot> {
  const res = await fetch(`${base}/api/workflow/${encodeURIComponent(runId)}`, { headers: authHeaders() });
  if (!res.ok) {
    throw new Error("Failed to load run");
  }
  return parseJson<WorkflowSnapshot>(res);
}

export function workflowStreamUrl(runId: string): string {
  const token = requireToken();
  return `${base}/api/workflow/stream/${encodeURIComponent(runId)}?access_token=${encodeURIComponent(token)}`;
}

export async function cancelRun(runId: string): Promise<void> {
  await fetch(`${base}/api/workflow/${encodeURIComponent(runId)}/cancel`, {
    method: "POST",
    headers: authHeaders(),
  });
}

export class DecisionError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

async function parseDecisionError(res: Response, fallback: string): Promise<never> {
  const data = (await res.json().catch(() => ({}))) as { error?: string; message?: string };
  if (res.status === 403) {
    throw new DecisionError(403, data.message ?? data.error ?? "Counsel role required.");
  }
  throw new DecisionError(res.status, data.message ?? fallback);
}

export async function approveRun(runId: string, counselId: string): Promise<WorkflowSnapshot> {
  const res = await fetch(`${base}/api/workflow/${encodeURIComponent(runId)}/approve`, {
    method: "POST",
    headers: jsonHeaders(),
    body: JSON.stringify({ counselId }),
  });
  if (!res.ok) {
    await parseDecisionError(res, "Approve failed");
  }
  return parseJson<WorkflowSnapshot>(res);
}

export async function rejectRun(
  runId: string,
  reason: string,
  counselId: string,
): Promise<WorkflowSnapshot> {
  const res = await fetch(`${base}/api/workflow/${encodeURIComponent(runId)}/reject`, {
    method: "POST",
    headers: jsonHeaders(),
    body: JSON.stringify({ counselId, reason, comments: reason }),
  });
  if (!res.ok) {
    await parseDecisionError(res, "Reject failed");
  }
  return parseJson<WorkflowSnapshot>(res);
}

export async function editAndApproveRun(
  runId: string,
  counselId: string,
  edited: { bodyEn?: string; bodyAr?: string },
): Promise<WorkflowSnapshot> {
  const res = await fetch(`${base}/api/workflow/${encodeURIComponent(runId)}/edit-and-approve`, {
    method: "POST",
    headers: jsonHeaders(),
    body: JSON.stringify({ counselId, ...edited }),
  });
  if (!res.ok) {
    await parseDecisionError(res, "Edit-and-approve failed");
  }
  return parseJson<WorkflowSnapshot>(res);
}

export type AskStreamHandlers = {
  onStatus?: (phase: "retrieving" | "generating") => void;
  onToken?: (delta: string) => void;
};

export async function askRag(
  input: {
    query: string;
    language?: "ar" | "en";
    documentId?: string;
    scope?: "contract" | "library";
  },
  handlers: AskStreamHandlers = {},
): Promise<RagAnswer> {
  const res = await fetch(`${base}/api/chat?stream=1`, {
    method: "POST",
    headers: {
      ...jsonHeaders(),
      Accept: "text/event-stream",
    },
    body: JSON.stringify(input),
  });

  const contentType = res.headers.get("content-type") ?? "";
  if (!res.ok) {
    const data = await parseJson<RagAnswer & { error?: string; reason?: string }>(res).catch(() => null);
    if (res.status === 404 && data) {
      return {
        answer: "",
        refused: true,
        reason: data.reason ?? "not_enough_information",
        citations: data.citations ?? [],
      };
    }
    throw new Error(data?.error ?? "RAG request failed");
  }

  if (!contentType.includes("text/event-stream") || !res.body) {
    const data = await parseJson<RagAnswer>(res);
    return data;
  }

  return readAskSse(res.body, handlers);
}

async function readAskSse(
  body: ReadableStream<Uint8Array>,
  handlers: AskStreamHandlers,
): Promise<RagAnswer> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let finalResult: RagAnswer | null = null;
  let eventName = "message";

  const handleBlock = (block: string): void => {
    const lines = block.split(/\r?\n/);
    let dataLines: string[] = [];
    eventName = "message";
    for (const line of lines) {
      if (line.startsWith("event:")) {
        eventName = line.slice(6).trim();
      } else if (line.startsWith("data:")) {
        dataLines.push(line.slice(5).trim());
      }
    }
    if (dataLines.length === 0) return;
    const raw = dataLines.join("\n");
    let payload: unknown;
    try {
      payload = JSON.parse(raw);
    } catch {
      return;
    }
    const event = payload as {
      type?: string;
      phase?: "retrieving" | "generating";
      delta?: string;
      result?: RagAnswer;
      message?: string;
    };
    const type = event.type ?? eventName;
    if (type === "status" && event.phase) {
      handlers.onStatus?.(event.phase);
    } else if (type === "token" && typeof event.delta === "string") {
      handlers.onToken?.(event.delta);
    } else if (type === "done" && event.result) {
      finalResult = event.result;
    }
  };

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const parts = buffer.split(/\r?\n\r?\n/);
    buffer = parts.pop() ?? "";
    for (const block of parts) {
      if (block.trim()) handleBlock(block);
    }
  }
  buffer += decoder.decode();
  if (buffer.trim()) handleBlock(buffer);

  if (!finalResult) {
    throw new Error("RAG stream ended without a result");
  }
  return finalResult;
}
