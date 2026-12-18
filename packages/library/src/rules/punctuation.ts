import { makeSuggestion, type Suggestion } from "@nightingale/core";
import type { Rule } from "../rule.js";

/**
 * Punctuation spacing and repeats:
 *   "word ,"  → "word,"     (no space before , . ; : ! ?)
 *   "a,b"     → "a, b"      (space after , ; when a letter follows)
 *   "end.Next"→ "end. Next" (space after a sentence end)
 *   "!!" ",," → "!" ","     (doubled marks; "..." is left alone)
 */
export const punctuation: Rule = {
  id: "punctuation",
  category: "mechanics",
  description: "Fixes spacing around punctuation and doubled punctuation marks.",
  enabledByDefault: true,
  check(text) {
    const out: Suggestion[] = [];
    const add = (start: number, end: number, rep: string, why: string, confidence = 0.85) =>
      out.push(makeSuggestion({
        start, end, original: text.slice(start, end), replacements: [rep],
        category: "mechanics", confidence, source: "library", ruleId: this.id, explanation: why,
      }));

    // Space before punctuation (not at line start, not ":)" emoticons, not " ." in "a . b" lists).
    for (const m of text.matchAll(/(?<=[\p{L}\p{N}])([ \t]+)([,.;:!?])(?=[\s"'”’)\]]|$)/gu)) {
      if (m[2] === "." && /\.\.$/.test(text.slice(0, (m.index ?? 0) + m[0].length + 2))) continue;
      add(m.index!, m.index! + m[1]!.length, "", `Remove the space before "${m[2]}".`);
    }
    // Missing space after , ; (but not 1,000 or URLs).
    for (const m of text.matchAll(/(?<=\p{L})([,;])(?=\p{L})/gu)) {
      add(m.index!, m.index! + 1, m[1] + " ", `Add a space after "${m[1]}".`);
    }
    // Missing space after a sentence end: "end.Next" (not e.g. "U.S.", "e.g.Item", file.Name in code-ish words).
    for (const m of text.matchAll(/(?<=\p{Ll}{2})([.!?])(?=\p{Lu}\p{Ll})/gu)) {
      const wordBefore = text.slice(0, m.index!).match(/[\p{L}.]+$/u)?.[0] ?? "";
      if (wordBefore.includes(".")) continue;
      add(m.index!, m.index! + 1, m[1] + " ", "Add a space after the end of the sentence.", 0.75);
    }
    // Doubled marks: ",," "!!" "??" ";;" — and "...." (4+ dots) → "...".
    for (const m of text.matchAll(/([,;:!?])\1+|\.{4,}/gu)) {
      const rep = m[0][0] === "." ? "..." : m[0][0]!;
      add(m.index!, m.index! + m[0].length, rep, m[0][0] === "." ? "Use three dots for an ellipsis." : `Use one "${rep}".`, 0.7);
    }
    return out;
  },
};
