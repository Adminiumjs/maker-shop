// @vitest-environment jsdom
/**
 * THE SHOP'S SLOTS AND HOSTS, AS A SKIN WILL MEET THEM.
 *
 * The shop's chrome is cut into slots drawn from typed props, with the shop's
 * own controls (hosts) placed in them. What this holds:
 *
 *   - the header, the footer and every piece card draw in their
 *     `[data-slot]` wrappers, with Workshop's own markup;
 *   - the legal band, the main content, the toasts and the dialog are the
 *     shop's own, outside every slot;
 *   - each host the header places is the shop's control, and works: the
 *     theme switch changes the page's theme, the basket opens the basket;
 *   - the slots are given plain values: a card's route id, never a row.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { I18nProvider } from "../../i18n/index.tsx";
import ShopApp from "../ShopApp.tsx";
import { goView, resetShop, useShop } from "../store.ts";
import { fakePort } from "../testing.ts";
import { cardItem } from "./points.tsx";

vi.mock("../../../vendor/customiser/index.js", () => ({
  CustomiserEditor: () => null,
  designRefusal: () => null,
  heldDesign: () => null,
  hasSavedDesigns: (held: readonly unknown[]) => held.length > 0,
  openSavedLink: async () => "unknown",
  readDesigns: async () => [],
  YourDesigns: () => null,
}));
vi.mock("../../../vendor/customiser/editor.css", () => ({}));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let host: HTMLDivElement;

async function settle(times = 4): Promise<void> {
  for (let i = 0; i < times; i += 1) {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(200);
    });
  }
}

async function mount(): Promise<void> {
  localStorage.setItem("maker-shop-locale", "en-US");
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

/** The slot an element is drawn in, or null outside every slot. */
const slotOf = (el: Element | null) => el?.closest("[data-slot]")?.getAttribute("data-slot") ?? null;

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  window.history.replaceState(null, "", "/");
  resetShop(fakePort());
});

afterEach(() => {
  act(() => root?.unmount());
  root = null;
  host.remove();
  vi.useRealTimers();
  localStorage.clear();
});

describe("the slots", () => {
  it("draws the header, the footer and every card in its slot, with Workshop's own markup", async () => {
    await mount();
    expect(slotOf(document.querySelector(".sh-header"))).toBe("header");
    expect(slotOf(document.querySelector(".sh-footer"))).toBe("footer");
    const cards = [...document.querySelectorAll(".sh-grid .sh-piece")];
    expect(cards.length).toBeGreaterThan(0);
    expect(cards.every((c) => slotOf(c) === "product.card")).toBe(true);
    // Each slot's wrapper draws no box.
    expect(document.querySelector<HTMLElement>('[data-slot="header"]')!.className).toBe("sh-slot");
  });

  it("keeps the legal band, the main content and the live region outside every slot", async () => {
    await mount();
    expect(slotOf(document.querySelector("[data-kit-band]"))).toBeNull();
    expect(document.querySelector("main#main")).not.toBeNull();
    expect(slotOf(document.querySelector("main#main"))).toBeNull();
    expect(slotOf(document.querySelector('[role="status"]'))).toBeNull();
    // The band comes after the footer's slot.
    const footer = document.querySelector('[data-slot="footer"]')!;
    const band = document.querySelector("[data-kit-band]")!;
    expect(footer.compareDocumentPosition(band) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("marks the main content of a rules screen, so a skin's faces never reach it", async () => {
    await mount();
    expect(document.querySelector("[data-kit-rules-main]")).toBeNull();
    await act(async () => goView("basket"));
    await settle();
    expect(document.querySelector("main#main > [data-kit-rules-main]")).not.toBeNull();
  });

  it("places the shop's own hosts in the header, and they work", async () => {
    await mount();
    const header = document.querySelector('[data-slot="header"]')!;
    expect(header.querySelector('form[role="search"]')).not.toBeNull();
    expect(header.querySelector(".sh-nav")).not.toBeNull();
    const theme = header.querySelector<HTMLButtonElement>(".sh-icon-button")!;
    const before = document.documentElement.getAttribute("data-theme");
    await act(async () => theme.click());
    expect(document.documentElement.getAttribute("data-theme")).not.toBe(before);
    await act(async () => header.querySelector<HTMLButtonElement>(".sh-basket-button")!.click());
    await settle();
    expect(useShop.getState().view).toBe("basket");
  });

  it("follows the footer's help links with the shop's router", async () => {
    await mount();
    const links = [...document.querySelectorAll<HTMLButtonElement>('[data-slot="footer"] .sh-footer-link')];
    expect(links.map((l) => l.textContent)).toEqual(["Postage and the calendar", "Looking after it", "Order again", "Ask us for something", "If something's wrong"]);
    await act(async () => links[1]!.click());
    await settle();
    expect(useShop.getState().view).toBe("care");
    expect(links[1]!.getAttribute("aria-current")).toBe("page");
  });

  it("gives a card plain values: a route id, a formatted price and lead, never the row", async () => {
    await mount();
    const product = useShop.getState().catalogue!.products[0]!;
    const item = cardItem(product, useShop.getState().catalogue!.materials, { currency: "GBP", locale: "en-US", t: ((k: string, p?: Record<string, unknown>) => `${k}${p === undefined ? "" : JSON.stringify(p)}`) as never });
    expect(item.to).toBe(`product:${product.code}`);
    expect(typeof item.price).toBe("string");
    expect(Object.keys(item).sort()).toEqual(["icon", "lead", "leadDays", "made", "name", "picture", "price", "size", "to", "yours"]);
    await act(async () => goView("shop"));
  });
});
