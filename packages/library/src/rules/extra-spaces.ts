import { makeSuggestion } from "@nightingale/core";
import type { Rule } from "../rule.js";

/** "two  spaces" → "two spaces" */
export const extraSpaces: Rule = {
  id: "extra-spaces",
  category: "mechanics",
  description: "Flags more than one space between words.",
  enabledByDefault: true,
  check(_text, { tokens }) {
    const out = [];
    for (let i = 1; i + 1 < tokens.length; i++) {
      const t = tokens[i]!;
      if (t.kind === "space" && t.text.length > 1 && /^ +$/.test(t.text) &&
          tokens[i - 1]!.kind !== "newline") {
        out.push(makeSuggestion({
          start: t.start, end: t.end, original: t.text, replacements: [" "],
          category: "mechanics", confidence: 0.9, source: "library",
          ruleId: this.id, explanation: "Use a single space.",
        }));
      }
    }
    return out;
  },
};
