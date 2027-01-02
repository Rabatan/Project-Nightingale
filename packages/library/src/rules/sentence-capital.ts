import { makeSuggestion } from "@nightingale/core";
import type { Rule } from "../rule.js";

/** Capitalize the first word of a sentence. */
export const sentenceCapital: Rule = {
  id: "sentence-capital",
  category: "mechanics",
  description: "Sentences should start with a capital letter.",
  enabledByDefault: true,
  check(_text, { tokens }) {
    const out = [];
    let atStart = true;
    let prevWord = "";
    for (let i = 0; i < tokens.length; i++) {
      const t = tokens[i]!;
      if (t.kind === "word") {
        if (atStart && /^\p{Ll}/u.test(t.text) && !/^(i?[A-Z]|e\.g|i\.e)/.test(t.text)) {
          out.push(makeSuggestion({
            start: t.start, end: t.end, original: t.text,
            replacements: [t.text[0]!.toUpperCase() + t.text.slice(1)], category: "mechanics",
            confidence: 0.8, source: "library", ruleId: this.id,
            explanation: "Start a sentence with a capital letter.",
          }));
        }
        atStart = false;
        prevWord = t.text;
      } else if (t.kind === "punct" && /[.!?]/.test(t.text)) {
        const next = tokens[i + 1];
        const followedBySpace = !next || next.kind === "space" || next.kind === "newline";
        const abbreviation = t.text === "." && (prevWord.length === 1 || ABBREVIATIONS.has(prevWord.toLowerCase()));
        // "call back... but he never did": a lowercase word after an ellipsis continues the sentence.
        const ellipsis = t.text === "." && tokens[i - 1]?.kind === "punct" && tokens[i - 1]!.text === "." &&
          tokens[i - 2]?.kind === "punct" && tokens[i - 2]!.text === ".";
        const ellipsisChar = t.text.includes("…") || t.text === "...";
        if (followedBySpace && !abbreviation && !ellipsis && !ellipsisChar) atStart = true;
      } else if (t.kind === "newline") {
        atStart = true;
      } else if (t.kind === "number") {
        atStart = false;
      }
    }
    return out;
  },
};

// A period after these doesn't end the sentence.
const ABBREVIATIONS = new Set([
  "e.g", "i.e", "etc", "vs", "mr", "mrs", "ms", "dr", "prof", "st", "jr", "sr", "no", "approx",
  "dept", "inc", "ltd", "co", "fig", "vol", "p", "pp", "cf", "al",
]);
