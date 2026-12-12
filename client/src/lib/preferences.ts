export type ReviewLanguagePref = "ar" | "en" | "both";

const REVIEW_LANG_KEY = "alc.pref.reviewLanguage";

export function getReviewLanguagePref(): ReviewLanguagePref {
  try {
    const value = localStorage.getItem(REVIEW_LANG_KEY);
    if (value === "ar" || value === "en" || value === "both") {
      return value;
    }
  } catch {}
  return "both";
}

export function setReviewLanguagePref(value: ReviewLanguagePref): void {
  try {
    localStorage.setItem(REVIEW_LANG_KEY, value);
  } catch {}
}
