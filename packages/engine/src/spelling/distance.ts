/**
 * Weighted Damerau–Levenshtein distance tuned for typing mistakes.
 * Cheaper edits are the mistakes people actually make:
 *   - hitting a neighbouring key (QWERTY)        0.6
 *   - swapping two letters ("teh")               0.5
 *   - dropping the "h" of a digraph ("wich")     0.6
 *   - doubling or undoubling a letter ("untill")  0.5
 *   - mixing up vowels ("seperate")              0.7
 *   - anything else                              1.0
 */

const ROWS = ["qwertyuiop", "asdfghjkl", "zxcvbnm"];
const POS = new Map<string, [number, number]>();
ROWS.forEach((row, r) => [...row].forEach((ch, c) => POS.set(ch, [r, c + r * 0.5])));

function adjacent(a: string, b: string): boolean {
  const pa = POS.get(a), pb = POS.get(b);
  if (!pa || !pb) return false;
  return Math.abs(pa[0] - pb[0]) <= 1 && Math.abs(pa[1] - pb[1]) <= 1;
}

const VOWELS = new Set("aeiouy");

function substCost(a: string, b: string): number {
  if (a === b) return 0;
  if (VOWELS.has(a) && VOWELS.has(b)) return 0.7;
  if (adjacent(a, b)) return 0.6;
  // Common sound-alike consonant swaps.
  const pair = a < b ? a + b : b + a;
  if (["cs", "ck", "ks", "sz", "fv", "mn", "dt", "bp", "gj"].includes(pair)) return 0.8;
  return 1;
}

function indelCost(word: string, i: number): number {
  const ch = word[i];
  // Inserting/deleting a letter next to the same letter (doubling) is cheap.
  if (ch && (word[i - 1] === ch || word[i + 1] === ch)) return 0.5;
  // The silent "h" in ch, sh, th, wh, gh, ph, rh: often dropped.
  if (ch === "h" && /[cstwgpr]/.test(word[i - 1] ?? "")) return 0.6;
  return 1;
}

export function typoDistance(source: string, target: string): number {
  const s = source.toLowerCase(), t = target.toLowerCase();
  const n = s.length, m = t.length;
  const d: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = 1; i <= n; i++) d[i]![0] = d[i - 1]![0]! + indelCost(s, i - 1);
  for (let j = 1; j <= m; j++) d[0]![j] = d[0]![j - 1]! + indelCost(t, j - 1);
  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      let best = Math.min(
        d[i - 1]![j]! + indelCost(s, i - 1),        // extra letter in source
        d[i]![j - 1]! + indelCost(t, j - 1),        // missing letter in source
        d[i - 1]![j - 1]! + substCost(s[i - 1]!, t[j - 1]!),
      );
      if (i > 1 && j > 1 && s[i - 1] === t[j - 2] && s[i - 2] === t[j - 1] && s[i - 1] !== s[i - 2]) {
        best = Math.min(best, d[i - 2]![j - 2]! + 0.5); // transposition
      }
      d[i]![j] = best;
    }
  }
  return d[n]![m]!;
}
