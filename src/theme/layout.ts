/**
 * The home page's sections as the owner orders them: which show, and in what
 * order. Pure, so the shop's home page and the studio's Look screen read the
 * same list.
 */

/** The home page's sections, in the order the shop draws them while the owner has ordered none. */
export const HOME_SECTIONS = ["hero", "categories", "featured", "benefits", "story"] as const;
export type HomeSection = (typeof HOME_SECTIONS)[number];

export const isHomeSection = (value: unknown): value is HomeSection => typeof value === "string" && (HOME_SECTIONS as readonly string[]).includes(value);

/** Every section once, in the owner's order, each shown or not: those the owner never placed after, shown, in the shop's order. */
export function sectionList(order: readonly { section: string; shown: boolean }[] | undefined): { section: HomeSection; shown: boolean }[] {
  const out: { section: HomeSection; shown: boolean }[] = [];
  for (const row of order ?? []) if (isHomeSection(row.section) && !out.some((o) => o.section === row.section)) out.push({ section: row.section, shown: row.shown });
  for (const section of HOME_SECTIONS) if (!out.some((o) => o.section === section)) out.push({ section, shown: true });
  return out;
}

/** The sections the home page draws, top to bottom. */
export function sectionsShown(order: readonly { section: string; shown: boolean }[] | undefined): HomeSection[] {
  return sectionList(order)
    .filter((row) => row.shown)
    .map((row) => row.section);
}
