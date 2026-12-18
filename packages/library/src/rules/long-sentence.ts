import { makeSuggestion, type Suggestion } from "@nightingale/core";
import type { Rule } from "../rule.js";

const LIMIT = 35;

/** Clarity: flags very long sentences (no automatic fix). */
export const longSentence: Rule = {
  id: "long-sentence",
  category: "clarity",
  description: `Flags sentences longer than ${LIMIT} words.`,
  enabledByDefault: true,
  check(text) {
    const out: Suggestion[] = [];
    for (const m of text.matchAll(/[^.!?\n]+[.!?]*/gu)) {
      const words = m[0].match(/\p{L}[\p{L}'’-]*/gu)?.length ?? 0;
      if (words <= LIMIT) continue;
      const lead = m[0].length - m[0].trimStart().length;
      const start = m.index! + lead, end = m.index! + m[0].trimEnd().length;
      out.push(makeSuggestion({
        start, end, original: text.slice(start, end), replacements: [],
        category: "clarity", confidence: 0.6, source: "library", ruleId: this.id, scope: "sentence",
        explanation: `This sentence has ${words} words. Consider splitting it to make it easier to read.`,
      }));
    }
    return out;
  },
};
