/**
 * The Nightingale engine: proposes candidate fixes for flagged spans.
 *
 * Flow (planned):
 *   detector flags a span → generators propose candidates →
 *   Library.accepts() filters them → ranker orders the survivors.
 *
 * Planned generators (all non-AI):
 *   - spelling:   edit-distance candidates (SymSpell-style)
 *   - confusion:  their/there/they're, affect/effect, then/than
 *   - forms:      go/goes/went/gone, child/children
 *   - small-edit: insert/remove articles, prepositions, commas
 */

export interface Flag {
  start: number;
  end: number;
  original: string;
  /** Why it was flagged, e.g. "unknown-word". */
  reason: string;
}

export interface Candidate {
  replacement: string;
  /** Raw score from the generator; the ranker combines scores later. */
  score: number;
  generator: string;
}

export interface Generator {
  readonly name: string;
  propose(text: string, flag: Flag): Candidate[];
}

export interface Ranker {
  rank(text: string, flag: Flag, candidates: Candidate[]): Candidate[];
}

/** Placeholder ranker: sorts by generator score. Replaced by an n-gram ranker later. */
export const scoreRanker: Ranker = {
  rank: (_t, _f, cs) => [...cs].sort((a, b) => b.score - a.score),
};

export { Dictionary } from "./spelling/dictionary.js";
export { SpellingChecker, type SpellingOptions, type RankedCandidate } from "./spelling/spelling-checker.js";
export { typoDistance } from "./spelling/distance.js";
export { knownCandidates } from "./spelling/candidates.js";
