import { describe, expect, it } from "vitest";
import { getCategoryDefaultPayer } from "./categories";

describe("getCategoryDefaultPayer", () => {
  it.each([
    ["Gift Daniel", "daniel"],
    ["Gift Adel", "adel"],
    ["Learning Daniel", "daniel"],
    ["Learning Adel", "adel"],
    ["Transport Daniel", "daniel"],
    ["Transport Adel", "adel"],
    ["Groceries", "joint"],
  ])("defaults %s to %s", (category, payer) => {
    expect(getCategoryDefaultPayer(category)).toBe(payer);
  });

  it("preserves the chosen payer for categories without a preset", () => {
    expect(getCategoryDefaultPayer("Dining")).toBeUndefined();
  });
});
