/**
 * Every language says every string, and says it with the same pieces:
 * the same placeholders as English, one plural form per plural category of the
 * language (as `Intl` names them, in CLDR's order: what Adminium checks a `|`
 * word against), and no string left in English unless it is the same word
 * there too (a cognate, the brand or a sample address, named below — a new one
 * fails until named).
 *
 * It reads the screens' words the app keeps in `translations/` (`shared`,
 * `customer`, `staff`) directly rather than the merged bundle, so the legal
 * kit's lines do not decide what it checks.
 */
import { describe, expect, it } from "vitest";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

// @ts-expect-error — a build script, plain JavaScript with no types of its own.
import { readFolder } from "../../scripts/words/folder.mjs";
import { pluralOrder } from "./index.tsx";
import { LOCALE_TAGS, type ShippedTag } from "./locales.ts";

const ROOT = resolve(fileURLToPath(new URL("../..", import.meta.url)));
const FOLDER = readFolder(ROOT) as { words: Record<string, Record<string, Record<string, string>>> };
const BUNDLES = Object.fromEntries(
  LOCALE_TAGS.map((t) => [t, Object.assign({}, ...["shared", "customer", "staff"].map((part) => FOLDER.words[part]?.[t] ?? {}))]),
) as Record<ShippedTag, Record<string, string>>;

/** How many `|` forms a language's plural strings carry: one per plural category `Intl` names for it. */
const FORMS: Record<ShippedTag, number> = { "en-US": 2, "de-DE": 2, "fr-FR": 3, "da-DK": 2, "cs-CZ": 4, "zh-CN": 1, "zh-TW": 1, "ar-EG": 6 };

it("names as many plural forms per language as Intl does", () => {
  for (const tag of LOCALE_TAGS) expect(pluralOrder(tag).length, tag).toBe(FORMS[tag]);
});

/**
 * Strings that are the same word in English and in the language: a unit, the skin, "Online" before a service's
 * name, a version, a material.
 */
const SAME_AS_ENGLISH: Partial<Record<ShippedTag, string[]>> = {
  "de-DE": ["common.mm", "brand.name", "dock.short", "shop.brand", "shop.home.filter.material", "shop.product.angle.detail", "shop.product.material", "studio.proof.version", "studio.cut.sheet", "bench.materials.col.material", "bench.post.weight", "bench.unit.grams", "legal.wd.k.name", "look.ann.link", "look.skin.title", "studio.lt.text", "studio.lt.version", "studio.pay.online", "studio.pay.refundSub", "studio.pay.service", "studio.ship.field.name"],
  "fr-FR": ["common.mm", "brand.name", "shop.brand", "shop.sum.total", "shop.checkout.email", "studio.menu", "studio.proof.version", "studio.cut.sheet", "after.total", "after.ask.email", "bench.cut.setting.machine", "bench.post.weight", "bench.unit.grams", "look.colour.accent", "look.colour.accent2", "look.colour.surface", "look.pages.page", "shop.rv.page.pageN", "studio.lt.version", "studio.lt.versions", "studio.pay.total", "studio.ship.field.email"],
  "da-DK": ["common.mm", "brand.name", "dock.short", "shop.brand", "shop.checkout.email", "studio.menu", "studio.proof.version", "studio.cut.sheet", "after.proof.send", "after.ask.email", "bench.post.weight", "bench.unit.grams", "look.ann.link", "look.colour.accent", "look.skin.title", "studio.lt.version", "studio.pay.online", "studio.pay.refundSub", "studio.pay.service", "studio.ship.field.email"],
  "cs-CZ": ["common.mm", "brand.name", "shop.brand", "shop.product.angle.detail", "shop.checkout.email", "studio.cut.sheet", "after.ask.email", "bench.post.weight", "bench.unit.grams", "look.skin.title", "studio.lt.text", "studio.pay.online", "studio.pay.refundSub", "studio.pay.service", "studio.ship.field.email"],
  "ar-EG": ["brand.name", "shop.brand", "shop.checkout.emailPlaceholder"],
  "zh-CN": ["brand.name", "shop.brand", "shop.checkout.emailPlaceholder"],
  "zh-TW": ["brand.name", "shop.brand", "shop.checkout.emailPlaceholder"],
};

const EN = BUNDLES["en-US"];
const params = (text: string) => new Set([...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]!));

describe("en-US", () => {
  it("writes its plural strings in two forms", () => {
    expect(Object.keys(EN).filter((key) => EN[key]!.includes("|") && EN[key]!.split("|").length !== FORMS["en-US"])).toEqual([]);
  });
});

describe.each(LOCALE_TAGS.filter((t) => t !== "en-US"))("%s", (tag) => {
  const bundle = BUNDLES[tag];

  it("carries every English key", () => {
    expect(Object.keys(EN).filter((k) => bundle[k] === undefined || bundle[k] === "")).toEqual([]);
  });

  it("uses English's placeholders and no others", () => {
    const wrong: string[] = [];
    for (const [key, en] of Object.entries(EN)) {
      const text = bundle[key] ?? "";
      const want = params(en);
      const got = params(text);
      // A plural form may say its number in words ("قطعة واحدة"), so {count} may be missing.
      for (const p of want) if (p !== "count" && !got.has(p)) wrong.push(`${key}: no {${p}}`);
      for (const p of got) if (!want.has(p)) wrong.push(`${key}: {${p}} is not English's`);
    }
    expect(wrong).toEqual([]);
  });

  it("writes one plural form per plural category of the language", () => {
    const wrong = Object.keys(EN)
      .filter((key) => EN[key]!.includes("|"))
      .filter((key) => (bundle[key] ?? "").split("|").length !== FORMS[tag]);
    expect(wrong).toEqual([]);
  });

  it("leaves nothing in English but the named same words", () => {
    const same = Object.keys(EN).filter((k) => bundle[k] === EN[k] && /\p{L}/u.test(EN[k]!.replace(/\{\w+\}/g, "")));
    expect(same.sort()).toEqual([...(SAME_AS_ENGLISH[tag] ?? [])].sort());
  });
});

/** Labels that sit side by side and must never read the same. */
const SIDE_BY_SIDE = [
  ["shop.nav.shop", "shop.nav.order", "shop.nav.about", "shop.nav.basket"],
  ["shop.footer.postage", "shop.footer.care", "shop.footer.again", "shop.footer.ask", "shop.footer.wrong"],
] as const;

describe.each(LOCALE_TAGS)("%s: side-by-side labels", (tag) => {
  it("are all different", () => {
    for (const group of SIDE_BY_SIDE) {
      const words = group.map((key) => BUNDLES[tag][key]);
      expect(words.every((w) => typeof w === "string"), group.join(", ")).toBe(true);
      expect(new Set(words).size, group.join(", ")).toBe(group.length);
    }
  });
});
