/**
 * THE THEME LAYER: an owner's colours, faces and corners over a look, as the
 * token values the shop puts on its root, EVERY COLOUR HELD TO AA.
 *
 * What an owner may set, each empty by default so the look decides: the
 * accent, a second accent, the page background and the surface, each a light
 * value and an optional dark one; a heading face and a text face from the
 * look's own list; the corners. Nothing typed reaches the page: a colour that
 * is no hex is no colour, a face off the look's list is no face, and every
 * value written is one worked out here.
 *
 * How each colour is held, in each theme, against the look's own tokens:
 *   - THE GROUNDS (the page background, the surface and the two surfaces the
 *     shop works out from it) must carry every text token of the look (its
 *     text, muted and subtle words and its four status tones) at 4.5:1 and a
 *     control's edge at 3:1. One that does not is moved, a step at a time,
 *     toward the look's own ground, which does.
 *   - THE ACCENT is words on those grounds and on its own soft fill, and a
 *     fill under its text colour. Its text colour is worked out (the look's
 *     accent text or its words colour, whichever reads better), and the
 *     accent is darkened (light) or lightened (dark) until each reads at 4.5.
 *     The dark accent, left empty, is the light one, lightened.
 *   - THE SECOND ACCENT is a fill with words on it: the look's text colour
 *     that reads best on it is chosen, and the fill is moved away from it
 *     until it reads at 4.5.
 * A dark value left empty is the look's own (the look decides), except the
 * accent's, which follows the light one as it always has.
 */
import { AA, contrast, EDGE, mix, mixHex, parseHex, rgb, hexOf } from "./color.ts";
import { allowedFace, FACES, isShape, LOOK_THEMES, SHAPE_RADII, TEXT_TOKENS, EDGE_TOKENS, type FaceId, type LookId, type Theme, type ThemeTokens } from "./looks.ts";

/** What the owner set, as the settings row holds it: each null where the look decides. */
export interface OwnerTheme {
  accent?: string | null;
  accentDark?: string | null;
  accent2?: string | null;
  accent2Dark?: string | null;
  bg?: string | null;
  bgDark?: string | null;
  surface?: string | null;
  surfaceDark?: string | null;
  headingFace?: string | null;
  textFace?: string | null;
  shape?: string | null;
}

export const COLOURS = ["accent", "accent2", "bg", "surface"] as const;
export type Colour = (typeof COLOURS)[number];

/** A colour as the owner typed it (parsed) and as it is shown, in one theme; both null where the look decides. */
export interface Held {
  typed: string | null;
  shown: string | null;
}

export interface ResolvedTheme {
  /** Each theme's token values, the look's with the owner's held over them. */
  tokens: Record<Theme, ThemeTokens & { "--accent": string }>;
  /** What the shop writes per theme: only the tokens the owner changed. */
  vars: Record<Theme, Record<string, string>>;
  /** What the shop writes whatever the theme: the faces and the corners. */
  common: Record<string, string>;
  /** Each colour as typed and as shown, per theme: the Look screen's "Shown as". */
  held: Record<Colour, Record<Theme, Held>>;
  /**
   * The accent in each theme, where the owner set one or their grounds moved the look's own: written as the pair
   * every look reads (`--accent-light` / `--accent-dark`). Null where the look's own stands.
   */
  accentPair: { light: string; dark: string } | null;
  /** The faces in force, or null where the look's own are. */
  faces: { heading: FaceId | null; text: FaceId | null };
}

/** Whether a ground carries every text token at AA and every edge at 3:1. */
function groundReads(ground: string, tokens: ThemeTokens): boolean {
  return TEXT_TOKENS.every((t) => contrast(tokens[t], ground) >= AA) && EDGE_TOKENS.every((t) => contrast(tokens[t], ground) >= EDGE);
}

/** A ground moved toward the look's own until it reads; the look's own where nothing short of it does. */
export function holdGround(typed: string, own: string, tokens: ThemeTokens): string {
  if (groundReads(typed, tokens)) return typed;
  for (let share = 0.96; share > 0; share -= 0.04) {
    const c = mixHex(typed, own, share);
    if (groundReads(c, tokens)) return c;
  }
  return own;
}

/** The text colour that reads best on a fill, of those given. */
export function bestText(fill: string, candidates: readonly string[]): string {
  return candidates.reduce((best, c) => (contrast(c, fill) > contrast(best, fill) ? c : best), candidates[0]!);
}

/** What an accent is read against: its text colour (the better of the look's two), each ground, its soft fill on the deepest. */
function accentWorst(accent: string, theme: Theme, fgs: readonly string[], grounds: readonly string[]): number {
  const soft = theme === "light" ? 0.1 : 0.2;
  const deepest = grounds[grounds.length - 1]!;
  const fg = bestText(accent, fgs);
  return Math.min(contrast(accent, fg), ...grounds.map((g) => contrast(accent, g)), contrast(accent, mixHex(accent, deepest, soft)));
}

/** The accent darkened (light) or lightened (dark) in small steps until it reads at AA. */
export function holdAccent(typed: string, theme: Theme, fgs: readonly string[], grounds: readonly string[]): string {
  const to = theme === "light" ? ([0, 0, 0] as const) : ([255, 255, 255] as const);
  let c = rgb(typed);
  for (let step = 0; step < 60 && accentWorst(hexOf(c), theme, fgs, grounds) < AA; step++) c = mix(c, to, 0.94);
  return hexOf(c);
}

/** A fill moved away from the words on it until they read: the words chosen again at each step. */
export function holdFill(typed: string, candidates: readonly string[]): { fill: string; text: string } {
  let fill = typed;
  for (let step = 0; step < 60; step++) {
    const text = bestText(fill, candidates);
    if (contrast(fill, text) >= AA) return { fill, text };
    // Away from the words: toward black under light words, toward white under dark ones.
    const light = contrast(text, "#000000") > contrast(text, "#ffffff");
    fill = mixHex(fill, light ? "#000000" : "#ffffff", 0.92);
  }
  return { fill, text: bestText(fill, candidates) };
}

/** The look's grounds a skin package replaces, where it sets them. */
export type GroundsOverride = Partial<Record<"--accent-fg" | "--bg" | "--surface" | "--surface-2" | "--surface-3", string>>;

/** The look's tokens in a theme, with a worn skin package's grounds over them where it sets a hex value. */
function baseOf(look: LookId, theme: Theme, skin?: GroundsOverride): ThemeTokens {
  const own = { ...LOOK_THEMES[look].tokens[theme] };
  for (const [k, v] of Object.entries(skin ?? {})) if (typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v)) own[k as keyof GroundsOverride] = v.toLowerCase();
  return own;
}

const typedOf = (owner: OwnerTheme, colour: Colour, theme: Theme): string | null => {
  const light = { accent: owner.accent, accent2: owner.accent2, bg: owner.bg, surface: owner.surface }[colour];
  const dark = { accent: owner.accentDark, accent2: owner.accent2Dark, bg: owner.bgDark, surface: owner.surfaceDark }[colour];
  return parseHex(theme === "light" ? light : dark);
};

/** The owner's theme over a look, every colour held. Pure: the shop and the studio's Look screen both call it. */
export function resolveTheme(look: LookId, owner: OwnerTheme, skin?: Partial<Record<Theme, GroundsOverride>>): ResolvedTheme {
  const held = Object.fromEntries(COLOURS.map((c) => [c, { light: { typed: null, shown: null }, dark: { typed: null, shown: null } }])) as Record<Colour, Record<Theme, Held>>;
  const tokens = {} as ResolvedTheme["tokens"];
  const vars: ResolvedTheme["vars"] = { light: {}, dark: {} };
  const accentLight = parseHex(owner.accent);
  const pair: Partial<Record<Theme, string>> = {};

  for (const theme of ["light", "dark"] as const) {
    const base = baseOf(look, theme, skin?.[theme]);
    const t: ThemeTokens = { ...base };
    const set = (token: keyof ThemeTokens, value: string) => {
      t[token] = value;
      if (value !== base[token]) vars[theme][token] = value;
    };

    // The page background, then the surface and the two worked out from it.
    const bg = typedOf(owner, "bg", theme);
    if (bg !== null) {
      const shown = holdGround(bg, base["--bg"], base);
      held.bg[theme] = { typed: bg, shown };
      set("--bg", shown);
    }
    const surface = typedOf(owner, "surface", theme);
    if (surface !== null) {
      const shown = holdGround(surface, base["--surface"], base);
      held.surface[theme] = { typed: surface, shown };
      set("--surface", shown);
      set("--surface-2", holdGround(mixHex(shown, t["--bg"], 0.5), base["--surface-2"], base));
      set("--surface-3", holdGround(mixHex(shown, base["--fg"], 0.93), base["--surface-3"], base));
    }
    const grounds = [t["--surface"], t["--bg"], t["--surface-2"], t["--surface-3"]];

    // The accent: the dark one follows the light one where it is left empty.
    const own = LOOK_THEMES[look].accent[theme];
    const accentTyped = theme === "light" ? accentLight : (parseHex(owner.accentDark) ?? accentLight);
    const fgs = [base["--accent-fg"], base["--fg"]];
    let accent = own;
    if (accentTyped !== null) {
      accent = holdAccent(accentTyped, theme, fgs, grounds);
      held.accent[theme] = { typed: accentTyped, shown: accent };
      set("--accent-fg", bestText(accent, fgs));
    } else if (bg !== null || surface !== null) {
      // The look's own accent, held to the owner's grounds too.
      accent = holdAccent(own, theme, fgs, grounds);
    }
    if (accent !== own || accentTyped !== null) pair[theme] = accent;

    // The second accent: a fill, its words the look's that read best on it.
    const accent2 = typedOf(owner, "accent2", theme);
    if (accent2 !== null) {
      const { fill, text } = holdFill(accent2, [base["--accent-2-fg"], base["--fg"], base["--accent-fg"]]);
      held.accent2[theme] = { typed: accent2, shown: fill };
      set("--accent-2", fill);
      set("--accent-2-fg", text);
    }

    tokens[theme] = { ...t, "--accent": accent };
  }

  // The faces: the look's own list only, never a script face as text. The display face follows the headings.
  const common: Record<string, string> = {};
  const heading = allowedFace(look, "heading", owner.headingFace);
  const text = allowedFace(look, "text", owner.textFace);
  if (heading !== null) {
    common["--font-display"] = FACES[heading].stack;
    common["--font-heading"] = FACES[heading].stack;
  }
  if (text !== null) common["--font-text"] = FACES[text].stack;
  if (isShape(owner.shape)) Object.assign(common, SHAPE_RADII[owner.shape]);

  const accentPair = pair.light === undefined && pair.dark === undefined ? null : { light: pair.light ?? LOOK_THEMES[look].accent.light, dark: pair.dark ?? LOOK_THEMES[look].accent.dark };
  return { tokens, vars, common, held, faces: { heading, text }, accentPair };
}
