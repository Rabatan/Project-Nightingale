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
  it("skips titles like Mr. and Dr. at a sentence start", async () => {
    expect(await flagged("Mr. Khan is here. Dr. Rao left. Mrs. Ali called.")).toEqual([]);
    expect(await flagged("Mr is not a word on its own.")).toEqual(["Mr"]);
  });
  it("knows everyday software terms", async () => {
    expect(await flagged("Run npm, rebase the fixup, then refactor the config on localhost.")).toEqual([]);
  });
  it("capitalises lowercase days, months, languages and countries", async () => {
    const out = await p.check("We meet on monday in 12 october, speak urdu, and many indians' friends left pakistan.");
    expect(out.map((s) => [s.original, s.replacements[0]])).toEqual([
      ["monday", "Monday"], ["october", "October"], ["urdu", "Urdu"], ["indians", "Indians"], ["pakistan", "Pakistan"],
    ]);
    expect(out.every((s) => s.ruleId === "proper-noun-capital")).toBe(true);
  });
  it("leaves capitalised proper nouns and look-alike common words alone", async () => {
    expect(await flagged("Monday was busy. Pakistan's team flew to Canada in January.")).toEqual([]);
    expect(await flagged("You may march on, polish the china and carve the turkey, said the august judge.")).toEqual([]);
    expect(await flagged("See https://example.com/monday or #mondaymotivation or sales_january.csv today.")).toEqual([]);
  });
  it("flags unknown words even without a fix", async () => {
    expect(await flagged("this is xqzvbt here")).toEqual(["xqzvbt"]);
  });
  it("respects the user dictionary", async () => {
    const q = new Pipeline({ checkers: [sc], userDictionary: ["nightingale", "houney"] });
    expect((await q.check("houney is great")).length).toBe(0);
  });
  it("accepts British, Canadian and Australian spellings", async () => {
    expect(await flagged("The organisers travelled to the theatre centre; my favourite colour is grey, and the cheque bounced."))
      .toEqual([]);
  });
  it("accepts loanwords typed without accents", async () => {
    expect(await flagged("We met at a cafe; her fiance ordered a souffle, then creme brulee, with deja vu.")).toEqual([]);
  });
  it("accepts common South Asian English words", async () => {
    expect(await flagged("Bring chai, biryani and a kurta for the mehndi, inshallah.")).toEqual([]);
    expect(await flagged("Can we prepone the meeting? It was preponed last week too.")).toEqual([]);
  });
  it("still catches typos, and offers dialect fixes", () => {
    expect(sc.suggest("favourate")).toContain("favourite");
    expect(sc.suggest("behavour")).toContain("behaviour");
    expect(sc.suggest("colur")[0]).toBe("color"); // US form wins a tie with "colour"
  });
  it("weights typing mistakes as cheap", () => {
    expect(typoDistance("teh", "the")).toBeLessThan(typoDistance("teh", "tea"));
    expect(typoDistance("untill", "until")).toBeLessThan(1);
  });
  it("accepts common first names when capitalised, and maths / pm", async () => {
    expect(await flagged("Ahmed and Ayesha met Ravi at 5 pm. Ahmed's maths class ended.")).toEqual([]);
    expect(sc.suggest("ahmed")).not.toEqual([]);
  });
});
