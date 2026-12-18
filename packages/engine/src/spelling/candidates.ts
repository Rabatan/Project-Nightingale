import type { Dictionary } from "./dictionary.js";

/**
 * Finds known words within N edits of a word by walking a trie of the
 * dictionary and computing edit-distance rows as it goes (Damerau, unit cost).
 * Branches whose best possible distance already exceeds N are cut, so only a
 * small part of the trie is visited: a few milliseconds per word.
 */
/**
 * A compact trie stored in flat typed arrays (first-child / next-sibling):
 * about 1/10 of the memory of an object-per-node trie.
 */
class Trie {
  ch: Uint16Array; child: Int32Array; sibling: Int32Array; word: Int32Array;
  words: string[] = [];
  private size = 1;

  constructor(words: Iterable<string>) {
    let cap = 1 << 18;
    this.ch = new Uint16Array(cap); this.child = new Int32Array(cap).fill(-1);
    this.sibling = new Int32Array(cap).fill(-1); this.word = new Int32Array(cap).fill(-1);
    const grow = () => {
      cap *= 2;
      const g16 = (a: Uint16Array) => { const b = new Uint16Array(cap); b.set(a); return b; };
      const g32 = (a: Int32Array) => { const b = new Int32Array(cap).fill(-1); b.set(a); return b; };
      this.ch = g16(this.ch); this.child = g32(this.child); this.sibling = g32(this.sibling); this.word = g32(this.word);
    };
    for (const w of words) {
      let n = 0;
      for (let i = 0; i < w.length; i++) {
        const code = w.charCodeAt(i);
        let c = this.child[n]!, prev = -1;
        while (c !== -1 && this.ch[c] !== code) { prev = c; c = this.sibling[c]!; }
        if (c === -1) {
          if (this.size >= cap) grow();
          c = this.size++;
          this.ch[c] = code;
          if (prev === -1) this.child[n] = c; else this.sibling[prev] = c;
        }
        n = c;
      }
      this.word[n] = this.words.length;
      this.words.push(w);
    }
  }
}

const tries = new WeakMap<Dictionary, Trie>();

function trieFor(dict: Dictionary): Trie {
  let t = tries.get(dict);
  if (!t) { t = new Trie(dict.words()); tries.set(dict, t); }
  return t;
}

export function knownCandidates(word: string, dict: Dictionary, maxEdits = 2): Set<string> {
  const target = word.toLowerCase();
  const found = new Set<string>();
  const trie = trieFor(dict);
  const first = Array.from({ length: target.length + 1 }, (_, i) => i);

  const walk = (node: number, ch: string, prevCh: string, prevRow: number[], prevPrevRow: number[] | null) => {
    const row = [prevRow[0]! + 1];
    let min = row[0]!;
    for (let j = 1; j <= target.length; j++) {
      const t = target[j - 1]!;
      let v = Math.min(row[j - 1]! + 1, prevRow[j]! + 1, prevRow[j - 1]! + (t === ch ? 0 : 1));
      if (prevPrevRow && j > 1 && t === prevCh && target[j - 2] === ch) v = Math.min(v, prevPrevRow[j - 2]! + 1);
      row.push(v);
      if (v < min) min = v;
    }
    const wi = trie.word[node]!;
    if (wi !== -1 && row[target.length]! <= maxEdits && trie.words[wi] !== target) found.add(trie.words[wi]!);
    if (min <= maxEdits) {
      for (let c = trie.child[node]!; c !== -1; c = trie.sibling[c]!) walk(c, String.fromCharCode(trie.ch[c]!), ch, row, prevRow);
    }
  };

  for (let c = trie.child[0]!; c !== -1; c = trie.sibling[c]!) walk(c, String.fromCharCode(trie.ch[c]!), "", first, null);
  return found;
}
