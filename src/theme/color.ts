/**
 * Colours as the theme layer reads them: a typed hex value, its luminance,
 * the WCAG contrast of two, and a mix of two as `color-mix(in srgb, …)` mixes.
 * Pure, so the shop and the studio's Look screen hold a colour the same way.
 */

export type Rgb = readonly [number, number, number];

/** `#rgb`, `#rrggbb` or the same without `#`, as `#rrggbb` in lower case; anything else null. */
export function parseHex(value: string | null | undefined): string | null {
  if (typeof value !== "string") return null;
  const raw = value.trim().replace(/^#/, "").toLowerCase();
  if (/^[0-9a-f]{3}$/.test(raw)) return `#${[...raw].map((c) => c + c).join("")}`;
  return /^[0-9a-f]{6}$/.test(raw) ? `#${raw}` : null;
}

/** Six hex digits with their `#`, as an owner must type one on the Look screen; anything else null. */
export function strictHex(value: string | null | undefined): string | null {
  if (typeof value !== "string") return null;
  const raw = value.trim().toLowerCase();
  return /^#[0-9a-f]{6}$/.test(raw) ? raw : null;
}

export const rgb = (hex: string): Rgb => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as unknown as Rgb;
export const hexOf = (c: Rgb): string => `#${c.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, "0")).join("")}`;
/** `a` over `b` at `share` of `a`, as `color-mix(in srgb, …)` mixes. */
export const mix = (a: Rgb, b: Rgb, share: number): Rgb => [0, 1, 2].map((i) => a[i]! * share + b[i]! * (1 - share)) as unknown as Rgb;
/** The same on hex values. */
export const mixHex = (a: string, b: string, share: number): string => hexOf(mix(rgb(a), rgb(b), share));

export function luminance(c: Rgb): number {
  const [r, g, b] = c.map((v) => {
    const s = v / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** The WCAG contrast of two opaque colours. */
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(rgb(a)), luminance(rgb(b))].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

/** AA for text of any size. */
export const AA = 4.5;
/** AA for a control's own edge against what it sits on. */
export const EDGE = 3;
