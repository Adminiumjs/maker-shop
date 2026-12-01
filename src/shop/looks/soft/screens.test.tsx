// @vitest-environment jsdom
/**
 * THE SHOP WEARING SOFT: ITS SCREENS DRAWN, UNDER AXE, AND ITS PHONE MENU.
 *
 * The shop's own screen and a11y suites (`src/shop/a11y.test.tsx`) run in
 * Workshop. This one mounts the same shop with the studio's look set to
 * Soft and walks the states whose slots Soft draws itself: the home page
 * with every section, the catalogue, a piece, the basket, the checkout, a
 * legal text in five parts, an owner's page, and the phone menu open. Each in
 * English and Arabic (`dir="rtl"`), light and dark, swept by axe with the
 * same rules as the shop's suite (colour contrast and target size need a
 * layout: the real browser's visual run measures those).
 *
 * Then the menu's behaviour, which only Soft has: it says whether it is
 * open, takes the focus, keeps it inside, and gives it back on Escape.
 */
import axe from "axe-core";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { I18nProvider } from "../../../i18n/index.tsx";
import { resetAfter } from "../../after.ts";
import ShopApp from "../../ShopApp.tsx";
import { resetShop, useShop } from "../../store.ts";
import { fakePort, sampleCatalogue, sampleHome, samplePage, type FakePort } from "../../testing.ts";

vi.mock("../../../../vendor/customiser/index.js", () => ({
  CustomiserEditor: () => null,
  YourDesigns: () => <h1>Your designs</h1>,
  designRefusal: () => null,
  heldDesign: () => null,
  hasSavedDesigns: (held: readonly unknown[]) => held.length > 0,
  openSavedLink: async () => "unknown",
  readDesigns: async () => [],
}));
vi.mock("../../../../vendor/customiser/editor.css", () => ({}));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const AXE: axe.RunOptions = {
  runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"] },
  rules: {
    "color-contrast": { enabled: false }, // jsdom computes no colours over a layout
    "target-size": { enabled: false }, // jsdom lays nothing out
  },
};

const LONG_TERMS = ["# Who we are", "Birch Row, Settle.", "# Making", "Every piece is made to order.", "# Delivery", "- Within two studio days\n- Tracked", "# Returns", "See [the form](https://example.com/form).", "# Disputes", "We answer every message."].join("\n\n");

let port: FakePort;
let root: Root | null = null;
let host: HTMLDivElement | null = null;

async function settle(times = 4): Promise<void> {
  for (let i = 0; i < times; i += 1) {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(200);
    });
  }
}

async function mount(path: string): Promise<void> {
  window.history.replaceState(null, "", path);
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(async () => {
    root!.render(
      <I18nProvider>
        <ShopApp />
      </I18nProvider>,
    );
  });
  await settle();
}

const $ = (selector: string) => document.querySelector<HTMLElement>(selector);
const $$ = (selector: string) => [...document.querySelectorAll<HTMLElement>(selector)];

async function click(selector: string, at = 0): Promise<void> {
  const el = $$(selector)[at];
  if (el === undefined) throw new Error(`nothing to click: ${selector} [${at}]`);
  await act(async () => el.click());
  await settle();
}

async function type(selector: string, value: string): Promise<void> {
  const el = document.querySelector<HTMLInputElement>(selector);
  if (el === null) throw new Error(`nothing to type into: ${selector}`);
  const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), "value")!.set!;
  await act(async () => {
    setter.call(el, value);
    el.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await settle(1);
}

async function key(name: string, shift = false): Promise<void> {
  await act(async () => {
    document.dispatchEvent(new KeyboardEvent("keydown", { key: name, shiftKey: shift, bubbles: true }));
  });
  await settle(1);
}

/** The ply coasters with words, in the basket. */
async function wordsInBasket(): Promise<void> {
  await click(".sf-card", 1);
  await type("#sh-words", "Mill Lane");
  await click(".sh-total-bar button");
}

/** A shop wearing Soft, its home page's sections on unless `home` is false. */
function softShop(home = true): FakePort {
  const catalogue = sampleCatalogue();
  catalogue.studio = { ...catalogue.studio, look: "soft", ...(home ? { home: sampleHome() } : {}) };
  return fakePort(catalogue);
}

interface Row {
  state: string;
  path?: string;
  home?: boolean;
  before?: () => void;
  go?: () => Promise<void>;
  shows: string;
}

const STATES: Row[] = [
  { state: "the home page, every section", shows: ".sf-hero h1" },
  { state: "the catalogue", home: false, shows: ".sh-grid .sf-card" },
  { state: "a piece", path: "/piece/coast-wal", home: false, shows: ".sh-total-bar" },
  { state: "the basket", home: false, go: async () => (await wordsInBasket(), await click(".sh-basket-button")), shows: ".sh-summary" },
  { state: "the checkout", home: false, go: async () => (await wordsInBasket(), await click(".sh-basket-button"), await click(".sh-summary .sh-button")), shows: "#sh-ck-name" },
  {
    state: "a legal text in five parts",
    path: "/terms",
    home: false,
    go: async () => {
      await act(async () => useShop.setState((s) => ({ catalogue: s.catalogue === null ? null : { ...s.catalogue, studio: { ...s.catalogue.studio, legalVersionId: 3, legalVersion: 3, legalChanged: { terms: "2026-08-05T10:00:00Z" }, terms: LONG_TERMS } } })));
      await settle(1);
    },
    shows: ".sf-doc-toc .sf-doc-toc-link",
  },
  { state: "an owner's page", path: "/p/our-story", before: () => void (port.served = { "our-story": samplePage() }), shows: ".kit-page .kit-page-block" },
  { state: "the phone menu, open", go: () => click(".sf-menu-button"), shows: ".sf-menu-panel[role='dialog'] .sh-search" },
];

beforeEach(() => {
  vi.useFakeTimers();
  document.title = "Maker Shop";
  sessionStorage.clear();
  localStorage.clear();
  window.scrollTo = () => {};
});

afterEach(async () => {
  await act(async () => root?.unmount());
  root = null;
  host?.remove();
  host = null;
  vi.useRealTimers();
});

describe.each([
  ["en-US", "ltr"],
  ["ar-EG", "rtl"],
] as const)("the shop wearing Soft in %s", (locale, dir) => {
  describe.each(["light", "dark"] as const)("in the %s theme", (theme) => {
    it.each(STATES.map((row) => [row.state, row] as const))("%s", async (label, row) => {
      localStorage.setItem("maker-shop-locale", locale);
      localStorage.setItem("maker-shop-theme", theme);
      port = softShop(row.home ?? true);
      resetShop(port);
      resetAfter(null);
      row.before?.();
      await mount(row.path ?? "/");
      await row.go?.();
      expect(document.documentElement.getAttribute("data-look"), label).toBe("soft");
      expect(document.documentElement.getAttribute("dir"), label).toBe(dir);
      expect(document.documentElement.getAttribute("data-theme"), label).toBe(theme);
      expect($(row.shows), `${label}: never reached (${row.shows})`).not.toBeNull();
      // Soft's own header and footer, never Workshop's.
      expect($(".sf-header"), label).not.toBeNull();
      expect($(".sh-header"), label).toBeNull();
      expect($$("main").length, `${label}: one main`).toBe(1);
      expect($$("h1").length, `${label}: one h1`).toBe(1);

      vi.useRealTimers();
      const result = await axe.run(document, AXE);
      vi.useFakeTimers();
      expect(result.passes.length, `${label}: axe examined nothing`).toBeGreaterThan(0);
      expect(
        result.violations.map((v) => `${v.id} (${v.impact ?? "?"}): ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`),
        `${locale} · ${theme} · ${label}`,
      ).toEqual([]);
    });
  });
});

describe("Soft's drawings", () => {
  beforeEach(() => {
    port = softShop();
    resetShop(port);
    resetAfter(null);
  });

  it("draws every slot it has a drawing for, from the same props", async () => {
    await mount("/");
    for (const selector of [".sf-announce", ".sf-header", ".sf-hero", ".sf-circles", ".sf-cards .sf-card", ".sf-benefits", ".sf-story", ".sf-footer"]) expect($(selector), selector).not.toBeNull();
    // The shop's own controls, placed: the search, the basket, the nav and the theme switch.
    for (const selector of [".sf-header .sh-search", ".sf-header .sh-basket-button", ".sf-header .sh-nav", ".sf-header .sh-icon-button"]) expect($(selector), selector).not.toBeNull();
    // The legal band is the shop's, after the footer, in every look.
    expect($(".sf-footer")!.closest(".sh-slot")!.nextElementSibling?.matches(".lg-band, [data-band]") ?? false).toBe(true);
    // The reasons to order are named by the section's own words, not by the first reason.
    expect($(".sf-benefits")!.getAttribute("aria-label")).toBe("Why order from us");
  });

  it("puts the footer's links in three columns, the legal links left to the band", async () => {
    await mount("/");
    expect($$(".sf-footer-col").length).toBe(3);
    expect($(".sf-footer")!.textContent).not.toContain("Privacy");
  });

  it("opens the phone menu with the focus inside, keeps it there, and gives it back on Escape", async () => {
    await mount("/");
    const button = $(".sf-menu-button")!;
    expect(button.getAttribute("aria-expanded")).toBe("false");
    await click(".sf-menu-button");
    const panel = $(".sf-menu-panel")!;
    expect(button.getAttribute("aria-expanded")).toBe("true");
    expect(button.getAttribute("aria-controls")).toBe(panel.id);
    expect(panel.getAttribute("aria-modal")).toBe("true");
    expect(panel.contains(document.activeElement)).toBe(true);
    // While it is open, its search, nav and switch are the only ones on the page.
    expect($$(".sh-search").length).toBe(1);
    expect($$(".sh-nav").length).toBe(1);

    // Shift-Tab from the first control goes round to the last; Tab from the last back to the first.
    await key("Tab", true);
    const reach = [...panel.querySelectorAll<HTMLElement>("button, input")];
    expect(document.activeElement).toBe(reach[reach.length - 1]);
    await key("Tab");
    expect(document.activeElement).toBe(reach[0]);

    await key("Escape");
    expect($(".sf-menu-panel")).toBeNull();
    expect(document.activeElement).toBe($(".sf-menu-button"));
    expect($(".sf-menu-button")!.getAttribute("aria-expanded")).toBe("false");
  });

  it("closes the menu when a place in it is chosen", async () => {
    await mount("/");
    await click(".sf-menu-button");
    await click(".sf-menu-panel .sh-nav-item", 1);
    expect($(".sf-menu-panel")).toBeNull();
  });
});
