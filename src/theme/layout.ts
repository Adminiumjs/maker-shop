/**
 * The home page's sections as the owner orders them: which show, and in what
 * order. Pure, so the shop's home page and the studio's Look screen read the
 * same list. The reading is the skin kit's (`sectionOrder`); the sections are
 * the shop's.
 */
import { sectionOrder, sectionsShown as shownOf } from "@adminiumjs/skin-kit";

/** The home page's sections, in the order the shop draws them while the owner has ordered none. */
export const HOME_SECTIONS = ["hero", "categories", "featured", "benefits", "story"] as const;
export type HomeSection = (typeof HOME_SECTIONS)[number];

export const isHomeSection = (value: unknown): value is HomeSection => typeof value === "string" && (HOME_SECTIONS as readonly string[]).includes(value);

/** Every section once, in the owner's order, each shown or not: those the owner never placed after, shown, in the shop's order. */
export const sectionList = (order: readonly { section: string; shown: boolean }[] | undefined): { section: HomeSection; shown: boolean }[] => sectionOrder(HOME_SECTIONS, order);

/** The sections the home page draws, top to bottom. */
export const sectionsShown = (order: readonly { section: string; shown: boolean }[] | undefined): HomeSection[] => shownOf(HOME_SECTIONS, order);
