import { applySuggestion, Pipeline } from "@nightingale/core";
import { describe, expect, it } from "vitest";
import { Library } from "../src/index.js";

const lib = new Pipeline({ checkers: [new Library()] });
const fixAll = async (text: string) => {
  const ss = await lib.check(text);
  for (const s of [...ss].reverse()) text = applySuggestion(text, s);
  return text;
};

describe("library rules", () => {
  it("removes repeated words", async () => expect(await fixAll("It was the the best.")).toBe("It was the best."));
  it("allows 'had had'", async () => expect(await lib.check("She had had enough.")).toEqual([]));
  it("fixes a/an", async () => {
    expect(await fixAll("I ate a apple.")).toBe("I ate an apple.");
    expect(await fixAll("It is an car.")).toBe("It is a car.");
    expect(await lib.check("An hour, a university, a one-off, an FBI agent.")).toEqual([]);
  });
  it("capitalizes sentence starts", async () => expect(await fixAll("hi there. how are you?")).toBe("Hi there. How are you?"));
  it("collapses extra spaces", async () => expect(await fixAll("Two  spaces.")).toBe("Two spaces."));
});

describe("new rules", () => {
  it("could of → could have", async () => expect(await fixAll("I could of won.")).toBe("I could have won."));
  it("alot → a lot", async () => expect(await fixAll("Thanks alot.")).toBe("Thanks a lot."));
  it("its a → it's a", async () => expect(await fixAll("Its a good day.")).toBe("It's a good day."));
  it("better then → better than", async () => expect(await fixAll("This is better then that.")).toBe("This is better than that."));
  it("keeps 'and then him'", async () => expect(await lib.check("I saw her and then him.")).toEqual([]));
  it("wordy phrases", async () => {
    expect(await fixAll("We met in order to plan.")).toBe("We met to plan.");
    expect(await fixAll("Due to the fact that it rained, we left.")).toBe("Because it rained, we left.");
  });
  it("punctuation spacing", async () => {
    expect(await fixAll("Hello , world.")).toBe("Hello, world.");
    expect(await fixAll("Red,green and blue.")).toBe("Red, green and blue.");
    expect(await fixAll("It ended.Then we left.")).toBe("It ended. Then we left.");
    expect(await fixAll("Wow!!")).toBe("Wow!");
  });
  it("leaves numbers, times, ellipses and abbreviations alone", async () => {
    expect(await lib.check("It costs 1,000 dollars at 10:30 in the U.S. and e.g. here... Wait.")).toEqual([]);
  });
  it("lowercase i", async () => expect(await fixAll("Then i left and i'm happy.")).toBe("Then I left and I'm happy."));
  it("flags long sentences without a fix", async () => {
    const long = "This sentence keeps going " + Array.from({ length: 34 }, (_, i) => ["and", "then", "more", "words"][i % 4]).join(" ") + " until it ends.";
    const s = (await lib.check(long)).find((x) => x.ruleId === "long-sentence");
    expect(s?.replacements).toEqual([]);
  });
  it("a long-sentence note doesn't hide word fixes inside it", async () => {
    const long = "this sentence has a apple " + Array.from({ length: 34 }, (_, i) => ["and", "then", "more", "words"][i % 4]).join(" ") + ".";
    const ids = (await lib.check(long)).map((x) => x.ruleId);
    expect(ids).toEqual(expect.arrayContaining(["long-sentence", "a-an", "sentence-capital"]));
  });
  it("flags passive voice with an actor", async () => {
    const s = (await lib.check("The letter was written by Sam.")).find((x) => x.ruleId === "passive");
    expect(s?.original).toBe("was written");
  });
});

import { readability, syllables } from "../src/index.js";
describe("readability", () => {
  it("counts syllables roughly", () => {
    expect(syllables("cat")).toBe(1);
    expect(syllables("water")).toBe(2);
    expect(syllables("beautiful")).toBe(3);
  });
  it("scores simple text as easy and dense text as hard", () => {
    expect(readability("The cat sat on the mat. It was warm. We had fun.")!.score).toBeGreaterThan(80);
    expect(readability("Notwithstanding considerable organizational complexities, interdepartmental collaboration necessitates comprehensive institutional restructuring.")!.score).toBeLessThan(30);
  });
});
