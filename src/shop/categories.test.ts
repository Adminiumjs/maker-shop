/**
 * THE SHOP'S OWN CATEGORIES, AS ITS FILTER READS THEM: the studio's order,
 * only the ones with a piece in the shop, and a piece filed under none
 * shown under "Everything" alone.
 */
import { describe, expect, it } from "vitest";

import { categoryOf, inCategory, shopCategories } from "./categories.ts";
import { catalogueFrom } from "./door.ts";
import type { Catalogue } from "./port.ts";
import { sampleCatalogue } from "./testing.ts";

const settings = [{ id: 1, studio_name: "Birch Row" }];

describe("the shop's categories", () => {
  it("are offered in the studio's order, each with a piece in the shop; one with none is left out", () => {
    const catalogue = sampleCatalogue();
    expect(shopCategories(catalogue).map((c) => c.slug)).toEqual(["coasters", "signs"]);
    // Moved first by the studio: first in the filter.
    const moved: Catalogue = { ...catalogue, categories: [catalogue.categories[2]!, catalogue.categories[1]!, catalogue.categories[0]!] };
    expect(shopCategories(moved).map((c) => c.slug)).toEqual(["signs", "coasters"]);
  });

  it("find a piece by its category's slug, and every piece under all", () => {
    const catalogue = sampleCatalogue();
    expect(catalogue.products.filter((p) => inCategory(catalogue, p, "coasters")).map((p) => p.code)).toEqual(["coast-wal", "coast-ply"]);
    expect(catalogue.products.filter((p) => inCategory(catalogue, p, "signs")).map((p) => p.code)).toEqual(["sign-house"]);
    expect(catalogue.products.filter((p) => inCategory(catalogue, p, "mugs"))).toEqual([]);
    expect(catalogue.products.filter((p) => inCategory(catalogue, p, "all")).length).toBe(3);
  });

  it("leave a piece filed under none, or under a category gone since, in Everything only", () => {
    const catalogue = sampleCatalogue();
    const loose = { ...catalogue.products[0]!, categoryId: null };
    const orphan = { ...catalogue.products[0]!, categoryId: 99 };
    expect([categoryOf(catalogue, loose), categoryOf(catalogue, orphan)]).toEqual([null, null]);
    expect([inCategory(catalogue, loose, "coasters"), inCategory(catalogue, loose, "all")]).toEqual([false, true]);
    expect(shopCategories({ categories: catalogue.categories, products: [loose, orphan] })).toEqual([]);
  });

  it("are read from the rows as Adminium answers them: by position, each id compared as text, with its picture's address", () => {
    const catalogue = catalogueFrom(
      {
        products: [{ id: 7, code: "tee", name: "Screen-printed tee", category_id: "12", price: "22.00", position: 1 }],
        categories: [
          { id: 12, name: "Clothing", slug: "clothing", position: 2, picture: "p12" },
          { id: 11, name: "Bags", slug: "bags", position: 1, picture: null },
        ],
        options: [],
        materials: [],
        services: [],
        settings,
      },
      () => null,
      () => null,
      (row) => (row["picture"] === null ? null : `https://shop.test/p/${String(row["picture"])}`),
    );
    expect(catalogue.categories).toEqual([
      { id: 11, name: "Bags", slug: "bags", picture: null },
      { id: 12, name: "Clothing", slug: "clothing", picture: "https://shop.test/p/p12" },
    ]);
    expect(shopCategories(catalogue).map((c) => c.name)).toEqual(["Clothing"]);
    expect(categoryOf(catalogue, catalogue.products[0]!)?.slug).toBe("clothing");
  });

  it("are none where the rows carry none", () => {
    expect(catalogueFrom({ products: [], options: [], materials: [], services: [], settings }, () => null).categories).toEqual([]);
  });
});
