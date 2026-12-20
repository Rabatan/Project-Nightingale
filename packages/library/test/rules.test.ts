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

describe("learner phrases", () => {
  it("drops redundant particles", async () => {
    expect(await fixAll("Please return back the form.")).toBe("Please return the form.");
    expect(await fixAll("Kindly revert back soon.")).toBe("Kindly revert soon.");
    expect(await fixAll("She coped up with it.")).toBe("She coped with it.");
    expect(await fixAll("He emphasised on quality.")).toBe("He emphasised quality.");
    expect(await fixAll("You mentioned about the fee.")).toBe("You mentioned the fee.");
    expect(await fixAll("Can you repeat again?")).toBe("Can you repeat?");
  });
  it("fixes prepositions and plurals", async () => {
    expect(await fixAll("Can you explain me this?")).toBe("Can you explain to me this?");
    expect(await fixAll("She was angry on him.")).toBe("She was angry with him.");
    expect(await fixAll("It is cheap. In the other hand, it is slow.")).toBe("It is cheap. On the other hand, it is slow.");
    expect(await fixAll("One of my friend called.")).toBe("One of my friends called.");
  });
  it("leaves correct look-alikes alone", async () => {
    for (const t of [
      "He finally got his back pay.", "We should return back issues to the shelf.",
      "Please explain US trade policy.", "She was angry on her behalf.", "I was annoyed on Monday.",
      "He mentioned about 20 problems.", "The warning is emphasized on the label.",
      "She held a pen in one hand and a cup in the other hand.", "We tried again and again; it repeated again and again.",
      "One of my friend's cars broke down.", "We had a discussion about it.",
    ]) expect(await lib.check(t), t).toEqual([]);
  });
});

describe("did + past", () => {
  it("uses the base form after do/does/did", async () => {
    expect(await fixAll("I didn't went there.")).toBe("I didn't go there.");
    expect(await fixAll("She did not told me.")).toBe("She did not tell me.");
    expect(await fixAll("Did you saw it?")).toBe("Did you see it?");
    expect(await fixAll("He doesn't knew.")).toBe("He doesn't know.");
  });
  it("leaves correct uses alone", async () => {
    for (const t of [
      "Did you go home?", "They did not find it.", "The company was founded and did not grow.",
      "Whatever she did went well.", "I did, and then I left.", "What they did made sense.",
    ]) expect(await lib.check(t), t).toEqual([]);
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
