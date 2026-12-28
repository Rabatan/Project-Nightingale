/**
 * Try the pipeline from the terminal:
 *   npm run demo -- "their is a speling mistake  here and and he go to school."
 */
import { HarperChecker } from "@nightingale/adapter-harper";
import { Pipeline } from "@nightingale/core";
import { SpellingChecker } from "@nightingale/engine";
import { Library } from "@nightingale/library";
import { binaryInlined } from "harper.js/binaryInlined";

const text = process.argv.slice(2).join(" ") ||
  "their is a speling mistake  here and and he go to school. i ate a apple.";

const library = new Library();
const pipeline = new Pipeline({
  checkers: [
    library,
    new SpellingChecker({ accepts: (t, s, e, r) => library.accepts(t, s, e, r) }),
    new HarperChecker(binaryInlined, { skipKinds: ["Spelling"], accepts: (t, s, e, r) => library.accepts(t, s, e, r) }),
  ],
});
const suggestions = await pipeline.check(text);

console.log(`\n${text}\n`);
for (const s of suggestions) {
  const fix = s.replacements.length ? s.replacements.map((r) => JSON.stringify(r)).join(" / ") : "(no fix)";
  console.log(`[${s.source}/${s.category}] ${s.start}-${s.end} ${JSON.stringify(s.original)} → ${fix}  — ${s.explanation}`);
}
console.log(`\n${suggestions.length} suggestion(s)`);
