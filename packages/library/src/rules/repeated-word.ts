import { makeSuggestion } from "@nightingale/core";
import type { Rule } from "../rule.js";

/** "the the" → "the" */
export const repeatedWord: Rule = {
  id: "repeated-word",
  category: "mechanics",
  description: "Flags the same word written twice in a row.",
  enabledByDefault: true,
  check(_text, { tokens }) {
    const out = [];
    for (let i = 0; i + 2 < tokens.length; i++) {
      const a = tokens[i]!, sp = tokens[i + 1]!, b = tokens[i + 2]!;
      if (a.kind === "word" && sp.kind === "space" && b.kind === "word" &&
          a.text.toLowerCase() === b.text.toLowerCase() &&
          !ALLOWED.has(a.text.toLowerCase())) {
        out.push(makeSuggestion({
          start: a.end, end: b.end, original: sp.text + b.text,
          replacements: [""], category: "mechanics", confidence: 0.95,
          source: "library", ruleId: this.id,
          explanation: `"${b.text}" is repeated.`,
        }));
      }
    }
    return out;
  },
};

// Legitimate doubles: "had had", "that that".
const ALLOWED = new Set(["had", "that", "is", "do"]);
