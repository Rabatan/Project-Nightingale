import type { Category, Source, Suggestion } from "./types.js";

/**
 * Merges suggestions from every source into one clean list.
 *
 * - Drops anything below its source's confidence threshold.
 * - When two suggestions overlap, keeps the one that wins by:
 *   more serious category, then source priority, then confidence, then shorter span.
 *   (So "their → There" from grammar beats "t → T" from capitalization.)
 * - Returns them sorted by position.
 */
export interface ArbiterOptions {
  /** Higher wins on overlap. Library rules are ours, so they rank first. */
  priority: Record<Source, number>;
  /** Minimum confidence per source. */
  minConfidence: Record<Source, number>;
}

export const DEFAULT_ARBITER: ArbiterOptions = {
  priority: { library: 3, harper: 2, engine: 1 },
  minConfidence: { library: 0.5, harper: 0.5, engine: 0.8 },
};

const overlaps = (a: Suggestion, b: Suggestion) =>
  a.start < b.end && b.start < a.end;

const SEVERITY: Record<Category, number> = {
  spelling: 3, grammar: 3, mechanics: 2, clarity: 1, style: 1, tone: 1, other: 0,
};

// The engine only flags words missing from the dictionary, so on the very same span its
// spelling fix outranks a Harper guess (Harper's own spelling is switched off, and its
// word-choice rules can misfire on unknown words, e.g. "untill" → "distill").
const engineSpellingWins = (a: Suggestion, b: Suggestion) =>
  a.source === "engine" && a.category === "spelling" && b.source === "harper" &&
  a.start === b.start && a.end === b.end;

function beats(a: Suggestion, b: Suggestion, o: ArbiterOptions): boolean {
  if (engineSpellingWins(a, b)) return true;
  if (engineSpellingWins(b, a)) return false;
  const sa = SEVERITY[a.category], sb = SEVERITY[b.category];
  if (sa !== sb) return sa > sb;
  const pa = o.priority[a.source], pb = o.priority[b.source];
  if (pa !== pb) return pa > pb;
  if (a.confidence !== b.confidence) return a.confidence > b.confidence;
  return a.end - a.start < b.end - b.start;
}

export function arbitrate(
  all: Suggestion[],
  options: ArbiterOptions = DEFAULT_ARBITER,
): Suggestion[] {
  const kept: Suggestion[] = [];
  const candidates = all
    .filter((s) => s.confidence >= options.minConfidence[s.source])
    .sort((a, b) => (beats(a, b, options) ? -1 : 1));

  for (const s of candidates) {
    const rivals = kept.filter((k) => (k.scope === "sentence") === (s.scope === "sentence"));
    if (!rivals.some((k) => overlaps(k, s))) kept.push(s);
  }
  return kept.sort((a, b) => a.start - b.start || a.end - b.end);
}

/** Applies one replacement to the text and returns the new text. */
export function applySuggestion(text: string, s: Suggestion, replacementIndex = 0): string {
  const r = s.replacements[replacementIndex] ?? "";
  return text.slice(0, s.start) + r + text.slice(s.end);
}
