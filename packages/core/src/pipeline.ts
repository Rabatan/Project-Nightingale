import { arbitrate, DEFAULT_ARBITER, type ArbiterOptions } from "./arbiter.js";
import { tokenize } from "./tokenize.js";
import type { Checker, Suggestion } from "./types.js";

export interface PipelineOptions {
  checkers: Checker[];
  userDictionary?: Iterable<string>;
  arbiter?: ArbiterOptions;
}

/**
 * The Nightingale pipeline: tokenize once, run every checker on the same
 * tokens, then let the arbiter merge the results.
 */
export class Pipeline {
  private checkers: Checker[];
  private userDictionary: Set<string>;
  private arbiter: ArbiterOptions;

  constructor(o: PipelineOptions) {
    this.checkers = o.checkers;
    this.userDictionary = new Set([...(o.userDictionary ?? [])].map((w) => w.toLowerCase()));
    this.arbiter = o.arbiter ?? DEFAULT_ARBITER;
  }

  addToDictionary(word: string) {
    this.userDictionary.add(word.toLowerCase());
  }

  async check(text: string): Promise<Suggestion[]> {
    const ctx = { tokens: tokenize(text), userDictionary: this.userDictionary };
    const results = await Promise.all(
      this.checkers.map(async (c) => {
        try {
          return await c.check(text, ctx);
        } catch (err) {
          console.error(`[nightingale] checker "${c.name}" failed:`, err);
          return [];
        }
      }),
    );
    const merged = results.flat().filter(
      (s) => !(s.category === "spelling" && this.userDictionary.has(s.original.toLowerCase())),
    );
    return arbitrate(merged, this.arbiter);
  }
}
