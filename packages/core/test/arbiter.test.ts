import { describe, expect, it } from "vitest";
import { applySuggestion, arbitrate, makeSuggestion, Pipeline, protectedSpans, tokenize, type Suggestion } from "../src/index.js";

const s = (o: Partial<Suggestion> & Pick<Suggestion, "start" | "end" | "source">) =>
  makeSuggestion({
    original: "", replacements: ["x"], category: "grammar", confidence: 0.9,
    ruleId: "t", explanation: "", ...o,
  });

describe("tokenize", () => {
  it("covers the whole input losslessly", () => {
    const text = "Don't stop, ten-year-old!\nOK  2.5";
    expect(tokenize(text).map((t) => t.text).join("")).toBe(text);
  });
  it("keeps contractions and hyphenated words whole", () => {
    expect(tokenize("don't ten-year-old").filter((t) => t.kind === "word").map((t) => t.text))
      .toEqual(["don't", "ten-year-old"]);
  });
});

describe("arbitrate", () => {
  it("library beats harper on overlap", () => {
    const out = arbitrate([s({ start: 0, end: 5, source: "harper" }), s({ start: 2, end: 4, source: "library" })]);
    expect(out.map((x) => x.source)).toEqual(["library"]);
  });
  it("a grammar fix beats an overlapping capitalization fix", () => {
    const out = arbitrate([
      s({ start: 0, end: 1, source: "library", category: "mechanics" }),
      s({ start: 0, end: 5, source: "harper", category: "grammar" }),
    ]);
    expect(out.map((x) => x.category)).toEqual(["grammar"]);
  });
  it("engine spelling beats harper on the exact same span", () => {
    const out = arbitrate([
      s({ start: 0, end: 6, source: "harper", category: "grammar" }),
      s({ start: 0, end: 6, source: "engine", category: "spelling" }),
    ]);
    expect(out.map((x) => x.source)).toEqual(["engine"]);
  });
  it("harper still wins a wider overlapping span", () => {
    const out = arbitrate([
      s({ start: 0, end: 10, source: "harper", category: "grammar" }),
      s({ start: 0, end: 6, source: "engine", category: "spelling" }),
    ]);
    expect(out.map((x) => x.source)).toEqual(["harper"]);
  });
  it("drops low-confidence engine suggestions", () => {
    expect(arbitrate([s({ start: 0, end: 1, source: "engine", confidence: 0.5 })])).toEqual([]);
  });
  it("keeps non-overlapping suggestions sorted", () => {
    const out = arbitrate([s({ start: 6, end: 8, source: "harper" }), s({ start: 0, end: 2, source: "harper" })]);
    expect(out.map((x) => x.start)).toEqual([0, 6]);
  });
});

describe("applySuggestion", () => {
  it("replaces the span", () => {
    expect(applySuggestion("he go home", s({ start: 3, end: 5, source: "library", replacements: ["goes"] })))
      .toBe("he goes home");
  });
});

describe("protected spans", () => {
  const covered = (text: string, piece: string) => {
    const at = text.indexOf(piece);
    return protectedSpans(text).some((p) => p.start <= at && p.end >= at + piece.length);
  };
  it("covers URLs, emails, paths, files, identifiers, flags, versions and units", () => {
    const t = "Open https://example.com/api?id=1. Mail a.b@example.org, edit src/index.ts, config.yaml, " +
      "~/.bashrc and C:\\Users\\dev. Call getUser() with userId, retry_count or NODE_ENV=production. " +
      "Run git rebase -i or --dry-run on v2.4.1 with @sam #ops `npm ci`, 16 GB and 250 ms.";
    for (const p of ["https://example.com/api?id=1", "a.b@example.org", "src/index.ts", "config.yaml", "~/.bashrc",
      "C:\\Users\\dev", "getUser()", "userId", "retry_count", "NODE_ENV=production", "-i", "--dry-run", "v2.4.1",
      "@sam", "#ops", "`npm ci`", "GB", "ms"]) expect(covered(t, p), p).toBe(true);
  });
  it("leaves sentence-ending periods and plain prose alone", () => {
    const t = "See https://example.com. Then it was the the best day... and more.";
    expect(protectedSpans(t).map((p) => t.slice(p.start, p.end))).toEqual(["https://example.com"]);
  });
  it("the pipeline skips word suggestions inside them", async () => {
    const flagAll = { name: "all", check: (text: string) => tokenize(text).filter((x) => x.kind === "word")
      .map((x) => s({ start: x.start, end: x.end, source: "library", original: x.text })) };
    const out = await new Pipeline({ checkers: [flagAll] }).check("Edit config.yaml now");
    expect(out.map((x) => x.original)).toEqual(["Edit", "now"]);
  });
});
