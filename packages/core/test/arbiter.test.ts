import { describe, expect, it } from "vitest";
import { applySuggestion, arbitrate, makeSuggestion, tokenize, type Suggestion } from "../src/index.js";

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
