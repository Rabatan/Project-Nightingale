/**
 * Spelling benchmark: Nightingale's own engine vs Harper.
 *   npx tsx bench/spelling.ts
 * Prints top-1 / top-3 accuracy and time per word.
 */
import { readFileSync } from "node:fs";
import { HarperChecker } from "@nightingale/adapter-harper";
import { tokenize } from "@nightingale/core";
import { SpellingChecker } from "@nightingale/engine";
import { binaryInlined } from "harper.js/binaryInlined";

const pairs = readFileSync(new URL("./misspellings.txt", import.meta.url), "utf8")
  .split("\n").filter((l) => l && !l.startsWith("#")).map((l) => l.split(",") as [string, string]);

type Engine = { name: string; suggest(w: string): Promise<string[]> };

const ours = new SpellingChecker();
const harper = new HarperChecker(binaryInlined);
const ctx = (w: string) => ({ tokens: tokenize(w), userDictionary: new Set<string>() });

const engines: Engine[] = [
  { name: "Nightingale", suggest: async (w) => ours.suggest(w) },
  { name: "Harper", suggest: async (w) => {
      const s = (await harper.check(w)).find((x) => x.category === "spelling");
      return s?.replacements.map((r) => r.toLowerCase()) ?? [];
  } },
];
await harper.check("warm up");

const misses: Record<string, string[]> = {};
console.log(`${pairs.length} misspellings\n`);
for (const e of engines) {
  let top1 = 0, top3 = 0, ms = 0;
  misses[e.name] = [];
  for (const [bad, good] of pairs) {
    const t = performance.now();
    const s = await e.suggest(bad);
    ms += performance.now() - t;
    if (s[0] === good) top1++;
    if (s.slice(0, 3).includes(good)) top3++;
    else misses[e.name]!.push(`${bad}→${s.slice(0, 3).join("/") || "(none)"}`);
  }
  const pct = (n: number) => `${((100 * n) / pairs.length).toFixed(1)}%`;
  console.log(`${e.name.padEnd(12)} top-1 ${pct(top1).padStart(6)}   top-3 ${pct(top3).padStart(6)}   ${(ms / pairs.length).toFixed(1)} ms/word`);
}
for (const [name, m] of Object.entries(misses)) console.log(`\n${name} misses (not in top 3): ${m.join(", ") || "none"}`);
