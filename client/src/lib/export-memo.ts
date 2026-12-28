export function cleanContractDisplayName(title: string): string {
  return title.replace(/\.(pdf|docx|txt|md|markdown)$/i, "").trim() || "Legal-Contract";
}

export function buildMemoPdfTitle(contractTitle: string, approved: boolean): string {
  const base = cleanContractDisplayName(contractTitle)
    .replace(/[\\/:*?"<>|]+/g, " ")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 64);
  const stamp = new Date().toISOString().slice(0, 10);
  const label = approved ? "Approved-Legal-Memo" : "Draft-Legal-Memo";
  return `${base || "Contract"}-${label}-${stamp}`;
}

export function printMemoAsPdf(documentTitle: string): void {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return;
  }
  const previousTitle = document.title;
  document.title = documentTitle;

  let restored = false;
  const restore = (): void => {
    if (restored) return;
    restored = true;
    document.title = previousTitle;
    window.removeEventListener("afterprint", restore);
  };

  window.addEventListener("afterprint", restore);
  window.setTimeout(() => {
    window.print();
    window.setTimeout(restore, 1500);
  }, 40);
}
