import { makeSuggestion, type CheckContext, type Checker, type Suggestion, type Token } from "@nightingale/core";
import { knownCandidates } from "./candidates.js";
import { Dictionary } from "./dictionary.js";
import { typoDistance } from "./distance.js";
import { COMMON_NAMES, PROPER_NOUNS } from "./extra-words.js";

export interface SpellingOptions {
  dictionary?: Dictionary;
  /** Optional gate (the library's veto): return false to reject a candidate. */
  accepts?: (text: string, start: number, end: number, replacement: string) => boolean;
  maxSuggestions?: number;
}

export interface RankedCandidate { word: string; score: number }

/**
 * Nightingale's own spelling engine, in the detect → propose → verify → rank flow:
 *   1. detect:  words the dictionary doesn't know (skipping names, URLs, codes)
 *   2. propose: known words within two edits
 *   3. verify:  the library may veto candidates
 *   4. rank:    typo-weighted edit distance + word frequency
 */
export class SpellingChecker implements Checker {
  readonly name = "spelling";
  readonly dict: Dictionary;
  private accepts?: SpellingOptions["accepts"];
  private max: number;
  private cache = new Map<string, RankedCandidate[]>();

  constructor(o: SpellingOptions = {}) {
    this.dict = o.dictionary ?? new Dictionary();
    this.accepts = o.accepts;
    this.max = o.maxSuggestions ?? 3;
  }

  check(text: string, ctx: CheckContext): Suggestion[] {
    const out: Suggestion[] = [];
    const tokens = ctx.tokens;
    let sentenceStart = true;

    for (let i = 0; i < tokens.length; i++) {
      const t = tokens[i]!;
      // A period after a title ("Mr. Khan") doesn't end the sentence: the next word is a name.
      if (t.kind === "punct" && /[.!?]/.test(t.text) && !(t.text === "." && TITLE.test(tokens[i - 1]?.text ?? ""))) sentenceStart = true;
      if (t.kind === "newline") sentenceStart = true;
      if (t.kind !== "word") { if (t.kind === "number") sentenceStart = false; continue; }

      const atStart = sentenceStart;
      sentenceStart = false;
      if (skipWord(t, tokens, i, text, atStart, ctx.userDictionary)) continue;

      // Hyphenated words: check each part on its own.
      for (const part of splitParts(t)) {
        // Days, months, languages, countries: the fix for "monday" is "Monday", not "money".
        const proper = properNoun(part.text);
        if (proper !== undefined) {
          if (proper !== part.text && part.text === part.text.toLowerCase()) out.push(capitalSuggestion(part, proper));
          continue;
        }
        if (nextToNumber(tokens, i)) continue; // 5km, v2beta
        if (this.dict.knows(part.text) || ctx.userDictionary.has(part.text.toLowerCase())) continue;
        const ranked = this.rank(part.text)
          .filter((c) => !this.accepts || this.accepts(text, part.start, part.end, c.word))
          .map((c) => matchCase(part.text, c.word));
        // A capitalised unknown word is probably a name unless there's a very close common fix.
        if (/^\p{Lu}/u.test(part.text) && (COMMON_NAMES.has(part.text.toLowerCase().replace(/['’]s$/, "")) || !this.isLikelyTypo(part.text))) continue;
        out.push(makeSuggestion({
          start: part.start, end: part.end, original: part.text,
          replacements: ranked,
          category: "spelling",
          confidence: ranked.length ? 0.9 : 0.8,
          source: "engine",
          ruleId: "spelling",
          explanation: ranked.length
            ? `"${part.text}" isn't in the dictionary. Did you mean "${ranked[0]}"?`
            : `"${part.text}" isn't in the dictionary.`,
        }));
      }
    }
    return out;
  }

  /** Ranked fixes for one word, best first. */
  suggest(word: string): string[] {
    return this.rank(word).map((c) => c.word);
  }

  rank(word: string): RankedCandidate[] {
    const key = word.toLowerCase();
    const hit = this.cache.get(key);
    if (hit) return hit;
    const scored: RankedCandidate[] = [];
    for (const c of knownCandidates(key, this.dict)) {
      const tier = this.dict.tier(c) ?? 70;
      let score = typoDistance(key, c);
      score += ((tier - 10) / 60) * 0.7; // prefer common words
      if (tier >= 70) score += 0.3;      // rare words only when nothing else fits
      if (c[0] !== key[0]) score += 0.3; // first letters are rarely mistyped
      if (c.length === 1 && key.length > 2) score += 1;
      if (this.dict.isVariant(c)) score += VARIANT_PENALTY;
      if (score <= 2.6) scored.push({ word: c, score });
    }
    scored.sort((a, b) => a.score - b.score || a.word.localeCompare(b.word));
    const top = scored.slice(0, this.max);
    if (this.cache.size > 5000) this.cache.clear();
    this.cache.set(key, top);
    return top;
  }

  private isLikelyTypo(word: string): boolean {
    const best = this.rank(word)[0];
    return !!best && best.score <= 1.0 && (this.dict.tier(best.word) ?? 70) <= 35;
  }
}

/** Dialect spellings stay valid fixes but lose near-ties (up to ~1 edit) to the shared/US form. */
const VARIANT_PENALTY = 0.9;

function splitParts(t: Token): { text: string; start: number; end: number }[] {
  if (!t.text.includes("-")) return [{ text: t.text, start: t.start, end: t.end }];
  const parts: { text: string; start: number; end: number }[] = [];
  let offset = 0;
  for (const p of t.text.split("-")) {
    if (p) parts.push({ text: p, start: t.start + offset, end: t.start + offset + p.length });
    offset += p.length + 1;
  }
  return parts;
}

/** Titles written before a name, usually with a period. */
const TITLE = /^(?:Mr|Mrs|Ms|Mx|Dr|Prof)$/;

function skipWord(t: Token, tokens: Token[], i: number, text: string, atStart: boolean, userDict: ReadonlySet<string>): boolean {
  const w = t.text;
  if (userDict.has(w.toLowerCase())) return true;
  if (w.length > 1 && w === w.toUpperCase()) return true;          // ACRONYMS
  if (/\p{Lu}/u.test(w.slice(1))) return true;                      // camelCase, iPhone, McDonald
  if (/[^\p{Script=Latin}'’\-]/u.test(w)) return true;              // other scripts
  if (/^\p{Lu}/u.test(w) && !atStart) return true;                  // names mid-sentence
  if ((TITLE.test(w) || /^(?:Jr|Sr|St)$/.test(w)) && text[t.end] === ".") return true; // "Mr. Khan" at a sentence start
  // Inside a URL, email, path, @handle or #tag.
  const before = text.slice(Math.max(0, t.start - 8), t.start);
  const after = text.slice(t.end, t.end + 2);
  if (/(:\/\/|www\.|[@#/\\_]|\.\w*)$/.test(before) && !/\s$/.test(before)) return true;
  if (/^(\.\w|@|_|\/|:\/)/.test(after)) return true;
  return false;
}

function nextToNumber(tokens: Token[], i: number): boolean {
  return tokens[i - 1]?.kind === "number" || tokens[i + 1]?.kind === "number";
}

/** The capitalised form of a day, month, language or country (with plural/possessive), if it is one. */
function properNoun(word: string): string | undefined {
  const m = /^(.*?)(['’]s|s['’]|['’])?$/u.exec(word)!;
  let base = m[1]!, tail = m[2] ?? "";
  if (tail.length === 2 && /^s/.test(tail)) { base += "s"; tail = tail.slice(1); } // "Indians'"
  const hit = PROPER_NOUNS.get(base.toLowerCase());
  return hit === undefined ? undefined : hit + tail;
}

function capitalSuggestion(part: { text: string; start: number; end: number }, proper: string): Suggestion {
  return makeSuggestion({
    start: part.start, end: part.end, original: part.text,
    replacements: [proper],
    category: "mechanics",
    confidence: 0.95,
    source: "engine",
    ruleId: "proper-noun-capital",
    explanation: `Days, months, languages, nationalities and countries start with a capital: "${proper}".`,
  });
}

function matchCase(original: string, word: string): string {
  if (/^\p{Lu}/u.test(original)) return word[0]!.toUpperCase() + word.slice(1);
  return word;
}
