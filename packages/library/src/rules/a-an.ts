import { makeSuggestion } from "@nightingale/core";
import type { Rule } from "../rule.js";

// Sound-based exceptions to the vowel-letter rule.
const AN_EXCEPTIONS = /^(hour|honest|honou?r|heir|herb)/i; // vowel sound despite "h"
const A_EXCEPTIONS = /^(uni|use|usu|uti|eu|one|once|ewe|u[bcfgklrst][aeiou])/i; // "yoo"/"w" sound

function wantsAn(word: string): boolean {
  if (/^\d/.test(word)) return /^(8|11|18)/.test(word);
  if (AN_EXCEPTIONS.test(word)) return true;
  if (A_EXCEPTIONS.test(word)) return false;
  if (/^[A-Z]{2,}$/.test(word)) return /^[AEFHILMNORSX]/.test(word); // acronyms: an FBI agent
  return /^[aeiou]/i.test(word);
}

/** "a apple" → "an apple", "an car" → "a car" */
export const aAn: Rule = {
  id: "a-an",
  category: "mechanics",
  description: "Chooses between \"a\" and \"an\" by the next word's sound.",
  enabledByDefault: true,
  check(_text, { tokens }) {
    const out = [];
    for (let i = 0; i + 2 < tokens.length; i++) {
      const art = tokens[i]!, sp = tokens[i + 1]!, next = tokens[i + 2]!;
      if (sp.kind !== "space" || (next.kind !== "word" && next.kind !== "number")) continue;
      const lower = art.text.toLowerCase();
      if (art.kind !== "word" || (lower !== "a" && lower !== "an")) continue;
      const should = wantsAn(next.text) ? "an" : "a";
      if (lower === should) continue;
      const fixed = art.text[0] === "A" ? should[0]!.toUpperCase() + should.slice(1) : should;
      out.push(makeSuggestion({
        start: art.start, end: art.end, original: art.text,
        replacements: [fixed], category: "mechanics", confidence: 0.85,
        source: "library", ruleId: this.id,
        explanation: `Use "${should}" before "${next.text}".`,
      }));
    }
    return out;
  },
};
