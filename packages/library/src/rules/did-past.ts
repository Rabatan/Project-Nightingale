import { makeSuggestion, type Suggestion } from "@nightingale/core";
import type { Rule } from "../rule.js";

/** Irregular past forms whose base form is unambiguous (no "found", "read", "put"). */
const BASE: Record<string, string> = {
  went: "go", came: "come", ate: "eat", took: "take", gave: "give", told: "tell", knew: "know",
  bought: "buy", brought: "bring", wrote: "write", spoke: "speak", broke: "break", forgot: "forget",
  got: "get", thought: "think", understood: "understand", drove: "drive", chose: "choose",
  drank: "drink", began: "begin", ran: "run", flew: "fly", threw: "throw", wore: "wear",
  stole: "steal", sent: "send", spent: "spend", paid: "pay", saw: "see", left: "leave",
  lost: "lose", made: "make", met: "meet", said: "say", heard: "hear", kept: "keep", taught: "teach",
};

const AUX = "did not|didn['’]t|does not|doesn['’]t|do not|don['’]t";
const re = new RegExp(
  // "didn't went", or a question "did you went" (an aux followed directly by a subject pronoun).
  `(?<![\\p{L}'’])(?:(${AUX})|(did|does)( (?:i|you|he|she|it|we|they)))( )(${Object.keys(BASE).join("|")})(?![\\p{L}'’-])`,
  "giu",
);

/** After do/does/did the verb stays in its base form: "didn't go", "did you see". */
export const didPast: Rule = {
  id: "did-past",
  category: "grammar",
  description: "Fixes a past-tense verb after did/does/do: \"didn't went\" → \"didn't go\".",
  enabledByDefault: true,
  check(text) {
    const out: Suggestion[] = [];
    for (const m of text.matchAll(re)) {
      const start = m.index ?? 0, original = m[0];
      const head = (m[1] ?? `${m[2]}${m[3]}`) + m[4];
      const past = m[5]!;
      let base = BASE[past.toLowerCase()]!;
      if (/^\p{Lu}/u.test(past)) base = base[0]!.toUpperCase() + base.slice(1);
      out.push(makeSuggestion({
        start, end: start + original.length, original, replacements: [head + base],
        category: "grammar", confidence: 0.85, source: "library", ruleId: "did-past",
        explanation: `After "${(m[1] ?? m[2])!.toLowerCase()}", use the base form "${base.toLowerCase()}".`,
      }));
    }
    return out;
  },
};
