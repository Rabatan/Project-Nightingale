import { describe, expect, it } from "vitest";
import { binaryInlined } from "harper.js/binaryInlined";
import { HarperChecker } from "../src/index.js";

describe("harper adapter", () => {
  it("never flags British words as regionalisms", async () => {
    const h = new HarperChecker(binaryInlined);
    await h.setup();
    const out = await h.check("We parked the lorry outside the flat and filled the car with petrol.");
    expect(out.filter((s) => s.ruleId === "Regionalism")).toEqual([]);
    expect(out.map((s) => s.original)).not.toContain("lorry");
  });
});
