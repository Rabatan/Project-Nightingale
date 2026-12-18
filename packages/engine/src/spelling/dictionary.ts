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

const TIERS: [number, string[][]][] = [
  [10, [e10, a10]], [20, [e20, a20]], [35, [e35, a35]], [40, [e40, a40]],
  [50, [e50, a50]], [55, [e55, a55]], [60, [e60, a60]], [70, [e70, a70]],
];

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
