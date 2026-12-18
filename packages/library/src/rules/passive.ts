import { makeSuggestion, type Suggestion } from "@nightingale/core";
import type { Rule } from "../rule.js";

const IRREGULAR = "written|done|made|given|taken|seen|known|shown|told|found|built|sent|held|kept|left|lost|paid|sold|brought|bought|caught|taught|thought|chosen|driven|eaten|forgotten|hidden|broken|spoken|stolen|frozen|beaten|bitten|drawn|grown|thrown|worn|torn|sung|begun|run|won|hit|put|set|cut|read|led|fed|met|hung|struck|understood";
const RE = new RegExp(
  `\\b(am|is|are|was|were|be|been|being)\\s+(?:\\p{L}+ly\\s+)?(\\p{L}+ed|${IRREGULAR})\\s+by\\b`,
  "giu",
);

/** Style: passive voice with an explicit actor ("was written by"). */
export const passive: Rule = {
  id: "passive",
  category: "style",
  description: "Flags passive sentences that name who did the action.",
  enabledByDefault: true,
  check(text) {
    const out: Suggestion[] = [];
    for (const m of text.matchAll(RE)) {
      const original = text.slice(m.index!, m.index! + m[0].length - 2).trimEnd(); // "was written", not "by"
      out.push(makeSuggestion({
        start: m.index!, end: m.index! + original.length, original, replacements: [],
        category: "style", confidence: 0.65, source: "library", ruleId: this.id,
        explanation: "Passive voice. Active voice (\"X did it\") is usually clearer.",
      }));
    }
    return out;
  },
};
