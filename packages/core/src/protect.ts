/**
 * Finds spans that are not prose: URLs, emails, file paths and names, code identifiers,
 * inline code, CLI flags, @mentions, #tags, versions and unit symbols after numbers.
 * The pipeline drops word-level suggestions that touch these spans, since grammar and
 * spelling rules don't apply inside them ("config.yaml" is not "YAML", "-i" is not "I").
 */

export interface Span { start: number; end: number }

const FILE_EXT =
  "ya?ml|json[c5]?|tsx?|jsx?|mjs|cjs|py|rb|go|rs|java|kt|swift|c|h|cc|cpp|hpp|cs|php|md|mdx|txt|sh|bash|zsh|ps1|bat|sql|toml|ini|cfg|conf|lock|env|html?|css|scss|xml|csv|tsv|log|pdf|png|jpe?g|gif|svg|zip|gz|tar|exe|dll|so|wasm|vue|svelte|ipynb|dockerfile";

const UNITS = "ms|ns|µs|us|s|KB|kB|MB|GB|TB|PB|KiB|MiB|GiB|TiB|Hz|kHz|MHz|GHz|kbps|Mbps|Gbps|px|pt|em|rem|dpi|fps|rpm|mAh|kWh|W|kW|V|mV|°C|°F";

const PATTERNS: RegExp[] = [
  /`[^`\n]+`/g,                                                  // inline code
  /\b(?:https?|ftp|file):\/\/[^\s<>"'`]+/gi,                     // URLs
  /\bwww\.[^\s<>"'`]+/gi,
  /[\p{L}\p{N}._%+-]+@[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)+/gu,     // emails
  /(?<![\p{L}\p{N}_])[@#][\p{L}_][\p{L}\p{N}_-]*/gu,              // @mentions, #tags
  /\b[A-Za-z]:\\[^\s<>"'`]+/g,                                   // Windows paths
  /(?<![\p{L}\p{N}_])(?:~|\.{1,2})?[\p{L}\p{N}_.~-]*\/[\p{L}\p{N}_.\/~-]*[\p{L}\p{N}_\/~-]/gu, // paths with a slash
  /(?<![\p{L}\p{N}_.])\.[A-Za-z][\w.-]*[\w]/gu,                    // dotfiles: .env, .eslintrc.json
  new RegExp(`(?<![\\p{L}\\p{N}_])[\\p{L}\\p{N}_-]+(?:\\.[\\p{L}\\p{N}_-]+)*\\.(?:${FILE_EXT})(?![\\p{L}\\p{N}_])`, "giu"), // file names
  /\b[\p{L}_][\p{L}\p{N}_]*(?:\.[\p{L}_][\p{L}\p{N}_]*)*\([^()\s]*\)/gu,  // calls: getUser(), os.path.join()
  /\b\p{Ll}+\p{Lu}[\p{L}\p{N}]*/gu,                              // camelCase
  /\b\p{L}[\p{L}\p{N}]*_[\p{L}\p{N}_]*/gu,                       // snake_case, ENV_VARS
  /\b[A-Z][A-Z0-9_]*=[^\s]+/g,                                   // NODE_ENV=production
  /(?<!\S)--?[A-Za-z][\w-]*/g,                                   // CLI flags: -i, --dry-run
  /\bv\d+(?:\.\d+)+(?:-[\w.]+)?/g,                               // versions: v2.4.1
];

const UNIT_RE = new RegExp(`(?<=\\d\\s?)(?:${UNITS})(?![\\p{L}\\p{N}])`, "gu");

const TRAILING = /[.,;:!?)\]}'"’”]+$/;

/** Non-prose spans in the text, sorted and merged. */
export function protectedSpans(text: string): Span[] {
  const spans: Span[] = [];
  for (const re of PATTERNS) {
    re.lastIndex = 0;
    for (const m of text.matchAll(re)) {
      let s = m[0];
      // A sentence-ending period or comma after a URL or path isn't part of it.
      if (!s.startsWith("`") && !s.includes("(")) s = s.replace(TRAILING, "");
      if (s.length > 0) spans.push({ start: m.index ?? 0, end: (m.index ?? 0) + s.length });
    }
  }
  for (const m of text.matchAll(UNIT_RE)) spans.push({ start: m.index ?? 0, end: (m.index ?? 0) + m[0].length });
  spans.sort((a, b) => a.start - b.start);
  const merged: Span[] = [];
  for (const sp of spans) {
    const last = merged[merged.length - 1];
    if (last && sp.start < last.end) last.end = Math.max(last.end, sp.end);
    else merged.push({ ...sp });
  }
  return merged;
}

export const overlapsAny = (s: Span, spans: Span[]) => spans.some((p) => s.start < p.end && p.start < s.end);
