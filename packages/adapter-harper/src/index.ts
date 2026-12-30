import { makeSuggestion, type Category, type Checker, type Suggestion } from "@nightingale/core";
import { LocalLinter, SuggestionKind, type BinaryModule, type Linter } from "harper.js";

/**
 * Temporary detector: wraps Harper (Apache-2.0, by Automattic) and converts
 * its lints into Nightingale suggestions. Our own library and engine replace
 * it piece by piece, and it stays around as a benchmark.
 */
export class HarperChecker implements Checker {
  readonly name = "harper";
  private linter: Linter;
  private skip: Set<string>;
  private accepts?: (text: string, start: number, end: number, replacement: string) => boolean;

  /**
   * @param binary Harper's WASM module. In Node use `binaryInlined` from
   *   "harper.js/binaryInlined"; in the extension load the .wasm file by URL.
   * @param options.skipKinds Harper lint kinds to ignore, e.g. ["Spelling"]
   *   once Nightingale's own engine handles spelling.
   * @param options.accepts Veto from Nightingale's library (`Library.accepts`): replacements it
   *   rejects are dropped, and a lint whose every replacement is rejected is dropped too.
   */
  constructor(binary: BinaryModule, options: {
    skipKinds?: string[];
    accepts?: (text: string, start: number, end: number, replacement: string) => boolean;
  } = {}) {
    this.linter = new LocalLinter({ binary });
    this.skip = new Set([...ALWAYS_SKIP, ...(options.skipKinds ?? [])]);
    this.accepts = options.accepts;
  }

  setup(): Promise<void> {
    return this.linter.setup();
  }

  async check(text: string): Promise<Suggestion[]> {
    const lints = await this.linter.lint(text);
    const toUtf16 = codePointToUtf16(text);
    const out: Suggestion[] = [];
    for (const lint of lints) {
      if (this.skip.has(lint.lint_kind())) continue;
      const span = lint.span();
      const start = toUtf16(span.start), end = toUtf16(span.end);
      const original = text.slice(start, end);
      const proposed = unique(
        lint.suggestions().map((s) =>
          s.kind() === SuggestionKind.Remove ? ""
          : s.kind() === SuggestionKind.InsertAfter ? original + s.get_replacement_text()
          : s.get_replacement_text(),
        ),
      );
      const replacements = this.accepts ? proposed.filter((r) => this.accepts!(text, start, end, r)) : proposed;
      if (proposed.length && !replacements.length) continue;
      out.push(makeSuggestion({
        start, end, original, replacements,
        category: mapKind(lint.lint_kind()),
        confidence: replacements.length ? 0.75 : 0.6,
        source: "harper",
        ruleId: lint.lint_kind(),
        explanation: lint.message(),
      }));
    }
    return out;
  }
}

/**
 * Harper's "Regionalism" lints call British words wrong in American English ("lorry" → "truck",
 * "petrol" → "gas"). Nightingale accepts every English dialect, so these are always false alarms.
 */
const ALWAYS_SKIP = ["Regionalism"];

const unique = (xs: string[]) => [...new Set(xs)];

function mapKind(kind: string): Category {
  switch (kind) {
    case "Spelling": return "spelling";
    case "Capitalization": case "Punctuation": case "Formatting": case "Repetition": return "mechanics";
    case "Agreement": case "Grammar": case "Usage": case "WordChoice": return "grammar";
    case "Readability": case "Redundancy": return "clarity";
    case "Style": case "Enhancement": return "style";
    default: return "other";
  }
}

/** Harper reports offsets in Unicode code points; JS strings use UTF-16 units. */
function codePointToUtf16(text: string): (cp: number) => number {
  if (!/[\uD800-\uDFFF]/.test(text)) return (cp) => cp; // fast path: no astral chars
  const map: number[] = [];
  let u = 0;
  for (const ch of text) { map.push(u); u += ch.length; }
  map.push(u);
  return (cp) => map[cp] ?? u;
}
