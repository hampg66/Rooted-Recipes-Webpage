// unit tests for the sample data in src/data.js
import {describe, expect, it} from "vitest";
import {categories, recipes} from "../src/data.js";

describe("categories", () => {
  it("has a name and an image for every category", () => {
    for (const c of categories) {
      expect(c.name).toBeTruthy();
      expect(c.image).toMatch(/^src\/images\/.+\.jpg$/);
    }
  });

  it("has unique names", () => {
    const names = categories.map((c) => c.name);
    expect(new Set(names).size).toBe(names.length);
  });
});

describe("recipes", () => {
  it("has unique numeric ids", () => {
    const ids = recipes.map((r) => r.id);
    expect(ids.every(Number.isInteger)).toBe(true);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("has unique titles", () => {
    const titles = recipes.map((r) => r.title);
    expect(new Set(titles).size).toBe(titles.length);
  });

  it("only uses categories that exist", () => {
    const names = new Set(categories.map((c) => c.name));
    for (const r of recipes) {
      expect(names.has(r.category), `${r.title} -> ${r.category}`).toBe(true);
    }
  });

  it("has an image, ingredients and instructions for every recipe", () => {
    for (const r of recipes) {
      expect(r.image, r.title).toMatch(/^src\/images\/.+\.jpg$/);
      expect(r.ingredients.length, r.title).toBeGreaterThan(0);
      expect(r.instructions.length, r.title).toBeGreaterThan(0);
    }
  });

  it("stores every ingredient as an [amount, item] pair of strings", () => {
    for (const r of recipes) {
      for (const ingredient of r.ingredients) {
        expect(ingredient, r.title).toHaveLength(2);
        expect(typeof ingredient[0], r.title).toBe("string");
        expect(typeof ingredient[1], r.title).toBe("string");
      }
    }
  });

  it("has no empty instruction steps", () => {
    for (const r of recipes) {
      for (const step of r.instructions) {
        expect(step.trim().length, r.title).toBeGreaterThan(0);
      }
    }
  });
});
