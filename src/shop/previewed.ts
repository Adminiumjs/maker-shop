/**
 * A Look preview's values over the live shop, worked out the way a saved row
 * is read (`door.ts`), so a preview can draw nothing a saved look could not.
 */
import { listOf, type PreviewValues } from "../theme/preview.ts";
import { catalogueFrom } from "./door.ts";
import type { Catalogue, Studio } from "./port.ts";

/** The studio's fields a preview replaces, read from its values exactly as a saved row is read. */
export function previewedStudio(values: PreviewValues): Pick<Studio, "look" | "accent" | "accentDark" | "theme" | "footer" | "navPages" | "home"> {
  const studio = catalogueFrom(
    { products: [], options: [], materials: [], services: [], settings: [{ id: 0, ...values.settings }], lookSections: listOf(values, "lookSections"), footerLinks: listOf(values, "footerLinks"), navPages: listOf(values, "navPages") },
    () => null,
    () => null,
  ).studio;
  return { look: studio.look ?? null, accent: studio.accent ?? null, accentDark: studio.accentDark ?? null, theme: studio.theme ?? null, footer: studio.footer ?? { contact: [], links: [] }, navPages: studio.navPages ?? [], ...(studio.home === undefined ? {} : { home: studio.home }) };
}

/** The catalogue with a preview's look over its studio; its pictures stay as saved. */
export function withPreview(catalogue: Catalogue, preview: Partial<Studio> | null): Catalogue {
  if (preview === null) return catalogue;
  const live = catalogue.studio;
  const home = preview.home === undefined ? live.home : { ...preview.home, heroPicture: live.home?.heroPicture ?? null, heroAlt: live.home?.heroAlt ?? null, storyPicture: live.home?.storyPicture ?? null, storyAlt: live.home?.storyAlt ?? null };
  return { ...catalogue, studio: { ...live, ...preview, ...(home === undefined ? {} : { home }) } };
}

