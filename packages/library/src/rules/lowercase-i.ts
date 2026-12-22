import { makeSuggestion } from "@nightingale/core";
import type { Rule } from "../rule.js";

/** "then i went" → "then I went" */
export const lowercaseI: Rule = {
  id: "lowercase-i",
  category: "mechanics",
  description: "The pronoun \"I\" is always a capital letter.",
  enabledByDefault: true,
  check(text, { tokens }) {
    return tokens
      .filter((t) => t.kind === "word" && /^i(['’](m|ve|ll|d))?$/.test(t.text))
      // Not the abbreviation "i.e." (or "i.e" typed without the last period).
      .filter((t) => !(t.text === "i" && /^\.\p{L}/u.test(text.slice(t.end, t.end + 2))))
      .map((t) => makeSuggestion({
        start: t.start, end: t.end, original: t.text, replacements: ["I" + t.text.slice(1)],
        category: "mechanics", confidence: 0.9, source: "library", ruleId: this.id,
        explanation: "Always capitalize \"I\".",
      }));
  },
};
