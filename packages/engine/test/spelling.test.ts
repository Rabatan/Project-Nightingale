import { Pipeline } from "@nightingale/core";
import { describe, expect, it } from "vitest";
import { SpellingChecker, typoDistance } from "../src/index.js";

const sc = new SpellingChecker();
const p = new Pipeline({ checkers: [sc] });
const flagged = async (text: string) => (await p.check(text)).map((s) => s.original);

describe("spelling engine", () => {
  it("fixes classic misspellings", () => {
    for (const [bad, good] of [["teh", "the"], ["recieve", "receive"], ["definately", "definitely"],
      ["wich", "which"], ["accomodate", "accommodate"], ["untill", "until"], ["thier", "their"]]) {
      expect(sc.suggest(bad!)[0]).toBe(good);
    }
  });
  it("keeps the original capitalisation", async () => {
    expect((await p.check("Teh end."))[0]?.replacements[0]).toBe("The");
  });
  it("skips names, acronyms, URLs, contractions and codes", async () => {
    expect(await flagged("Safwan said NASA's iPhone can't open https://github.com/quasaar or a 5km gr8 run, isn't it?"))
      .toEqual([]);
  });
  it("flags unknown words even without a fix", async () => {
    expect(await flagged("this is xqzvbt here")).toEqual(["xqzvbt"]);
  });
  it("respects the user dictionary", async () => {
    const q = new Pipeline({ checkers: [sc], userDictionary: ["nightingale", "houney"] });
    expect((await q.check("houney is great")).length).toBe(0);
  });
  it("weights typing mistakes as cheap", () => {
    expect(typoDistance("teh", "the")).toBeLessThan(typoDistance("teh", "tea"));
    expect(typoDistance("untill", "until")).toBeLessThan(1);
  });
});
