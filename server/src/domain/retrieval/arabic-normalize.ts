export function foldDigits(text: string): string {
  return text
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
}

export function normalizeArabic(text: string): string {
  return foldDigits(text)
    .normalize("NFKC")
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/ـ/g, "")
    .toLowerCase();
}

const EN_STOP = new Set([
  "the",
  "a",
  "an",
  "and",
  "or",
  "of",
  "to",
  "in",
  "for",
  "on",
  "by",
  "with",
  "as",
  "at",
  "from",
  "that",
  "this",
  "be",
  "is",
  "are",
  "was",
  "were",
  "shall",
  "will",
  "may",
  "not",
  "what",
  "which",
  "who",
  "where",
  "when",
  "why",
  "how",
  "does",
  "do",
  "did",
  "can",
  "could",
  "would",
  "should",
  "there",
  "their",
  "about",
]);

const AR_STOP = new Set([
  "في",
  "من",
  "علي",
  "الي",
  "او",
  "ان",
  "ال",
  "هذا",
  "هذه",
  "ذلك",
  "تلك",
  "ما",
  "هي",
  "هو",
  "هل",
  "كيف",
  "كم",
  "متي",
  "اين",
  "عن",
  "مع",
  "بين",
  "كل",
  "اي",
  "التي",
  "الذي",
  "تم",
  "قد",
  "لم",
  "لن",
  "لا",
  "ليس",
  "كان",
  "يكون",
  "تكون",
  "عند",
  "بعد",
  "قبل",
]);

function stemArabic(token: string): string {
  if (!/[\u0600-\u06FF]/.test(token)) {
    return token;
  }
  let s = token;
  if (s.length >= 5) {
    s = s.replace(/^(وال|بال|كال|فال|ال|لل)/u, "");
  }
  if (s.length >= 5) {
    s = s.replace(/(ها|هم|هن|ات|ون|ين|ان|وا)$/u, "");
  }
  if (s.length >= 4) {
    s = s.replace(/[هة]$/u, "");
  }
  return s;
}

function stemEnglish(token: string): string {
  if (/ing$/.test(token) && token.length > 6) {
    return token.slice(0, -3);
  }
  if (/ed$/.test(token) && token.length > 5) {
    return token.slice(0, -2);
  }
  if (/s$/.test(token) && token.length > 4 && !token.endsWith("ss")) {
    return token.slice(0, -1);
  }
  return token;
}

export function tokenize(text: string): string[] {
  const folded = normalizeArabic(text);
  const parts = folded
    .split(/[^\p{L}\p{N}]+/u)
    .map((t) => t.trim())
    .filter((t) => t.length > 1 && !EN_STOP.has(t) && !AR_STOP.has(t));
  const out: string[] = [];
  for (const t of parts) {
    out.push(t);
    const ar = stemArabic(t);
    if (ar !== t && ar.length > 2) {
      out.push(ar);
    }
    const en = stemEnglish(t);
    if (en !== t && en.length > 2) {
      out.push(en);
    }
  }
  return out;
}

export function queryCoverage(query: string, document: string): number {
  const q = new Set(tokenize(query));
  const d = new Set(tokenize(document));
  if (q.size === 0) {
    return 0;
  }
  let inter = 0;
  for (const t of q) {
    if (d.has(t)) {
      inter += 1;
    }
  }
  return inter / q.size;
}

export function tokenOverlap(a: string, b: string): number {
  const left = new Set(tokenize(a));
  const right = new Set(tokenize(b));
  if (left.size === 0 || right.size === 0) {
    return 0;
  }
  let inter = 0;
  for (const t of left) {
    if (right.has(t)) {
      inter += 1;
    }
  }
  return inter / Math.max(left.size, right.size);
}
