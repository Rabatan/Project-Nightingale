/**
 * Scores the engine on the whole corpus.
 *
 *   npm run eval                    print scores and write bench/report.json
 *   npm run eval -- --check         also fail (exit 1) if worse than bench/baseline.json
 *   npm run eval -- --update-baseline   save current scores as the new baseline
 *
 * Recall: expected mistakes caught with the right fix.
 * False alarms: flags on clean text (corpus/clean and cases with no expected mistakes), per 1,000 words.
 * Style-only notes (long sentences, passive voice) don't count as false alarms.
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Suggestion } from "@nightingale/core";
import { makePipeline } from "./make-pipeline.js";

interface Case { text: string; expect: { original: string; fix?: string }[]; tags?: string[]; file?: string }

const root = new URL("..", import.meta.url).pathname;
const corpus = join(root, "corpus");
const args = new Set(process.argv.slice(2));

function loadCases(dir: string): Case[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((f) => f.endsWith(".jsonl")).sort().flatMap((f) =>
    readFileSync(join(dir, f), "utf8").split("\n").filter((l) => l.trim()).map((l, i) => {
      try { return { ...(JSON.parse(l) as Case), file: `${f}:${i + 1}` }; }
      catch { throw new Error(`Bad JSON in ${f} line ${i + 1}`); }
    }));
}

const cases = [...loadCases(join(corpus, "frozen")), ...loadCases(join(corpus, "growing"))];
const clean = existsSync(join(corpus, "clean"))
  ? readdirSync(join(corpus, "clean")).filter((f) => f.endsWith(".txt")).sort()
      .map((f) => ({ file: f, text: readFileSync(join(corpus, "clean", f), "utf8") }))
  : [];

const pipeline = makePipeline();
const counts = (s: Suggestion) => s.category !== "style" && s.scope !== "sentence"; // style notes aren't errors
const words = (t: string) => (t.match(/\p{L}+/gu) ?? []).length;
const norm = (s: string) => s.trim().toLowerCase();

let expected = 0, caught = 0, cleanWords = 0;
const misses: string[] = [], falseAlarms: string[] = [];
const byTag: Record<string, { expected: number; caught: number }> = {};

for (const c of cases) {
  const found = (await pipeline.check(c.text)).filter(counts);
  const used = new Set<Suggestion>();
  for (const e of c.expect) {
    expected++;
    const hit = found.find((s) => !used.has(s) && (norm(s.original) === norm(e.original) || (e.original.trim() === "" && s.original.trim() === "")) &&
      (e.fix === undefined || s.replacements.some((r) => r === e.fix || norm(r) === norm(e.fix!))));
    for (const t of c.tags ?? ["untagged"]) {
      byTag[t] ??= { expected: 0, caught: 0 };
      byTag[t].expected++;
      if (hit) byTag[t].caught++;
    }
    if (hit) { caught++; used.add(hit); }
    else misses.push(`${c.file}: "${e.original}"${e.fix !== undefined ? ` → "${e.fix}"` : ""} in: ${c.text}`);
  }
  if (c.expect.length === 0) {
    cleanWords += words(c.text);
    for (const s of found) falseAlarms.push(`${c.file}: "${s.original}" (${s.ruleId}) in: ${c.text}`);
  }
}
for (const c of clean) {
  cleanWords += words(c.text);
  for (const s of (await pipeline.check(c.text)).filter(counts)) {
    const line = c.text.slice(0, s.start).split("\n").length;
    falseAlarms.push(`clean/${c.file}:${line}: "${s.original}" → ${JSON.stringify(s.replacements[0] ?? "")} (${s.source}/${s.ruleId})`);
  }
}

const report = {
  date: new Date().toISOString(),
  cases: cases.length,
  cleanFiles: clean.length,
  recall: expected ? Math.round((1000 * caught) / expected) / 10 : 0,
  falseAlarmsPer1kWords: cleanWords ? Math.round((10000 * falseAlarms.length) / cleanWords) / 10 : 0,
  expected, caught, cleanWords, falseAlarmCount: falseAlarms.length,
  byTag: Object.fromEntries(Object.entries(byTag).sort().map(([t, v]) => [t, `${v.caught}/${v.expected}`])),
  misses, falseAlarms,
};
writeFileSync(join(root, "bench/report.json"), JSON.stringify(report, null, 2) + "\n");

console.log(`cases ${report.cases} · clean files ${report.cleanFiles}`);
console.log(`recall ${report.recall}% (${caught}/${expected})`);
console.log(`false alarms ${report.falseAlarmsPer1kWords} per 1k words (${falseAlarms.length} in ${cleanWords} words)`);
if (misses.length) console.log(`\nmisses:\n  ${misses.join("\n  ")}`);
if (falseAlarms.length) console.log(`\nfalse alarms:\n  ${falseAlarms.join("\n  ")}`);

const baselinePath = join(root, "bench/baseline.json");
if (args.has("--update-baseline")) {
  writeFileSync(baselinePath, JSON.stringify({ date: report.date, recall: report.recall, falseAlarmsPer1kWords: report.falseAlarmsPer1kWords }, null, 2) + "\n");
  console.log("\nbaseline updated");
}
if (args.has("--check")) {
  const base = JSON.parse(readFileSync(baselinePath, "utf8")) as { recall: number; falseAlarmsPer1kWords: number };
  const worse = [];
  if (report.recall < base.recall) worse.push(`recall dropped ${base.recall}% → ${report.recall}%`);
  if (report.falseAlarmsPer1kWords > base.falseAlarmsPer1kWords) worse.push(`false alarms rose ${base.falseAlarmsPer1kWords} → ${report.falseAlarmsPer1kWords} per 1k words`);
  if (worse.length) { console.error(`\nWORSE THAN BASELINE: ${worse.join("; ")}`); process.exit(1); }
  console.log(`\nnot worse than baseline (recall ${base.recall}%, false alarms ${base.falseAlarmsPer1kWords})`);
}
