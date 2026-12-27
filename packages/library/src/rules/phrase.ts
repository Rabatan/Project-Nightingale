import { makeSuggestion, type Category, type Suggestion } from "@nightingale/core";
import type { Rule } from "../rule.js";

/** One phrase pattern: a regex (matched on whole words, case-insensitive) and its fix. */
export interface Phrase {
  find: string;
  /** Replacement; "$1" etc. refer to capture groups. Omit to flag without a fix. */
  fix?: string;
  /** Several replacements, best first ("$1" etc. allowed). Used instead of `fix`. */
  fixes?: string[];
  /** Computes the replacements from the match, for fixes a template can't express. */
  replace?: (m: RegExpMatchArray) => string[];
  why: string;
  /** Match case exactly (default: ignore case). */
  caseSensitive?: boolean;
}

/**
 * Builds a rule from a list of phrases. Matching ignores case; replacements
 * keep the original's leading capital.
 */
export function phraseRule(o: {
  id: string; category: Category; description: string; confidence: number; phrases: Phrase[];
}): Rule {
  const compiled = o.phrases.map((p) => ({ ...p, re: new RegExp(`(?<![\\p{L}'’])${p.find}(?![\\p{L}'’])`, p.caseSensitive ? "gu" : "giu") }));
  return {
    id: o.id,
    category: o.category,
    description: o.description,
    enabledByDefault: true,
    check(text) {
      const out: Suggestion[] = [];
      for (const p of compiled) {
        p.re.lastIndex = 0;
        for (const m of text.matchAll(p.re)) {
          const start = m.index ?? 0, original = m[0];
          const templates = p.fixes ?? (p.fix !== undefined ? [p.fix] : []);
          const raw = p.replace ? p.replace(m) : templates.map((t) => t.replace(/\$(\d)/g, (_, g) => m[Number(g)] ?? ""));
          const replacements = raw.map((r) => (/^\p{Lu}/u.test(original) && r ? r[0]!.toUpperCase() + r.slice(1) : r));
          out.push(makeSuggestion({
            start, end: start + original.length, original, replacements,
            category: o.category, confidence: o.confidence, source: "library",
            ruleId: o.id, explanation: p.why,
          }));
        }
      }
      return out;
    },
  };
}
