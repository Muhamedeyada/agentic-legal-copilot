import { normalizeArabic } from "./arabic-normalize.js";

const PAIRS: ReadonlyArray<readonly [string, string]> = [
  ["termination", "إنهاء"],
  ["terminate", "إنهاء"],
  ["notice", "إخطار"],
  ["calendar day", "يوم تقويمي"],
  ["one day", "يوم واحد"],
  ["convenience", "للراحة"],
  ["period", "مدة"],
  ["duration", "مدة"],
  ["term", "مدة العقد"],
  ["breach", "إخلال"],
  ["liability", "مسؤولية"],
  ["unlimited", "بلا سقف"],
  ["indemnity", "تعويض"],
  ["uncapped", "دون حد أقصى"],
  ["cap", "سقف"],
  ["monetary cap", "سقف نقدي"],
  ["governing law", "القانون الحاكم"],
  ["jurisdiction", "الاختصاص"],
  ["arbitration", "تحكيم"],
  ["dispute", "نزاع"],
  ["disputes", "منازعات"],
  ["confidential", "سرية"],
  ["confidentiality", "السرية"],
  ["nda", "عدم إفشاء"],
  ["non-disclosure", "عدم إفشاء"],
  ["survive", "تسري"],
  ["duties", "التزامات"],
  ["intellectual property", "ملكية فكرية"],
  ["assignment", "تنازل"],
  ["assigns", "يتنازل"],
  ["irrevocably assigns", "يتنازل تنازلا"],
  ["customer data", "بيانات العميل"],
  ["affiliate", "الشركة التابعة"],
  ["non-solicitation", "عدم الاستقطاب"],
  ["fifteen percent", "خمسة عشر"],
  ["late fee", "غرام"],
  ["england and wales", "إنجلترا وويلز"],
  ["delaware", "ديلاوير"],
  ["saudi", "السعودية"],
  ["egypt", "مصر"],
  ["singapore", "سنغافورة"],
  ["payment", "دفع"],
  ["invoice", "فاتورة"],
];

export function expandBilingualQuery(query: string): string {
  const extras: string[] = [];
  const normalized = normalizeArabic(query);
  for (const [en, ar] of PAIRS) {
    const arNorm = normalizeArabic(ar);
    if (normalized.includes(en) && !normalized.includes(arNorm)) {
      extras.push(ar);
    }
    if (normalized.includes(arNorm) && !normalized.includes(en)) {
      extras.push(en);
    }
  }
  if (extras.length === 0) {
    return query;
  }
  return `${query} ${extras.join(" ")}`;
}
