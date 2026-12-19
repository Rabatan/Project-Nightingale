// Word lists from SCOWL (Spell Checker Oriented Word Lists) by Kevin Atkinson,
// via the "wordlist-english" package. Each file is a frequency tier:
// 10 = the most common words, 70 = rare but valid words.
import e10 from "wordlist-english/english-words-10.json";
import e20 from "wordlist-english/english-words-20.json";
import e35 from "wordlist-english/english-words-35.json";
import e40 from "wordlist-english/english-words-40.json";
import e50 from "wordlist-english/english-words-50.json";
import e55 from "wordlist-english/english-words-55.json";
import e60 from "wordlist-english/english-words-60.json";
import e70 from "wordlist-english/english-words-70.json";
import a10 from "wordlist-english/american-words-10.json";
import a20 from "wordlist-english/american-words-20.json";
import a35 from "wordlist-english/american-words-35.json";
import a40 from "wordlist-english/american-words-40.json";
import a50 from "wordlist-english/american-words-50.json";
import a55 from "wordlist-english/american-words-55.json";
import a60 from "wordlist-english/american-words-60.json";
import a70 from "wordlist-english/american-words-70.json";
import b10 from "wordlist-english/british-words-10.json";
import b20 from "wordlist-english/british-words-20.json";
import b35 from "wordlist-english/british-words-35.json";
import b40 from "wordlist-english/british-words-40.json";
import b50 from "wordlist-english/british-words-50.json";
import b55 from "wordlist-english/british-words-55.json";
import b60 from "wordlist-english/british-words-60.json";
import b70 from "wordlist-english/british-words-70.json";
import c10 from "wordlist-english/canadian-words-10.json";
import c20 from "wordlist-english/canadian-words-20.json";
import c35 from "wordlist-english/canadian-words-35.json";
import c40 from "wordlist-english/canadian-words-40.json";
import c50 from "wordlist-english/canadian-words-50.json";
import c55 from "wordlist-english/canadian-words-55.json";
import c60 from "wordlist-english/canadian-words-60.json";
import c70 from "wordlist-english/canadian-words-70.json";
import u10 from "wordlist-english/australian-words-10.json";
import u20 from "wordlist-english/australian-words-20.json";
import u35 from "wordlist-english/australian-words-35.json";
import u40 from "wordlist-english/australian-words-40.json";
import u50 from "wordlist-english/australian-words-50.json";
import u55 from "wordlist-english/australian-words-55.json";
import u60 from "wordlist-english/australian-words-60.json";
import u70 from "wordlist-english/australian-words-70.json";
import { EXTRA_WORDS } from "./extra-words.js";

const TIERS: [number, string[][]][] = [
  [10, [e10, a10]], [20, [e20, a20]], [35, [e35, a35]], [40, [e40, a40]],
  [50, [e50, a50]], [55, [e55, a55]], [60, [e60, a60]], [70, [e70, a70]],
];

// British, Canadian and Australian spellings (colour, centre, organise, travelled…).
// Accepted as correct for everyone; when a typo has both a US and a dialect fix,
// the ranker prefers the shared/US form (see VARIANT_PENALTY in the checker).
const VARIANT_TIERS: [number, string[][]][] = [
  [10, [b10, c10, u10]], [20, [b20, c20, u20]], [35, [b35, c35, u35]], [40, [b40, c40, u40]],
  [50, [b50, c50, u50]], [55, [b55, c55, u55]], [60, [b60, c60, u60]], [70, [b70, c70, u70]],
];

/** "café" → "cafe": people often type loanwords without accents. */
const stripAccents = (w: string) => w.normalize("NFD").replace(/\p{M}/gu, "");

// Words the lists leave out: contractions and a few everyday words.
const EXTRA_COMMON = [
  "i", "i'm", "i've", "i'll", "i'd", "you're", "you've", "you'll", "you'd", "he's", "he'll", "he'd",
  "she's", "she'll", "she'd", "it's", "it'll", "we're", "we've", "we'll", "we'd", "they're",
  "they've", "they'll", "they'd", "that's", "that'll", "there's", "here's", "what's", "who's",
  "where's", "how's", "let's", "don't", "doesn't", "didn't", "isn't", "aren't", "wasn't",
  "weren't", "haven't", "hasn't", "hadn't", "won't", "wouldn't", "can't", "couldn't",
  "shouldn't", "mustn't", "needn't", "ain't", "y'all", "o'clock", "ok", "okay", "email",
  "online", "website", "app", "apps", "internet", "smartphone", "login", "wifi",
];

export class Dictionary {
  /** word (lowercase) → frequency tier (10 = most common). */
  private tiers = new Map<string, number>();
  /** Dialect spellings and accent-less forms: valid, but ranked a little lower as fixes. */
  private variants = new Set<string>();

  constructor() {
    for (const [tier, lists] of TIERS) {
      for (const list of lists) {
        for (const w of list) {
          const k = w.toLowerCase();
          if (!this.tiers.has(k)) this.tiers.set(k, tier);
        }
      }
    }
    for (const w of EXTRA_COMMON) this.tiers.set(w, 10);
    for (const [tier, lists] of VARIANT_TIERS) {
      for (const list of lists) {
        for (const w of list) {
          const k = w.toLowerCase();
          if (!this.tiers.has(k)) { this.tiers.set(k, tier); this.variants.add(k); }
        }
      }
    }
    for (const [k, tier] of [...this.tiers]) {
      if (!/[^\x00-\x7f]/.test(k)) continue;
      const plain = stripAccents(k);
      if (plain !== k && !this.tiers.has(plain)) { this.tiers.set(plain, tier); this.variants.add(plain); }
    }
    for (const [tier, words] of EXTRA_WORDS) {
      for (const w of words) if (!this.tiers.has(w)) this.tiers.set(w, tier);
    }
  }

  /** True for dialect-only spellings and accent-less forms (not in the US/common lists). */
  isVariant(word: string): boolean {
    return this.variants.has(word.toLowerCase());
  }

  get size() { return this.tiers.size; }

  /** All known words (lowercase). */
  words(): IterableIterator<string> { return this.tiers.keys(); }

  /** Frequency tier of a word, or undefined if unknown. */
  tier(word: string): number | undefined {
    return this.tiers.get(word.toLowerCase());
  }

  has(word: string): boolean {
    return this.tiers.has(word.toLowerCase());
  }

  /** Known as written, or as a possessive / plural of a known word. */
  knows(word: string): boolean {
    const w = word.toLowerCase().replace(/’/g, "'");
    if (this.tiers.has(w)) return true;
    if (w.endsWith("'s")) return this.tiers.has(w.slice(0, -2));
    if (w.endsWith("s'")) return this.tiers.has(w.slice(0, -1));
    return false;
  }
}
