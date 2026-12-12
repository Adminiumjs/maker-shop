// @vitest-environment jsdom
/**
 * The words people changed in Adminium, read over the app's own.
 *
 * A side's config names where the changed words are and which languages the
 * server offers. The page then offers those languages (a language the server
 * added included, which the host's language may now name), reads the changed
 * words of this side's parts once per language, lays them over the shipped
 * ones, falls back to English for a word nobody wrote, and never shows a key.
 * Plural forms are the language's own, as `Intl` names them. The legal kit's
 * lines stay the kit's in its languages, and in an added one read the kit's
 * words written on the server over its English. Nothing named, nothing changes
 * and nothing is asked.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { I18nProvider, lookUp, pluralForm, pluralOrder, useI18n } from "./index.tsx";
import { guarantee, kitMessages, modelForm } from "./kit.ts";
import { isLocaleTag, nativeName, offeredTags, resolveLocale } from "./locales.ts";
import { LOCKED, MESSAGES } from "./messages/index.ts";
import { changedWords, partsOfSide, servedLanguages, setServedWords } from "./served.ts";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const SWAHILI = { tag: "sw-KE", name: "Kiswahili", dir: "ltr", plurals: ["one", "other"] };
const SHIPPED = ["en-US", "de-DE", "fr-FR", "da-DK", "cs-CZ", "ar-EG", "zh-CN", "zh-TW"].map((tag) => ({ tag, name: tag, dir: tag === "ar-EG" ? "rtl" : "ltr", plurals: [] }));

/** A server answering `_words/<part>/<tag>.json` from a table, counting what it was asked. */
function server(table: Record<string, Record<string, string>>) {
  const asked: string[] = [];
  const fetchImpl = vi.fn(async (url: string | URL | Request) => {
    const at = String(url);
    asked.push(at);
    const m = /_words\/([a-z]+)\/([^/?]+)\.json/.exec(at);
    const words = m === null ? undefined : table[`${m[1]}/${decodeURIComponent(m[2]!)}`];
    return words === undefined ? new Response("<!doctype html>", { status: 404 }) : Response.json(words);
  }) as unknown as typeof fetch;
  return { fetchImpl, asked };
}

afterEach(() => {
  setServedWords(null);
  vi.unstubAllGlobals();
});

describe("the config", () => {
  it("names nothing on an older server: the app's own eight languages, no words asked", async () => {
    setServedWords({ appName: "Birch Row" });
    expect(servedLanguages()).toBeNull();
    expect(offeredTags()).toEqual(["en-US", "de-DE", "fr-FR", "cs-CZ", "da-DK", "zh-CN", "zh-TW", "ar-EG"]);
    const { fetchImpl, asked } = server({});
    expect(await changedWords("de-DE", { side: "customer", fetchImpl })).toEqual({ screens: {}, legal: {} });
    expect(asked).toEqual([]);
  });

  it("offers the server's languages in its order, with its name and direction, and drops a broken entry", () => {
    setServedWords({ languages: [SHIPPED[0], { tag: "sw_KE", name: "Kiswahili", dir: "ltr", plurals: ["one", "other"] }, { tag: 7 }, { tag: "de-DE", name: "Deutsch" }, { tag: "sw-KE" }] });
    expect(offeredTags()).toEqual(["en-US", "sw-KE", "de-DE"]);
    expect(nativeName("sw-KE")).toBe("Kiswahili");
    expect(isLocaleTag("sw-KE")).toBe(true);
    expect(isLocaleTag("fr-FR")).toBe(false);
    // The studio follows the dashboard's language through `resolveLocale`: a language the server added is kept.
    expect(resolveLocale(["sw_KE"])).toBe("sw-KE");
    expect(resolveLocale(["sw"])).toBe("sw-KE");
    expect(resolveLocale(["fr-FR"])).toBe("en-US");
  });

  it("serves a staff side its staff and shared parts, a customer side its customer and shared parts", () => {
    expect(partsOfSide("staff")).toEqual(["staff", "shared"]);
    expect(partsOfSide("customer")).toEqual(["customer", "shared"]);
    expect(partsOfSide(null)).toEqual([]);
  });

  it("asks each part of a language once, with the version, and takes a failed ask as no change", async () => {
    setServedWords({ translations: { v: 4, base: "/apps/maker/customer/_words" } });
    const { fetchImpl, asked } = server({ "customer/de-DE": { "shop.search": "Ein Werkstück suchen" }, "legal/de-DE": { "buttons.order": "ignored by the kit" } });
    const first = await changedWords("de-DE", { side: "customer", fetchImpl });
    const again = await changedWords("de-DE", { side: "customer", fetchImpl });
    expect(again).toBe(first);
    expect(first.screens).toEqual({ "shop.search": "Ein Werkstück suchen" });
    expect(asked.sort()).toEqual([
      "/apps/maker/customer/_words/customer/de-DE.json?v=4",
      "/apps/maker/customer/_words/legal/de-DE.json?v=4",
      "/apps/maker/customer/_words/shared/de-DE.json?v=4",
    ]);
  });
});

describe("a word", () => {
  it("is the changed word, else the shipped one, else English, and never the key", () => {
    expect(lookUp("shop.search", "de-DE", { "shop.search": "Ein Werkstück suchen" })).toEqual({ raw: "Ein Werkstück suchen", tag: "de-DE" });
    expect(lookUp("shop.search", "de-DE", {})).toEqual({ raw: MESSAGES["de-DE"]["shop.search"], tag: "de-DE" });
    expect(lookUp("shop.search", "sw-KE", {})).toEqual({ raw: "Look for a piece", tag: "en-US" });
    expect(lookUp("shop.search", "sw-KE", { "shop.search": "Tafuta kipande" })).toEqual({ raw: "Tafuta kipande", tag: "sw-KE" });
    expect(lookUp("no.such.key", "de-DE", {})).toBeNull();
  });

  it("locks none: the newsletter tick's sentence, which the consent log keeps, is the tick's own and not a word here", () => {
    expect([...LOCKED]).toEqual([]);
    // The line under the tick (how to say no later) is not kept with the yes, so a server may change it.
    expect(lookUp("shop.checkout.newsLine", "de-DE", { "shop.checkout.newsLine": "Anders" })).toEqual({ raw: "Anders", tag: "de-DE" });
  });

  it("takes the plural forms of the language it is written in, for any tag", () => {
    expect(pluralOrder("fr-FR")).toEqual(["one", "many", "other"]);
    expect(pluralOrder("cs-CZ")).toEqual(["one", "few", "many", "other"]);
    expect(pluralOrder("sw-KE")).toEqual(["one", "other"]);
    expect(pluralOrder("not a tag")).toEqual(["other"]);
    expect(pluralForm("{count} kazi|{count} kazi nyingi", 1, "sw-KE")).toBe("{count} kazi");
    expect(pluralForm("{count} kazi|{count} kazi nyingi", 3, "sw-KE")).toBe("{count} kazi nyingi");
    expect(pluralForm("{n} kus|{n} kusy|{n} kusu|{n} kusů", 1.5, "cs-CZ")).toBe("{n} kusu");
  });
});

describe("the legal kit's lines", () => {
  it("are never in the folder, whatever a server changed: in the kit's languages its own words", () => {
    expect(lookUp("legal.orderButton", "de-DE", { "legal.orderButton": "Kaufen" }, { "buttons.order": "Kaufen" })).toEqual({ raw: "Zahlungspflichtig bestellen", tag: "de-DE" });
    expect(MESSAGES["de-DE"]["legal.orderButton"]).toBe("Zahlungspflichtig bestellen");
    expect(kitMessages("de-DE", { "buttons.order": "Kaufen" })["legal.orderButton"]).toBe("Zahlungspflichtig bestellen");
  });

  it("in a language the server added, read the written words over the kit's English", () => {
    expect(kitMessages("sw-KE")).toEqual(kitMessages("en-US"));
    expect(lookUp("legal.orderButton", "sw-KE", {}, { "buttons.order": "Agiza na ulipe" })).toEqual({ raw: "Agiza na ulipe", tag: "sw-KE" });
    expect(lookUp("legal.madeToDesign", "sw-KE", {}, {})).toEqual({ raw: "Made to your design: no right of withdrawal", tag: "sw-KE" });
    expect(lookUp("legal.co.total", "de-DE", { "legal.co.total": "Summe" })?.raw).toBe(MESSAGES["de-DE"]["legal.co.total"]);
    expect(guarantee("sw-KE").title).toBe(guarantee("en-US").title);
    expect(modelForm("sw-KE").title).toBe(modelForm("en-US").title);
  });
});

describe("the page", () => {
  let root: Root;
  let host: HTMLElement;
  let seen: ReturnType<typeof useI18n>;

  function Probe() {
    seen = useI18n();
    return <p>{seen.t("shop.search")}</p>;
  }

  beforeEach(() => {
    host = document.createElement("div");
    document.body.append(host);
  });
  afterEach(() => {
    act(() => root.unmount());
    host.remove();
  });

  it("switches to a language the server added, its changed words over English, and the legal kit's written words", async () => {
    const { fetchImpl } = server({ "shared/sw-KE": {}, "customer/sw-KE": { "shop.search": "Tafuta kipande" }, "legal/sw-KE": { "buttons.order": "Agiza na ulipe" } });
    vi.stubGlobal("fetch", fetchImpl);
    setServedWords({ translations: { v: 1, base: "/_words/" }, languages: [SHIPPED[0], SWAHILI] }, "customer");
    root = createRoot(host);
    await act(async () => root.render(<I18nProvider><Probe /></I18nProvider>));
    // As the studio's `HostLocale` does with the dashboard's language.
    await act(async () => seen.setLocale(resolveLocale(["sw_KE"])));
    await act(async () => {
      await changedWords("sw-KE");
    });
    expect(seen.locale).toBe("sw-KE");
    expect(document.documentElement.getAttribute("lang")).toBe("sw-KE");
    expect(host.textContent).toBe("Tafuta kipande");
    expect(seen.t("legal.orderButton")).toBe("Agiza na ulipe");
    // A word nobody wrote in Swahili is the English, never its key.
    expect(seen.t("nav.order")).toBe("Your order");
    expect(seen.t("after.search.count", undefined, 1)).toBe("1 piece");
    expect(seen.t("after.search.count", undefined, 3)).toBe("3 pieces");
  });
});
