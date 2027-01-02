import { makeSuggestion, type Suggestion } from "@nightingale/core";
import type { Rule } from "../rule.js";

/**
 * Punctuation spacing and repeats:
 *   "word ,"  → "word,"     (no space before , . ; : ! ?)
 *   "a,b"     → "a, b"      (space after , ; when a letter follows)
 *   "end.Next"→ "end. Next" (space after a sentence end)
 *   "!!" ",," → "!" ","     (doubled marks; "..." is left alone)
 *   "Note:the" → "Note: the", "Really?she" → "Really? she", "bye.." → "bye."
 *   "invoice(for March)" → "invoice (for March)", "( like this )" → "(like this)"
 * Code, URLs, times (5:30), ratios (3:1), "friend(s)", "f(x)" and emoticons (":)") stay unflagged.
 */

// Words that open a clause after a colon ("Note:the office…", "Reminder:we…"); a capitalised word also counts.
const AFTER_COLON = "the|a|an|we|i|you|he|she|they|it|please|kindly|this|that|these|those|our|my|your|his|her|their|all|there|no|do|don't";
// What may follow a word after "?" or "!" with no space ("Really?she said"): a lowercase prose word then a space.
const SCHEMES = new Set(["http", "https", "ftp", "file", "mailto", "tel", "data", "urn"]);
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
      // Emoticons: "Thanks :)", "Sorry :-(".
      if (m[2] === ":" && /^[-']?[()\]\[DPpO|/\\]/.test(text.slice((m.index ?? 0) + m[0].length))) continue;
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
    // Missing space after a colon before a clause: "Note:the office", "Agenda:Budget".
    // Only after a prose word (so not "https:", "label:bug", "3:1", "std::").
    const colonRe = new RegExp(`(?<=(?:^|[\\s(])(\\p{L}{3,})):(?=(?:${AFTER_COLON}|\\p{Lu}\\p{Ll}+)(?=[\\s,.;!?]))`, "giu");
    for (const m of text.matchAll(colonRe)) {
      if (SCHEMES.has(m[1]!.toLowerCase())) continue;
      const after = text.slice(m.index! + 1);
      if (!new RegExp(`^(?:${AFTER_COLON})(?![\\p{L}])`, "iu").test(after) && !/^\p{Lu}\p{Ll}+/u.test(after)) continue;
      add(m.index!, m.index! + 1, ": ", "Add a space after the colon.", 0.8);
    }
    // Missing space after "?" or "!" before a lowercase word: "Really?she left", "Wow!this is…".
    for (const m of text.matchAll(/(?<=(?:^|\s)\p{L}{2,})([?!])(?=\p{Ll}{2,}[\s,])/gu)) {
      add(m.index!, m.index! + 1, m[1] + " ", `Add a space after "${m[1]}".`, 0.8);
    }
    // Two dots at the end of a word: "see you tomorrow.." → "." (or an ellipsis); after "etc" only ".".
    for (const m of text.matchAll(/(?<=(\p{L}+))\.\.(?!\.)(?=\s|$)/gu)) {
      const before = text.slice(0, m.index!);
      if (/\.\p{L}+$/u.test(before)) continue; // "U.S.." etc. are rare; leave dotted abbreviations alone
      add(m.index!, m.index! + 2, ".", "Use one period (or three dots for an ellipsis).", 0.75);
      out[out.length - 1]!.replacements.push(...(m[1]!.toLowerCase() === "etc" ? [] : ["..."]));
    }
    // Spaces just inside parentheses: "( like this )" → "(like this)".
    for (const m of text.matchAll(/\(([ \t]+)(?=[\p{L}\p{N}])/gu)) {
      if (!/^[^()\n]*\)/.test(text.slice(m.index! + m[0].length))) continue;
      add(m.index! + 1, m.index! + 1 + m[1]!.length, "", "Remove the space after \"(\".");
    }
    for (const m of text.matchAll(/(?<=[\p{L}\p{N}.!?])([ \t]+)\)/gu)) {
      if (!/\([^()\n]*$/.test(text.slice(0, m.index!))) continue;
      add(m.index!, m.index! + m[1]!.length, "", "Remove the space before \")\".");
    }
    // No space before "(" when it opens a phrase of words: "invoice(for March)". Not calls like "max(a, b)".
    for (const m of text.matchAll(/(?<=(?:^|\s)\p{L}{2,})\((?=\p{L}+(?: [\p{L}-]+)+\))/gu)) {
      add(m.index!, m.index! + 1, " (", "Add a space before \"(\".", 0.8);
    }
    return out;
  },
  accepts(text, start, end, replacement) {
    const original = text.slice(start, end);
    // Plain-text inputs keep ASCII punctuation: don't swap "..." for "…" or "-" for an en/em dash.
    if (original === "..." && replacement === "…") return false;
    if (/^[-–]$/.test(original) && /^[–—]$/.test(replacement) && original !== replacement) return false;
    // Letters inside a dotted abbreviation ("Ph.D.", "a.m.") aren't words to recapitalise or respell.
    if (/^\p{L}+$/u.test(original) && /^\.\p{L}{1,3}\./u.test(text.slice(end)) && original.toLowerCase() === replacement.toLowerCase()) return false;
    return true;
  },
};
