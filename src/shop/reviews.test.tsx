// @vitest-environment jsdom
/**
 * PLAN 91 ON THE SHOP: the reviews module's block on a piece's page, every review at `/reviews`, the review mail's
 * page at `/review#<token>`, the studio's switch that hides them all, and the checkout's box that says no to the
 * review e-mail. Through the stand-in door, with Forms' published reviews from the demo's reader.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { demoReviewSource } from "../demo/reviews.ts";
import type { Row } from "../demo/sample.ts";
import { I18nProvider } from "../i18n/index.tsx";
import { MESSAGES } from "../i18n/messages/index.ts";
import { RV_KEYS, type RvOpen, type RvSent } from "../reviews-module/index.ts";
import { ShopError, type Studio } from "./port.ts";
import { RV_WORDS } from "./reviews.tsx";
import { pathOf, placeOf } from "./route.ts";
import ShopApp from "./ShopApp.tsx";
import { detailValues, goView, resetShop } from "./store.ts";
import { fakePort, type FakePort } from "./testing.ts";

vi.mock("../../vendor/customiser/index.js", () => ({
  CustomiserEditor: () => null,
  designRefusal: () => null,
  heldDesign: () => null,
  hasSavedDesigns: () => false,
  openSavedLink: async () => "unknown",
  readDesigns: async () => [],
  YourDesigns: () => null,
}));
vi.mock("../../vendor/customiser/editor.css", () => ({}));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const TOKEN = "t".repeat(48);
const review = (id: number, about: number, stars: number, at: string, more: Partial<Row> = {}): Row => ({
  id,
  state: "published",
  stars,
  title: null,
  body: `Review ${String(id)}`,
  shown_name: `Customer ${String(id)}`,
  submitted_at: at,
  about_table: "maker_products",
  about_key: String(about),
  about_name: "",
  about_detail: null,
  reply: null,
  ...more,
});

let port: FakePort;
let rows: Row[];
let links: Record<string, RvOpen>;
let sent: { token: string; review: RvSent }[];
let taken: "published" | "waiting" | null;
let root: Root | null = null;
let host: HTMLDivElement;

async function settle(times = 6): Promise<void> {
  for (let i = 0; i < times; i += 1) {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(200);
    });
  }
}

async function mount(path = "/", studio: Partial<Studio> = {}): Promise<void> {
  window.history.replaceState(null, "", path);
  const catalogue = await port.catalogue();
  const original = port.catalogue.bind(port);
  port.catalogue = async () => ({ ...(await original()), studio: { ...catalogue.studio, email: "studio@birchrow.example", ...studio } });
  resetShop(port);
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

const $ = <T extends HTMLElement = HTMLElement>(selector: string) => document.querySelector<T>(selector);
// The module sets names and addresses apart from the sentence around them (FSI … PDI): read as the words alone.
const main = () => (document.body.textContent ?? "").replace(/[\u2068\u2069]/g, "").replace(/\s+/g, " ");

beforeEach(() => {
  vi.useFakeTimers();
  sessionStorage.clear();
  localStorage.clear();
  localStorage.setItem("maker-shop-locale", "en-US");
  window.scrollTo = () => {};
  rows = [review(1, 1, 5, "2026-08-01T10:00:00Z"), review(2, 1, 4, "2026-08-03T10:00:00Z", { reply: "Thank you." }), review(3, 3, 3, "2026-08-04T10:00:00Z"), review(4, 1, 2, "2026-08-05T10:00:00Z", { state: "waiting" })];
  links = {};
  sent = [];
  taken = "waiting";
  port = fakePort();
  const source = demoReviewSource(() => rows);
  port.reviews = () => ({
    source: () => source,
    readLink: async (token) => {
      const open = links[token];
      if (open === undefined) throw new ShopError({ code: "PUBLIC_REVIEW_LINK_INVALID", status: 404, column: null, child: null, index: null, reason: null, changed: null, raw: null }, "gone");
      return open;
    },
    sendLink: async (token, sentReview) => {
      sent.push({ token, review: sentReview });
      return { state: taken };
    },
  });
});
afterEach(async () => {
  await act(async () => root?.unmount());
  root = null;
  host?.remove();
  vi.useRealTimers();
  window.history.replaceState(null, "", "/");
});

describe("the module's words", () => {
  it("names a shop word for every one of the module's keys, in every language the shop ships", () => {
    expect(Object.keys(RV_WORDS).sort()).toEqual([...RV_KEYS].sort());
    for (const [tag, words] of Object.entries(MESSAGES)) {
      for (const key of [...Object.values(RV_WORDS), "shop.product.reviewsNote", "shop.product.aCustomer", "shop.checkout.reviewsNo", "shop.checkout.reviewsLine", "nav.reviews"]) {
        expect((words as Record<string, string>)[key], `${tag} ${key}`).toBeTruthy();
      }
      // LEG-5: the notice names where to say no.
      expect((words as Record<string, string>)["shop.checkout.reviewsLine"], tag).toContain("{email}");
    }
  });
});

describe("the reviews' addresses", () => {
  it("reads /reviews, with a piece chosen, and /review, both ways", () => {
    expect(placeOf("reviews")).toEqual({ view: "reviews", code: null });
    expect(pathOf({ view: "reviews", code: "12" })).toBe("reviews?about=12");
    expect(pathOf({ view: "reviews", code: null })).toBe("reviews");
    expect(placeOf("review")).toEqual({ view: "review", code: null });
    expect(pathOf({ view: "review", code: null })).toBe("review");
  });
});

describe("a piece's reviews", () => {
  it("keeps #reviews: its published reviews only, with the line on how they are checked (LEG-8)", async () => {
    await mount();
    await act(async () => goView("product", "coast-wal"));
    await settle();
    const block = $("#reviews");
    expect(block).not.toBeNull();
    expect(block!.querySelectorAll(".rv-card").length).toBe(2);
    expect(block!.textContent).toContain("Every review is from a customer who ordered the piece they review, sent through the link in the e-mail we send once it was posted.");
    // The waiting one is never shown.
    expect(block!.textContent).not.toContain("Review 4");
    expect(block!.textContent).toContain("We read each one before it goes up.");
  });

  it("says truly how they go up in each of the studio's three ways", async () => {
    const said = { check: "We read each one before it goes up.", hold: "Each goes up as it is sent, unless our filter flags it for us to read first.", open: "Each goes up as it is sent." };
    for (const mode of Object.keys(said)) {
      await mount("/", { reviewsPublish: mode as "check" | "hold" | "open" });
      await act(async () => goView("product", "coast-wal"));
      await settle();
      const text = $("#reviews")!.textContent ?? "";
      for (const [other, words] of Object.entries(said)) expect(text.includes(words), `${mode} says ${other}`).toBe(other === mode);
      await act(async () => root?.unmount());
      host.remove();
    }
  });

  it("shows nothing for a piece with no published review, and nothing anywhere while the studio hides them", async () => {
    await mount();
    await act(async () => goView("product", "coast-ply"));
    await settle();
    expect($("#reviews")).toBeNull();
    await act(async () => root?.unmount());
    host.remove();
    await mount("/", { reviewsPublic: false });
    await act(async () => goView("product", "coast-wal"));
    await settle();
    expect($("#reviews")).toBeNull();
    await act(async () => goView("reviews"));
    await settle();
    expect($(".rv-page")).toBeNull();
  });
});

describe("every review, at /reviews", () => {
  it("lists the studio's published reviews newest first, one main and one h1", async () => {
    await mount("/reviews");
    expect($("h1")?.textContent).toBe("Customer reviews");
    expect([...document.querySelectorAll(".rv-card")].map((c) => (c.textContent ?? "").match(/Review \d/)?.[0])).toEqual(["Review 3", "Review 2", "Review 1"]);
    expect(document.querySelectorAll("main")).toHaveLength(1);
    expect(main()).toContain("Reply from Birch Row");
  });

  it("opens on one piece from its block's link", async () => {
    await mount("/reviews?about=1");
    expect(document.querySelectorAll(".rv-card")).toHaveLength(2);
  });
});

describe("the review mail's page", () => {
  it("opens with the star pressed in the mail, in one main the skip link reaches, and sends the review once", async () => {
    links[TOKEN] = { open: true, reviewedAt: null, shownName: "Bex T.", about: "Engraved walnut coasters", detail: null };
    await mount(`/review#${TOKEN}&star=4`, { reviewLink: "https://reviews.example/birch-row" });
    expect($("h1")?.textContent).toBe("How was it?");
    expect(document.querySelectorAll("main")).toHaveLength(1);
    expect($("main")?.id).toBe("main");
    expect($('[role="radio"][aria-checked="true"]')?.getAttribute("data-star")).toBe("4");
    expect(main()).toContain("If it goes on our site, it shows as “Bex T.”.");
    expect(main()).toContain("Want it taken down later? Write to studio@birchrow.example.");
    await act(async () => $<HTMLFormElement>(".rv-form")!.requestSubmit());
    await settle();
    expect(sent).toEqual([{ token: TOKEN, review: { stars: 4, title: null, body: null } }]);
    expect(main()).toContain("Thank you for your review");
    // Checked first: the engine says it waits, and the thanks say so, never why.
    expect(main()).toContain("We'll check it before it goes up.");
    expect($<HTMLAnchorElement>('a[href="https://reviews.example/birch-row"]')).not.toBeNull();
  });

  it("promises it goes up now while the studio publishes at once, and says it is up once the engine says so", async () => {
    for (const mode of ["hold", "open"] as const) {
      links[TOKEN] = { open: true, reviewedAt: null, shownName: "Bex T.", about: "Engraved walnut coasters", detail: null };
      taken = "published";
      await mount(`/review#${TOKEN}&star=5`, { reviewsPublish: mode });
      expect(main(), mode).toContain("It goes on our site now, as “Bex T.”.");
      await act(async () => $<HTMLFormElement>(".rv-form")!.requestSubmit());
      await settle();
      expect(main(), mode).toContain("It's on our site now.");
      await act(async () => root?.unmount());
      host.remove();
    }
  });

  it("says a review held by the filter waits, as the engine answers, though the page promised now", async () => {
    links[TOKEN] = { open: true, reviewedAt: null, shownName: "Bex T.", about: "Engraved walnut coasters", detail: null };
    taken = "waiting";
    await mount(`/review#${TOKEN}&star=2`, { reviewsPublish: "hold" });
    await act(async () => $<HTMLFormElement>(".rv-form")!.requestSubmit());
    await settle();
    expect(main()).toContain("We'll check it before it goes up.");
    expect(main()).not.toContain("It's on our site now.");
  });

  it("promises the review stays with the studio while the shop shows none, and reads a dead link plainly", async () => {
    links[TOKEN] = { open: true, reviewedAt: null, shownName: "", about: "Slate house sign", detail: null };
    await mount(`/review#${TOKEN}`, { reviewsPublic: false });
    expect(main()).toContain("Only our team will read this. It won't go on our site.");
    await act(async () => root?.unmount());
    host.remove();
    await mount(`/review#${"x".repeat(48)}`);
    expect(main()).toContain("This review link no longer works");
  });
});

describe("the checkout's box (Q10) and notice (LEG-5)", () => {
  it("sends the shopper's no for this order only when ticked", () => {
    const details = { name: "A", email: "a@example.com", line1: "1", line2: "", town: "T", postcode: "P", phone: "", news: false };
    expect(detailValues(details)).not.toHaveProperty("no_review_request");
    expect(detailValues({ ...details, noReview: false })).not.toHaveProperty("no_review_request");
    expect(detailValues({ ...details, noReview: true })["no_review_request"]).toBe(true);
  });
});
