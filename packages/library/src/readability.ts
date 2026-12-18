/**
 * Flesch Reading Ease: 206.835 − 1.015 × (words / sentences) − 84.6 × (syllables / words).
 * Higher is easier: 60–70 is plain English, 90+ is very easy, below 30 is very hard.
 */
export interface Readability {
  score: number;
  label: string;
  words: number;
  sentences: number;
  /** Rough school grade (Flesch–Kincaid). */
  grade: number;
}

export function syllables(word: string): number {
  const w = word.toLowerCase().replace(/[^a-z]/g, "");
  if (w.length <= 3) return 1;
  // Drop silent endings: "makes", "jumped" (but not "created"), "make".
  const trimmed = w.replace(/(?:[^laeiouy]es|[^tdlaeiouy]ed|[^laeiouy]e)$/, "").replace(/^y/, "");
  return Math.max(1, (trimmed.match(/[aeiouy]+/g) ?? []).length);
}

export function readability(text: string): Readability | null {
  const words = text.match(/\p{L}[\p{L}'’-]*/gu) ?? [];
  if (words.length < 3) return null;
  const sentences = Math.max(1, (text.match(/[^.!?\n]+[.!?]+|[^.!?\n]+$/gmu) ?? []).filter((s) => /\p{L}/u.test(s)).length);
  const syl = words.reduce((n, w) => n + syllables(w), 0);
  const wps = words.length / sentences, spw = syl / words.length;
  const score = Math.round(Math.max(0, Math.min(100, 206.835 - 1.015 * wps - 84.6 * spw)));
  const grade = Math.max(1, Math.round(0.39 * wps + 11.8 * spw - 15.59));
  const label =
    score >= 90 ? "Very easy" : score >= 70 ? "Easy" : score >= 60 ? "Plain English" :
    score >= 50 ? "Fairly hard" : score >= 30 ? "Hard" : "Very hard";
  return { score, label, words: words.length, sentences, grade };
}
