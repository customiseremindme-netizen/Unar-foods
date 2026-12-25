import { describe, expect, it } from "vitest";
import { matchesSearch } from "@/lib/search";
import { keepUnits } from "@/lib/utils";

describe("searching by pack size", () => {
  const dry = ["Banana Chewy — With Dry Fruits & Seeds", "100 g", "200 g", null, "Banana, Cashew, Sunflower Seed"];
  const raw = ["Banana Chewy — Fresh Raw Banana", "100 g", undefined, "Fresh raw banana"];

  it.each(["200 g", "200g", "200G", "200gm", "200 gms", "200 gram", "200 Grams", "200", "banana 200g", "200 gram seeds"])("finds the 200 g pack for “%s”", (query) => {
    expect(matchesSearch(query, dry)).toBe(true);
    expect(matchesSearch(query, raw)).toBe(false);
  });

  it("finds a size however it was typed in the admin", () => {
    for (const title of ["200g", "200 gm", "200 grams"]) expect(matchesSearch("200 g", [title])).toBe(true);
  });

  it("still needs every word, and shows everything for an empty search", () => {
    expect(matchesSearch("cashew", dry)).toBe(true);
    expect(matchesSearch("cashew mango", dry)).toBe(false);
    expect(matchesSearch("500g", dry)).toBe(false);
    expect(matchesSearch("  ", raw)).toBe(true);
  });
});

describe("numbers and units", () => {
  it("stay on one line", () => {
    expect(keepUnits("In 100 g and 200 g packs, 344.05 kcal.")).toBe("In 100\u00a0g and 200\u00a0g packs, 344.05\u00a0kcal.");
    expect(keepUnits("4 servings in 2 good packs")).toBe("4 servings in 2 good packs");
  });
});
