/**
 * The six crafts a product was filed under while the category was a closed
 * list (Maker Shop 0.2.x): the name each kept in the shop's address, and its
 * English name. They are the shop's first categories: a new install starts
 * with them (the manifest's `seeds`), and the update from 0.2.x writes them
 * and files each product under its own (`tables.ts`).
 *
 * In the order Birch Row's shop showed them, so its filter reads as it did.
 * Plain data with no imports, so the demo build can read it without taking
 * the manifest's words with it.
 */
export const STARTER_CATEGORIES: readonly { slug: string; name: string }[] = [
  { slug: "coasters", name: "Coasters" },
  { slug: "signs", name: "Signs" },
  { slug: "keyrings", name: "Keyrings" },
  { slug: "desk", name: "Desk pieces" },
  { slug: "pots", name: "Pots" },
  { slug: "mugs", name: "Mugs" },
];

/** The label a starter category's row carries, by which the sample files its products under it. */
export const categoryLabel = (slug: string): string => `category-${slug}`;
