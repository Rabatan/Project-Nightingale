/**
 * The shared contract of Nightingale.
 *
 * Every part of the system (Harper adapter, library rules, engine generators)
 * speaks this format, so they stay in sync and can be swapped independently.
 * All offsets are JavaScript string indices (UTF-16 code units), end-exclusive.
 */

export type Category =
  | "spelling"
  | "mechanics" // capitalization, punctuation, spacing, a/an, repeated words
  | "grammar"
  | "clarity"
  | "style"
  | "tone"
  | "other";

/** Which part of the system produced a suggestion. */
export type Source = "library" | "engine" | "harper";

export interface Suggestion {
  /** Stable id: `${source}:${ruleId}:${start}-${end}`. */
  id: string;
  start: number;
  end: number;
  /** The text currently in [start, end). */
  original: string;
  /** Best-first candidate fixes. An empty string means "delete this text". */
  replacements: string[];
  category: Category;
  /** 0..1. How sure we are this is a real mistake. */
  confidence: number;
  source: Source;
  /** Rule or generator that produced it, e.g. "repeated-word". */
  ruleId: string;
  /** Short human explanation shown in the popup card. */
  explanation: string;
  /**
   * "inline" (default): a word or phrase, competes with overlapping suggestions.
   * "sentence": a note about a whole sentence (e.g. too long); never blocks inline fixes.
   */
  scope?: "inline" | "sentence";
}

/** Anything that looks at text and returns suggestions. */
export interface Checker {
  readonly name: string;
  check(text: string, ctx: CheckContext): Promise<Suggestion[]> | Suggestion[];
}

export interface CheckContext {
  tokens: Token[];
  /** Words the user added to their personal dictionary (lowercase). */
  userDictionary: ReadonlySet<string>;
}

export type TokenKind = "word" | "number" | "punct" | "space" | "newline" | "other";

export interface Token {
  kind: TokenKind;
  text: string;
  start: number;
  end: number;
}

export function makeSuggestion(
  s: Omit<Suggestion, "id">,
): Suggestion {
  return { ...s, id: `${s.source}:${s.ruleId}:${s.start}-${s.end}` };
}
