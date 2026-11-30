/**
 * The shop's own categories, as its filter and its pages read them.
 *
 * The studio makes as many categories as it wants, names them and puts them
 * in order (Maker Shop › Categories). The filter lists them in that order,
 * and only those with a piece in the shop: a category nothing is filed under
 * yet is not offered, so a shopper never picks one to find nothing. A piece
 * filed under no category is in the shop under "Everything" only.
 */
import type { Catalogue, Category, Product } from "./port.ts";

const same = (a: unknown, b: unknown): boolean => a !== null && a !== undefined && String(a) === String(b);

/** The category a piece is filed under, or null. */
export function categoryOf(catalogue: Pick<Catalogue, "categories">, product: Pick<Product, "categoryId">): Category | null {
  return catalogue.categories.find((category) => same(product.categoryId, category.id)) ?? null;
}

/** The categories the filter offers: the studio's order, each with at least one of these pieces. */
export function shopCategories(catalogue: Pick<Catalogue, "categories" | "products">): Category[] {
  return catalogue.categories.filter((category) => catalogue.products.some((product) => same(product.categoryId, category.id)));
}

/** Whether a piece is in the category the filter stands on (`all`, or a category's slug). */
export function inCategory(catalogue: Pick<Catalogue, "categories">, product: Pick<Product, "categoryId">, slug: string): boolean {
  return slug === "all" || categoryOf(catalogue, product)?.slug === slug;
}
