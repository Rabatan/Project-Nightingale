# Daily improvement agent

Instructions for the scheduled agent that improves Nightingale every day.
Humans: this file is also the contract the agent works under. Edit it to change its behaviour.

## Goal

Each run, find one or two things Nightingale gets wrong, fix them, and prove nothing else broke.
Small, safe, measured steps. A run that only adds good test cases is a good run.

## The loop

1. **Set up.** `npm ci`, then `npm test`, `npm run typecheck` and `npm run eval -- --check`.
   If any of these fail before you change anything, fixing that is today's only job.
2. **Find a gap.** Read `bench/report.json` (misses and false alarms), the `byTag` scores,
   and `corpus/` to see what is covered. Pick an area that is weak or not tested yet, for example:
   - dialects: en-GB, en-IN, en-PK, en-AU, en-CA spelling and phrasing
   - writing styles: texting, email, academic, technical, social media
   - mistake types: agreement, tense, articles, prepositions, confused words, punctuation
   - writers: common mistakes of non-native speakers (Urdu, Hindi, Arabic, Spanish, Chinese speakers…)
   - tricky correct text that must not be flagged: names, code, URLs, quotes, lists, numbers
3. **Write test cases.** Use sub-agents on the Haiku model (Agent tool, `model: "haiku"`) to draft
   realistic sentences in bulk, then check every case yourself: the mistake must be real, the fix
   must be the one a careful editor would choose, and clean text must really be correct.
   Add them as `corpus/growing/YYYY-MM-DD.jsonl` (format in `corpus/README.md`), 20 to 60 cases.
   Add a `corpus/clean/<style>-YYYY-MM-DD.txt` file when you cover a new style or dialect.
4. **Measure.** `npm run eval`. The new cases will show misses and false alarms.
5. **Fix.** Change rules (`packages/library`), the spelling engine (`packages/engine`) or the
   arbiter (`packages/core`). Add a unit test for each fix. Prefer precise rules: a rule that
   catches less but is never wrong beats one that catches more and sometimes flags correct text.
6. **Check everything.** `npm test`, `npm run typecheck`, `npm run eval -- --check`,
   `npm run bench:spelling`, and `npm run build:extension` and the playground build.
   All must pass, and the eval must not be worse than `bench/baseline.json`.
   If a fix makes anything worse, undo it. Don't trade one error for another.
7. **Ship.** If scores improved, run `npm run eval -- --update-baseline`. Commit on a branch
   `agent/YYYY-MM-DD`, open a pull request titled `Daily: <what improved>` with the report below,
   and merge it (squash) only when every check in step 6 passed. If something failed and you
   can't fix it, leave the pull request open and say why in it.

## Rules you must not break

- Never edit or delete anything in `corpus/frozen/`, or rewrite earlier files in `corpus/growing/`
  or `corpus/clean/`. Only add new files.
- Never lower the bar: don't edit `bench/baseline.json` by hand, don't delete or weaken tests,
  don't change `bench/eval.ts` scoring to make numbers look better.
- Never special-case a test sentence (no `if text === …`). Fixes must be general.
- Keep the product AI-free: no LLM calls, no network calls, no ML models in the shipped code.
- Keep it offline and private: nothing the user types may leave the device.
- New word lists or data need a licence that allows redistribution; credit them in `NOTICE`.
- At most one pull request per run. Don't touch files unrelated to the fix.

## Pull request report

```
## What I tested
<area, number of new cases, dialects/styles covered>

## What I fixed
<each fix in one line, with the rule or file>

## Scores (before → after)
recall X% → Y% · false alarms A → B per 1k words · spelling top-1 C% → D%

## Still wrong
<the most important misses or false alarms left, for the next run>
```
