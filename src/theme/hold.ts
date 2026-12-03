/**
 * THE THEME LAYER: an owner's colours, faces and corners over a look, as the
 * token values the shop puts on its root, EVERY COLOUR HELD TO AA.
 *
 * The holding itself is the skin kit's (`holdOwnerTheme`), the same for every
 * app: each ground carries every text token of the look at 4.5:1 and a
 * control's edge at 3:1, the accent reads as words on every ground, on its
 * soft fill and under its text colour, and the second accent carries its
 * words. What is Maker's is the data it reads: each look's colours, its faces
 * and the faces the shop serves (`looks.ts`).
 *
 * What an owner may set, each empty by default so the look decides: the
 * accent, a second accent, the page background and the surface, each a light
 * value and an optional dark one; a heading face and a text face from the
 * look's own list; the corners. Nothing typed reaches the page: a colour that
 * is no hex is no colour, a face off the look's list is no face, and every
 * value written is one worked out by the kit.
 */
import { holdOwnerTheme, OWNER_COLOURS, type GroundsOverride, type HeldColour, type HeldTheme, type OwnerColour, type OwnerTheme } from "@adminiumjs/skin-kit";

import { FACES, LOOK_THEMES, type FaceId, type LookId, type Theme, type ThemeTokens } from "./looks.ts";

export type { GroundsOverride, OwnerTheme };

export const COLOURS = OWNER_COLOURS;
export type Colour = OwnerColour;

/** A colour as the owner typed it (parsed) and as it is shown, in one theme; both null where the look decides. */
export type Held = HeldColour;

export interface ResolvedTheme extends Omit<HeldTheme, "tokens" | "faces"> {
  /** Each theme's token values, the look's with the owner's held over them. */
  tokens: Record<Theme, ThemeTokens & { "--accent": string }>;
  /** The faces in force, or null where the look's own are. */
  faces: { heading: FaceId | null; text: FaceId | null };
}

/** The owner's theme over a look, every colour held. Pure: the shop and the studio's Look screen both call it. */
export function resolveTheme(look: LookId, owner: OwnerTheme, skin?: Partial<Record<Theme, GroundsOverride>>): ResolvedTheme {
  return holdOwnerTheme(LOOK_THEMES[look], owner, { faces: FACES, ...(skin === undefined ? {} : { skin }) }) as ResolvedTheme;
}
