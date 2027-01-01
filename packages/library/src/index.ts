import type { CheckContext, Checker, Suggestion } from "@nightingale/core";
import type { Rule } from "./rule.js";
import { aAn } from "./rules/a-an.js";
import { extraSpaces } from "./rules/extra-spaces.js";
import { repeatedWord } from "./rules/repeated-word.js";
import { sentenceCapital } from "./rules/sentence-capital.js";
import { commonErrors } from "./rules/common-errors.js";
import { lowercaseI } from "./rules/lowercase-i.js";
import { longSentence } from "./rules/long-sentence.js";
import { passive } from "./rules/passive.js";
import { punctuation } from "./rules/punctuation.js";
import { wordy } from "./rules/wordy.js";
import { learnerPhrases } from "./rules/learner-phrases.js";
import { didPast } from "./rules/did-past.js";
import { learnerGrammar } from "./rules/learner-grammar.js";
import { confusedWords } from "./rules/confused-words.js";
import { verbForms } from "./rules/verb-forms.js";
import { learnerNouns } from "./rules/learner-nouns.js";
import { prepositions } from "./rules/prepositions.js";
import { apostrophes } from "./rules/apostrophes.js";
import { tenseMarkers } from "./rules/tense-markers.js";
import { nounNumber } from "./rules/noun-number.js";
import { verbPatterns } from "./rules/verb-patterns.js";

export type { Rule } from "./rule.js";

export { phraseRule, type Phrase } from "./rules/phrase.js";

export const ALL_RULES: Rule[] = [
  // mechanics
  repeatedWord, aAn, sentenceCapital, extraSpaces, punctuation, lowercaseI,
  // grammar
  commonErrors, learnerPhrases, didPast, learnerGrammar, confusedWords, verbForms, learnerNouns, prepositions, apostrophes, tenseMarkers, nounNumber, verbPatterns,
  // clarity and style
  wordy, longSentence, passive,
];

/** Runs every enabled library rule as one Checker. */
export class Library implements Checker {
  readonly name = "library";
  private rules: Rule[];

  constructor(rules: Rule[] = ALL_RULES, disabled: Iterable<string> = []) {
    const off = new Set(disabled);
    this.rules = rules.filter((r) => r.enabledByDefault && !off.has(r.id));
  }

  check(text: string, ctx: CheckContext): Suggestion[] {
    return this.rules.flatMap((r) => r.check(text, ctx));
  }

  /** The gate in propose → verify: every rule with a veto must accept. */
  accepts(text: string, start: number, end: number, replacement: string): boolean {
    return this.rules.every((r) => r.accepts?.(text, start, end, replacement) ?? true);
  }
}
export { readability, syllables, type Readability } from "./readability.js";
