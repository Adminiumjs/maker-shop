// @vitest-environment jsdom
/**
 * THE CUSTOMER SURFACE'S GATE, DRAWN (plan 83, F4; P6 C), EACH STATE UNDER AXE.
 *
 * The whole shop is mounted on a surface Adminium keeps from the visitor:
 * switched off ("closed", with the legal pages and "Cancel a contract" still
 * open), for invited customers only (the shop's own sign-in, by an e-mailed
 * code; the shop opens once Adminium lets them in), and signed in with an
 * address the studio has not invited ("ask the studio", or sign in with
 * another). A sign-in link opened on another surface's domain goes to that
 * surface's address. In English and in Arabic.
 */
import axe from "axe-core";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { I18nProvider } from "../i18n/index.tsx";
import { resetAfter } from "./after.ts";
import { leaving, resetGate } from "./gate.ts";
import type { Catalogue, ShopPort, ShopSurface, SurfaceGate } from "./port.ts";
import ShopApp from "./ShopApp.tsx";
import { resetShop, useShop } from "./store.ts";
import { fakePort, sampleCatalogue, type FakePort } from "./testing.ts";

vi.mock("../../vendor/customiser/index.js", () => ({
  CustomiserEditor: () => <h2>The editor</h2>,
  YourDesigns: () => <h1>Your designs</h1>,
  designRefusal: () => null,
  heldDesign: () => null,
  hasSavedDesigns: (held: readonly unknown[]) => held.length > 0,
  openSavedLink: async () => "unknown",
  readDesigns: async () => [],
}));
vi.mock("../../vendor/customiser/editor.css", () => ({}));

const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const TRADE: ShopSurface = { id: "trade", name: "Trade", audience: "group", open: true, primary: "trade.example.test" };
const TERMS = "These are the studio's own terms.";

let root: Root | null = null;
let host: HTMLDivElement;
let went: string[] = [];
const wasLeaving = leaving.to;

/** What every surface keeps open, as the fake answers it: the studio, its address and its legal texts. */
function essentials(): Catalogue {
  const c = sampleCatalogue();
  return { ...c, products: [], options: [], studio: { ...c.studio, euOn: true, email: "hello@birchrow.example", terms: TERMS, withdrawalInfo: "Fourteen days.", legalNotice: "Birch Row, Settle" } };
}

/**
 * The fake shop on a surface: Adminium refuses its catalogue with `refuse()`'s gate (or not at all), and the
 * invited addresses get in once signed in. Every read is counted.
 */
function surfacePort(surface: ShopSurface, refuse: (port: FakePort) => SurfaceGate | null): FakePort & { asked: string[] } {
  const port = fakePort() as FakePort & { asked: string[] };
  const own = sampleCatalogue();
  let tell: ((gate: SurfaceGate) => void) | null = null;
  port.asked = [];
  Object.assign(port, {
    surface: () => surface,
    onSurfaceRefused: (listener: typeof tell) => {
      tell = listener;
    },
    catalogue: async () => {
      port.asked.push("catalogue");
      const gate = refuse(port);
      if (gate === null) return own;
      tell?.(gate);
      throw new Error(`refused: ${gate}`);
    },
    essentials: async () => {
      port.asked.push("essentials");
      return essentials();
    },
  } satisfies Partial<ShopPort>);
  return port;
}

async function settle(times = 4): Promise<void> {
  for (let i = 0; i < times; i += 1) {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(200);
    });
  }
}

async function mount(locale: "en-US" | "ar-EG", path = "/"): Promise<void> {
  localStorage.setItem("maker-shop-locale", locale);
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

const type = async (selector: string, value: string): Promise<void> => {
  const el = document.querySelector<HTMLInputElement>(selector)!;
  const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), "value")!.set!;
  await act(async () => {
    setter.call(el, value);
    el.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await settle(1);
};
const click = async (selector: string, at = 0): Promise<void> => {
  await act(async () => document.querySelectorAll<HTMLElement>(selector)[at]!.click());
  await settle();
};
const button = (label: string): HTMLButtonElement | undefined => [...document.querySelectorAll<HTMLButtonElement>("button")].find((b) => b.textContent?.trim() === label);
const press = async (label: string): Promise<void> => {
  const found = button(label);
  if (found === undefined) throw new Error(`no button "${label}" in: ${text().slice(0, 600)}`);
  await act(async () => found.click());
  await settle();
};
const text = () => document.body.textContent ?? "";
const gateTitle = () => document.querySelector("#sh-gate-title")?.textContent ?? null;

async function sweep(label: string): Promise<void> {
  vi.useRealTimers();
  const result = await axe.run(document.body, { runOnly: { type: "tag", values: TAGS }, rules: { "color-contrast": { enabled: false }, region: { enabled: false } } });
  vi.useFakeTimers();
  const bad = result.violations.filter((v) => v.impact === "critical" || v.impact === "serious" || v.impact === "moderate");
  expect(result.passes.length, `${label}: axe examined nothing`).toBeGreaterThan(0);
  expect(
    bad.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`),
    label,
  ).toEqual([]);
}

beforeEach(() => {
  vi.useFakeTimers();
  sessionStorage.clear();
  localStorage.clear();
  window.scrollTo = () => {};
  resetAfter(null);
  resetGate();
  went = [];
  leaving.to = (url) => void went.push(url);
});
afterEach(async () => {
  await act(async () => root?.unmount());
  root = null;
  host?.remove();
  leaving.to = wasLeaving;
  vi.useRealTimers();
});

describe.each(["en-US", "ar-EG"] as const)("a customer surface's gate in %s", (locale) => {
  const english = locale === "en-US";

  it("closed: says so, asks for nothing else, and keeps the legal pages, Shipping and payment and Cancel a contract open", async () => {
    const port = surfacePort({ ...TRADE, open: false }, () => "closed");
    resetShop(port);
    await mount(locale, "/basket");
    expect(port.asked).toEqual(["essentials"]);
    expect(document.querySelector("[data-gate]")).not.toBeNull();
    if (english) {
      expect(gateTitle()).toBe("This shop is closed");
      expect(text()).toContain("The legal pages and “Cancel a contract” are at the foot of every page");
    }
    // The owner's name for the surface, above the heading; the shop's own places draw nothing.
    expect(text()).toContain("Trade");
    expect(document.querySelector(".sh-nav, .sh-search, .sh-basket-button")).toBeNull();
    // The band is there, unchanged, with "Cancel a contract".
    expect(document.querySelector("[data-kit-band]")).not.toBeNull();
    expect(document.querySelector("[data-band-cancel]")).not.toBeNull();
    await sweep(`${locale} · closed`);

    // The terms, as published, open.
    await click(".lg-band-link", 1);
    expect(document.querySelector("[data-gate]")).toBeNull();
    expect(text()).toContain(TERMS);
    // "Cancel a contract" opens its form.
    await click("[data-band-cancel]");
    expect(document.querySelector("[data-gate]")).toBeNull();
    expect(useShop.getState().view).toBe("withdraw");
    // Shipping and payment, information owed to everyone: the post's services and their rates, the studio's
    // closures; and no lead times, since a closed shop's pieces are not read.
    await click(".lg-band-link", 4);
    expect(document.querySelector("[data-gate]")).toBeNull();
    expect(useShop.getState().view).toBe("postage");
    expect(text()).toContain("Second class");
    expect(text()).toContain("Closed — we're at the Whitby craft fair");
    expect(document.querySelector(".sa-table")).toBeNull();
    await sweep(`${locale} · closed, shipping and payment`);
    // Any other page of the shop's: the gate.
    await act(async () => window.history.pushState(null, "", "/about"));
    await act(async () => window.dispatchEvent(new PopStateEvent("popstate")));
    await settle();
    expect(document.querySelector("[data-gate]")).not.toBeNull();
  });

  it("sign in: a stranger is asked to sign in, by a code the e-mail carries, and the shop opens to an invited address", async () => {
    const port = surfacePort(TRADE, (p) => (p.afterFake.session === null ? "sign-in" : null));
    resetShop(port);
    await mount(locale, "/");
    expect(port.asked).toEqual(["catalogue", "essentials"]);
    if (english) {
      expect(gateTitle()).toBe("Sign in to open this shop");
      expect(text()).toContain("This shop is open to customers the studio has invited.");
    }
    await sweep(`${locale} · sign in`);

    // Nothing typed, then something that is not an address: said beside the field, nothing sent.
    await press(english ? "Send me a sign-in link" : "أرسل لي رابط تسجيل الدخول");
    expect(document.querySelector("#sh-gate-email")!.getAttribute("aria-invalid")).toBe("true");
    expect(document.querySelector("#sh-gate-email-err")).not.toBeNull();
    await type("#sh-gate-email", "not an address");
    await press(english ? "Send me a sign-in link" : "أرسل لي رابط تسجيل الدخول");
    expect(port.afterFake.calls).toEqual([]);
    await sweep(`${locale} · sign in, the address refused`);

    await type("#sh-gate-email", " Iris.P@Example.com ");
    await press(english ? "Send me a sign-in link" : "أرسل لي رابط تسجيل الدخول");
    expect(port.afterFake.calls).toEqual([{ call: "requestCode", args: ["iris.p@example.com", locale] }]);
    expect(document.activeElement?.id).toBe("sh-gate-code");
    if (english) {
      expect(gateTitle()).toBe("Check your e-mail");
      expect(text()).toContain("If Iris.P@Example.com may open this shop, a sign-in link and a 6-digit code are on their way to it.");
    }
    await sweep(`${locale} · sign in, the code`);

    // A wrong code says so; the right one signs in, and the shop is read again, open.
    await type("#sh-gate-code", "111111");
    await press(english ? "Sign in" : "تسجيل الدخول");
    expect(document.querySelector("#sh-gate-code-err")).not.toBeNull();
    if (english) expect(text()).toContain("Wrong code.");
    await sweep(`${locale} · sign in, a wrong code`);
    await type("#sh-gate-code", "123456");
    await press(english ? "Sign in" : "تسجيل الدخول");
    expect(port.afterFake.calls.at(-1)).toEqual({ call: "verifyCode", args: ["iris.p@example.com", "123456"] });
    expect(useShop.getState().gate).toBeNull();
    expect(document.querySelector("[data-gate]")).toBeNull();
    expect(text()).toContain("Engraved walnut coasters");
    expect(went).toEqual([]);
  });

  it("not invited: says to ask the studio, with its address, and signs out to try another", async () => {
    const port = surfacePort(TRADE, (p) => (p.afterFake.session === null ? "sign-in" : "not-member"));
    const signOut = vi.fn(async () => {
      port.afterFake.session = null;
    });
    Object.assign(port.afterFake, { signOut });
    port.afterFake.session = "kai@example.com";
    resetShop(port);
    await mount(locale, "/");
    if (english) {
      expect(gateTitle()).toBe("This shop is for invited customers");
      expect(text()).toContain("Ask the studio to invite you.");
    }
    const write = document.querySelector<HTMLAnchorElement>("[data-gate] a");
    expect(write?.getAttribute("href")).toBe("mailto:hello@birchrow.example");
    await sweep(`${locale} · not invited`);

    await press(english ? "Sign in with another address" : "سجّل الدخول بعنوان آخر");
    expect(signOut).toHaveBeenCalledOnce();
    expect(useShop.getState().gate).toBe("sign-in");
    expect(document.querySelector("#sh-gate-email")).not.toBeNull();
  });
});

describe("a sign-in link on a gated surface", () => {
  it("goes to the same link on its own surface's address when Adminium says it opens there, having spent nothing", async () => {
    const port = surfacePort(TRADE, (p) => (p.afterFake.session === null ? "sign-in" : null));
    let elsewhere: string | null = null;
    Object.assign(port.afterFake, {
      openSignInLink: async (token: string) => {
        port.afterFake.calls.push({ call: "openSignInLink", args: [token] });
        elsewhere = "https://trade.example.test";
        throw new Error("SURFACE_ELSEWHERE");
      },
      linkElsewhere: () => {
        const home = elsewhere;
        elsewhere = null;
        return home;
      },
    });
    resetShop(port);
    await mount("en-US", "/c#SIGNINLINK000000");
    // The link's own page stays open past the gate.
    expect(document.querySelector("[data-gate]")).toBeNull();
    await press("Continue");
    expect(went).toEqual(["https://trade.example.test/c#SIGNINLINK000000"]);
    expect(port.afterFake.session).toBeNull();
    expect(port.afterFake.calls.map((c) => c.call)).toEqual(["peekSignInLink", "openSignInLink"]);
  });

  it("reads the shop again here, open, when the link is this surface's", async () => {
    const port = surfacePort(TRADE, (p) => (p.afterFake.session === null ? "sign-in" : null));
    resetShop(port);
    await mount("en-US", "/c#SIGNINLINK000000");
    expect(useShop.getState().gate).toBe("sign-in");
    await press("Continue");
    expect(went).toEqual([]);
    expect(useShop.getState().gate).toBeNull();
    expect(port.asked.filter((a) => a === "catalogue")).toHaveLength(2);
  });

  it("stays at the gate when the address is not invited", async () => {
    const port = surfacePort(TRADE, (p) => (p.afterFake.session === null ? "sign-in" : "not-member"));
    resetShop(port);
    await mount("en-US", "/c#SIGNINLINK000000");
    await press("Continue");
    expect(useShop.getState().gate).toBe("not-member");
    expect(gateTitle()).toBe("This shop is for invited customers");
    expect(port.afterFake.calls.map((c) => c.call)).not.toContain("myOrders");
  });
});

describe("a typed code for another surface", () => {
  it("sends the shopper to that surface's address, where the code still works", async () => {
    const port = surfacePort(TRADE, (p) => (p.afterFake.session === null ? "sign-in" : null));
    let elsewhere: string | null = null;
    Object.assign(port.afterFake, {
      verifyCode: async () => {
        elsewhere = "https://trade.example.test";
        throw new Error("SURFACE_ELSEWHERE");
      },
      linkElsewhere: () => elsewhere,
    });
    resetShop(port);
    await mount("en-US", "/");
    await type("#sh-gate-email", "ana@example.com");
    await press("Send me a sign-in link");
    await type("#sh-gate-code", "123456");
    await press("Sign in");
    expect(went).toEqual(["https://trade.example.test/"]);
  });
});

describe("a shop Adminium closed with no key to read anything by", () => {
  it("draws only that it is closed, with no legal band to empty pages", async () => {
    resetShop(null);
    useShop.setState({ gate: "closed", loading: "ok" });
    await mount("en-US", "/terms");
    expect(gateTitle()).toBe("This shop is closed");
    expect(document.querySelector("[data-kit-band]")).toBeNull();
    await sweep("closed, no key");
  });
});
