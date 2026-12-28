# Nightingale

An open-source, offline, **AI-free** writing assistant. A private alternative to Grammarly:
no LLMs, no cloud, your text never leaves your device.

> Status: early. Spelling comes from Nightingale's own engine; mechanics, common errors,
> clarity and style from our own rule library; grammar agreement still from Harper,
> which our engine replaces piece by piece.

## How it works

```
text → core (tokenize once)
         ├─ library   our rules: mechanics, grammar, style… (+ veto on engine candidates)
         ├─ engine    proposes candidate fixes for flagged spans (non-AI generators)
         └─ harper    temporary detector, later a benchmark
                ↓
       arbiter → merges, resolves overlaps, ranks → suggestions
```

Every part speaks one format, the `Suggestion` type in `packages/core/src/types.ts`.

## Packages

| Package | What it is |
|---|---|
| `core` | Shared `Suggestion` format, tokenizer, arbiter, pipeline |
| `library` | Nightingale's own rules: mechanics (`repeated-word`, `a-an`, `sentence-capital`, `extra-spaces`, `punctuation`, `lowercase-i`), grammar (`common-errors`, `learner-phrases`, `did-past`, `learner-grammar`, `confused-words`, `verb-forms`, `learner-nouns`, `prepositions`, `apostrophes`), clarity and style (`wordy`, `long-sentence`, `passive`), plus a readability score |
| `engine` | Nightingale's own spelling engine: SCOWL dictionary, trie search within two edits, typo-weighted ranking |
| `adapter-harper` | Wraps [Harper](https://github.com/Automattic/harper) into the `Suggestion` format |
| `extension` | Chrome extension (Manifest V3) that underlines mistakes in text boxes |
| `playground` | Web demo page: the same engine running fully in the browser |

## Getting started

Needs Node.js 20+.

```bash
npm install
npm test                 # run the tests
npm run typecheck        # TypeScript checks
npm run demo -- "he go to school and and i ate a apple"
npm run build:extension  # builds packages/extension/dist
npm run build -w @nightingale/playground  # builds the web demo into packages/playground/dist
```

### Load the extension in Chrome

1. `npm run build:extension`
2. Open `chrome://extensions`, turn on **Developer mode**
3. **Load unpacked** → choose `packages/extension/dist`
4. Open `docs/test-page.html` (or any site with a text box or a rich editor like Gmail), click into it and type

## Spelling benchmark

`npx tsx bench/spelling.ts` runs both engines on 122 common misspellings (`bench/misspellings.txt`):

| Engine | Top-1 | Top-3 | Speed |
|---|---|---|---|
| Nightingale | 95.9% | 98.4% | ~2 ms/word |
| Harper | 82.0% | 91.0% | ~3 ms/word |

The list was written for this project and some of its words were used while tuning, so
treat it as a sanity check; an independent test set is still to come.

## Corpus and daily agent

`corpus/` holds test sentences in many dialects and styles, and `npm run eval` scores the
engine on them: recall (mistakes caught with the right fix) and false alarms on clean text.
`bench/baseline.json` keeps the best scores; `npm run eval -- --check` fails if a change makes
either worse. A scheduled agent extends the corpus and fixes what it finds every day,
following `AGENT.md`.

## Roadmap

1. **Foundation** ✅ monorepo, `Suggestion` format, Harper adapter, extension MVP (textareas)
2. **Own spelling engine** ✅ replaces Harper's spelling
3. **More mechanics rules** ✅ punctuation spacing, doubled marks, lowercase "i", its/it's, could of
   (also done early: wordy phrases, long sentences, passive voice, readability score,
   and rich editors like Gmail in the extension)
4. Rule-based grammar (part-of-speech tagging, agreement, confused words)
5. Context grammar (optional)
6. Clarity and style
7. Tone
8. Personalization, more platforms, more languages

## Adding a rule

Create a file in `packages/library/src/rules/`, export a `Rule`, add it to `ALL_RULES`
in `packages/library/src/index.ts`, and add tests in `packages/library/test/`.

## License

Apache-2.0. See `LICENSE` and `NOTICE`.
