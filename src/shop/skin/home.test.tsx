// @vitest-environment jsdom
/**
 * THE HOME PAGE AND THE ANNOUNCEMENT, FROM THE OWNER'S SETTINGS.
 *
 *  - The props each new slot is given are plain values built from the rows:
 *    words, figures already formatted, route ids, pictures as `{ url, alt }`.
 *  - An owner-typed link is drawn only when it checks out: one of the shop's
 *    pages by name, or an `https:` address.
 *  - The figures are worked out, never typed: the quickest piece's days, and
 *    its post-by date from the shop's dry run.
 *  - A section with nothing to show is left out; featured shows what there is.
 *  - The catalogue moves to `/pieces` while the sections are on, and "Shop"
 *    follows it; with them off the home is the catalogue, as it always was.
 *  - The announcement shows on every screen but the checkout, while it is set.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { I18nProvider, type TFunction } from "../../i18n/index.tsx";
import { resetAfter } from "../after.ts";
import type { Catalogue, Product, StudioHome } from "../port.ts";
import { pathOf, placeOf } from "../route.ts";
import ShopApp from "../ShopApp.tsx";
import { goView, resetShop, useShop } from "../store.ts";
import { fakePort, sampleCatalogue, sampleHome } from "../testing.ts";
import { parse, sectionsOf } from "../../legal/markdown.ts";
import { announcementProps, benefitsOf, categoriesProps, featuredPieces, heroProps, leadFigure, plainLine, postByFigure, richOf, storyProps, textPageProps } from "./points.tsx";
import { placeOfRoute, targetOf } from "./routes.ts";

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

/** The shop's words as their keys, with what they were given: enough to see which word went where. */
const t = ((key: string, params?: Record<string, unknown>, n?: number) => `${key}${params === undefined || Object.keys(params).length === 0 ? "" : JSON.stringify(params)}${n === undefined ? "" : `#${String(n)}`}`) as unknown as TFunction;

const home = (patch: Partial<StudioHome> = {}): StudioHome => ({ ...sampleHome(), ...patch });
const piece = (id: number, more: Partial<Product> = {}): Product => ({ ...sampleCatalogue().products[0]!, id, code: `p-${String(id)}`, name: `Piece ${String(id)}`, ...more });

/** Nothing but JSON: no function, no row, no class. */
const plain = (value: unknown) => expect(JSON.parse(JSON.stringify(value))).toEqual(value);

describe("an owner's link", () => {
  it("is one of the shop's pages by name, an https address or a mailto one", () => {
    expect(targetOf("postage")).toBe("postage");
    expect(targetOf("mailto:studio@birchrow.example")).toBe("mailto:studio@birchrow.example");
    expect(targetOf("MAILTO:studio@birchrow.example")).toBe("mailto:studio@birchrow.example");
    expect(targetOf(" pieces ")).toBe("pieces");
    expect(targetOf("https://birchrow.example/news")).toBe("https://birchrow.example/news");
    expect(targetOf("HTTPS://Birchrow.example")).toBe("https://birchrow.example/");
  });

  it("is nothing else", () => {
    for (const typed of ["", "   ", null, undefined, "checkout", "basket", "product:coast-wal", "http://birchrow.example", "javascript:alert(1)", "//evil.example", "https://", "https://a b.example", "https://user:pw@birchrow.example", "mailto:a@b.example?bcc=c@d.example", "mailto:", "mailto:a@b", "mailto:a b@c.example", "data:text/html,x"]) {
      expect(targetOf(typed), String(typed)).toBeNull();
    }
  });
});

describe("the announcement's props", () => {
  it("is null while the owner's line is empty", () => {
    expect(announcementProps(undefined, t)).toBeNull();
    expect(announcementProps(home({ announcement: null }), t)).toBeNull();
    expect(announcementProps(home({ announcement: " \n " }), t)).toBeNull();
  });

  it("is one line of plain text, 160 characters at most, and the link when it checks out", () => {
    const props = announcementProps(home({ announcement: "Order by 17:00\nand we start it   today." }), t)!;
    expect(props).toEqual({ text: "Order by 17:00 and we start it today.", link: { label: "Postage and the calendar", to: "postage" } });
    plain(props);
    expect([...announcementProps(home({ announcement: "x".repeat(400) }), t)!.text].length).toBe(160);
  });

  it("drops a link that does not check out, and names one the owner left unnamed in the shop's words", () => {
    expect(announcementProps(home({ announcementLink: "javascript:alert(1)" }), t)!.link).toBeNull();
    expect(announcementProps(home({ announcementLink: "https://birchrow.example/news", announcementLinkLabel: null }), t)!.link).toEqual({ label: "shop.announce.more", to: "https://birchrow.example/news" });
  });
});

describe("the home page's props", () => {
  const studio = { ...sampleCatalogue().studio, home: home() };

  it("gives the hero the owner's words, the studio's own while they wrote none, and the quickest piece's days", () => {
    const products = [piece(1, { leadDays: 5 }), piece(2, { leadDays: 3 })];
    const props = heroProps(studio, products, { locale: "en-US", t });
    expect(props).toEqual({ title: "Made after you order it", sub: "Two of us, a laser, two small printers and a kiln, in a yard behind the station.", picture: null, cta: { label: "shop.hero.cta", to: "pieces" }, figure: { kind: "lead-days", value: "3", unit: "shop.benefits.days#3" } });
    plain(props);
    const bare = heroProps({ ...studio, home: home({ heroHeading: null, heroLine: "  " }) }, [], { locale: "en-US", t });
    expect([bare.title, bare.sub, bare.figure]).toEqual(["Birch Row", studio.about, null]);
  });

  it("gives a picture with the owner's words for it, and only decoration without them", () => {
    expect(heroProps({ ...studio, home: home({ heroPicture: "https://x.test/p/1", heroAlt: "A slate sign" }) }, [], { locale: "en-US", t }).picture).toEqual({ url: "https://x.test/p/1", alt: "A slate sign" });
    expect(heroProps({ ...studio, home: home({ heroPicture: "https://x.test/p/1" }) }, [], { locale: "en-US", t }).picture).toEqual({ url: "https://x.test/p/1", alt: "" });
  });

  it("features the owner's picks in the shop's order, four at most", () => {
    const products = [1, 2, 3, 4, 5, 6].map((id) => piece(id, { featured: id !== 3 }));
    expect(featuredPieces(products).map((p) => p.id)).toEqual([1, 2, 4, 5]);
  });

  it("features the newest pieces while the owner picked none, and fewer when the shop has fewer", () => {
    expect(featuredPieces([1, 2, 3, 4, 5, 6].map((id) => piece(id))).map((p) => p.id)).toEqual([6, 5, 4, 3]);
    expect(featuredPieces([piece(1), piece(2)]).map((p) => p.id)).toEqual([2, 1]);
    expect(featuredPieces([piece(1), piece(2, { featured: true })]).map((p) => p.id)).toEqual([2]);
    expect(featuredPieces([])).toEqual([]);
  });

  it("works the benefits' figures out: the quickest piece's days, and its post-by date from the dry run", () => {
    const items = benefitsOf([piece(1, { leadDays: 10 }), piece(2, { leadDays: 4 })], "2026-08-11", { locale: "en-GB", t });
    expect(items.map((b) => b.figure)).toEqual([{ kind: "lead-days", value: "4", unit: "shop.benefits.days#4" }, { kind: "post-by", value: "Tue 11 Aug", unit: null }, null]);
    plain(items);
    expect(benefitsOf([], null, { locale: "en-GB", t }).map((b) => b.figure)).toEqual([null, null, null]);
    expect(leadFigure([piece(1, { leadDays: 3 })], "ar-EG", t)!.value).toBe("٣");
    expect(postByFigure("not a date", "en-GB")).toBeNull();
  });

  it("gives the story as paragraphs, and no story while the owner wrote none", () => {
    expect(richOf("One.\n\n  Two,\nstill two.  \n\n\n")).toEqual([{ p: [{ text: "One." }] }, { p: [{ text: "Two, still two." }] }]);
    expect(storyProps(home({ storyText: "  " }), t)).toBeNull();
    const props = storyProps(home({ storyTitle: null }), t)!;
    expect(props).toEqual({ title: "shop.story.title", text: [{ p: [{ text: "Birch Row is Ada and Nell." }] }, { p: [{ text: "We work Tuesday to Saturday." }] }], more: { label: "shop.story.more", to: "about" }, picture: null });
    plain(props);
  });

  it("keeps an owner's line to its length, counting what a reader sees", () => {
    expect(plainLine("  a\tb\n\nc  ")).toBe("a b c");
    expect([...plainLine("é".repeat(90), 80)].length).toBe(80);
  });
});

describe("the catalogue's own address", () => {
  it("is read and written as `pieces`, and named as a route", () => {
    expect(placeOf("pieces")).toEqual({ view: "pieces", code: null });
    expect(pathOf({ view: "pieces", code: null })).toBe("pieces");
    expect(placeOfRoute("pieces")).toEqual({ view: "pieces", code: null });
  });

  it("stands on a category by its route, `category:<slug>`, written in the query", () => {
    expect(placeOfRoute("category:coasters")).toEqual({ view: "pieces", code: "coasters" });
    expect(pathOf({ view: "pieces", code: "desk pieces" })).toBe("pieces?category=desk%20pieces");
    for (const bad of ["category:", "category:a/b", "category:a?b", "category:a b", `category:${"x".repeat(65)}`]) expect(placeOfRoute(bad), bad).toBeNull();
  });
});

describe("the categories' props", () => {
  it("are the studio's categories with a piece in the shop, in its order, each a route to the catalogue on it", () => {
    const catalogue = sampleCatalogue();
    catalogue.categories[1] = { ...catalogue.categories[1]!, picture: "https://x.test/p/c1" };
    const props = categoriesProps(catalogue)!;
    expect(props).toEqual({ items: [{ name: "Coasters", to: "category:coasters", picture: { url: "https://x.test/p/c1", alt: "" } }, { name: "Signs", to: "category:signs", picture: null }] });
    plain(props);
  });

  it("are no section while no category has a piece in the shop", () => {
    expect(categoriesProps({ ...sampleCatalogue(), products: [] })).toBeNull();
    expect(categoriesProps({ ...sampleCatalogue(), categories: [] })).toBeNull();
  });
});

describe("a text page's props", () => {
  const source = "Before any part.\n\n## Making\nWe make it.\n\n### Words\n- one\n- [two](https://birchrow.example)\n\n## Delivery\n1. post";
  it("are its parts, numbered, with their words as rich text and a sub-heading kept as one", () => {
    const props = textPageProps("Terms of sale", "2 October 2026", sectionsOf(parse(source), "t-part"), 5);
    expect(props.title).toBe("Terms of sale");
    expect(props.changed).toBe("2 October 2026");
    expect(props.toc).toBe(false);
    expect(props.sections.map((p) => [p.n, p.heading])).toEqual([
      ["", null],
      ["1", "Making"],
      ["2", "Delivery"],
    ]);
    expect(props.sections[1]!.paragraphs).toEqual([{ p: [{ text: "We make it." }] }, { p: [{ text: "Words", strong: true }], heading: true }, { ul: [[{ text: "one" }], [{ text: "two", to: "https://birchrow.example" }]] }]);
    expect(props.sections[2]!.paragraphs).toEqual([{ ol: [[{ text: "post" }]] }]);
    plain(props);
  });

  it("list their parts from five headed ones, and say no date while none is known", () => {
    const five = Array.from({ length: 5 }, (_, i) => `## Part ${String(i + 1)}\nWords.`).join("\n\n");
    expect(textPageProps("Privacy", "", sectionsOf(parse(five), "p"), 5)).toMatchObject({ changed: null, toc: true });
    expect(textPageProps("Privacy", "", [], 5).sections).toEqual([]);
  });
});

// ── drawn ────────────────────────────────────────────────────────────────

let root: Root | null = null;
let host: HTMLDivElement = document.createElement("div");

async function settle(times = 4): Promise<void> {
  for (let i = 0; i < times; i += 1) {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(200);
    });
  }
}

/** The shop opened at a path, its studio's home page as given. */
async function open(path: string, studioHome: StudioHome | undefined, products?: (all: Product[]) => Product[]): Promise<void> {
  const catalogue: Catalogue = sampleCatalogue();
  if (studioHome !== undefined) catalogue.studio.home = studioHome;
  if (products !== undefined) catalogue.products = products(catalogue.products);
  resetShop(fakePort(catalogue));
  window.history.replaceState(null, "", path);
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

const slots = () => [...host.querySelectorAll("main [data-slot]")].map((el) => el.getAttribute("data-slot")).filter((id) => id !== "product.card");
const nav = (label: string) => [...host.querySelectorAll<HTMLButtonElement>(".sh-nav-item")].find((b) => b.textContent === label)!;

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  window.scrollTo = () => {};
  resetAfter(null);
});

afterEach(() => {
  act(() => root?.unmount());
  root = null;
  host.remove();
  vi.useRealTimers();
  localStorage.clear();
});

describe("the home page, drawn", () => {
  it("opens on the hero, the featured pieces, the benefits and the story, in that order", async () => {
    await open("/", home());
    expect(slots()).toEqual(["home.hero", "home.categories", "home.featured", "home.benefits", "home.story"]);
    // The categories with a piece in the shop, in the studio's order: Mugs has none yet.
    expect([...host.querySelectorAll(".sh-cat-name")].map((n) => n.textContent)).toEqual(["Coasters", "Signs"]);
    expect(host.querySelector("h1")!.textContent).toBe("Made after you order it");
    // Three pieces in the shop, none picked: all three, newest first.
    expect([...host.querySelectorAll(".sh-featured .sh-piece-name")].map((n) => n.textContent)).toEqual(["Slate house sign", "Birch ply coasters", "Engraved walnut coasters"]);
    expect([...host.querySelectorAll('.sh-featured [data-slot="product.card"]')].length).toBe(3);
    // The post-by date is the dry run's, for the quickest piece.
    expect(host.querySelector(".sh-benefits")!.textContent).toContain("Tue 11 Aug");
    expect(host.querySelectorAll(".sh-benefit-figure-value")[0]!.textContent).toBe("3");
  });

  it("leaves out the story with none written, and the categories and featured pieces with none in the shop", async () => {
    await open("/", home({ storyText: null }), () => []);
    expect(slots()).toEqual(["home.hero", "home.benefits"]);
  });

  it("opens the catalogue on a category from its tile, at its own address", async () => {
    await open("/", home());
    const tile = [...host.querySelectorAll<HTMLAnchorElement>(".sh-cat")].find((a) => a.textContent === "Signs")!;
    expect(tile.getAttribute("href")).toBe("/pieces?category=signs");
    await act(async () => tile.click());
    await settle();
    expect([useShop.getState().view, useShop.getState().category]).toEqual(["pieces", "signs"]);
    expect(`${window.location.pathname}${window.location.search}`).toBe("/pieces?category=signs");
    expect([...host.querySelectorAll(".sh-grid .sh-piece-name")].map((n) => n.textContent)).toEqual(["Slate house sign"]);
    // "Shop the pieces" is every piece again.
    await act(async () => host.querySelector<HTMLButtonElement>(".sh-brand")!.click());
    await settle();
    await act(async () => host.querySelector<HTMLAnchorElement>(".sh-hero-cta")!.click());
    await settle();
    expect(useShop.getState().category).toBe("all");
  });

  it("reads a category from the address", async () => {
    await open("/pieces?category=coasters", home());
    expect([useShop.getState().view, useShop.getState().category]).toEqual(["pieces", "coasters"]);
    expect(host.querySelectorAll(".sh-grid .sh-piece").length).toBe(2);
  });

  it("moves the catalogue to /pieces, where Shop goes", async () => {
    await open("/", home());
    expect(nav("Shop").getAttribute("aria-current")).toBeNull();
    await act(async () => nav("Shop").click());
    await settle();
    expect(useShop.getState().view).toBe("pieces");
    expect(window.location.pathname).toBe("/pieces");
    expect(host.querySelector("h1")!.textContent).toBe("Everything we make");
    expect(host.querySelectorAll(".sh-grid .sh-piece").length).toBe(3);
    expect(nav("Shop").getAttribute("aria-current")).toBe("page");
    // The brand goes home.
    await act(async () => host.querySelector<HTMLButtonElement>(".sh-brand")!.click());
    await settle();
    expect(slots()[0]).toBe("home.hero");
  });

  it("keeps the catalogue-only home with the sections off, as an update leaves it, and /pieces answers too", async () => {
    await open("/", undefined);
    expect(slots()).toEqual([]);
    expect(host.querySelector(".sh-intro h1")!.textContent).toBe("Birch Row");
    expect(host.querySelector(".sh-announce")).toBeNull();
    expect(nav("Shop").getAttribute("aria-current")).toBe("page");
    act(() => root?.unmount());
    host.remove();
    await open("/pieces", home({ sections: false, announcement: null }));
    expect(host.querySelector(".sh-intro h1")!.textContent).toBe("Birch Row");
  });

  it("sends a piece's All pieces back to the catalogue wherever it is", async () => {
    await open("/piece/coast-ply", home());
    await act(async () => host.querySelector<HTMLButtonElement>(".sh-back")!.click());
    await settle();
    expect(useShop.getState().view).toBe("pieces");
  });
});

describe("the announcement, drawn", () => {
  it("is above the header on every screen but the checkout, its link the shop's own", async () => {
    await open("/piece/coast-ply", home({ sections: false }));
    const bar = host.querySelector('[data-slot="announcement"] .sh-announce')!;
    expect(bar.textContent).toContain("Order by 17:00 and we start it the same studio day.");
    expect(bar.closest(".sh-app")!.firstElementChild).toBe(bar.parentElement);
    const link = bar.querySelector("a")!;
    expect(link.getAttribute("href")).toBe("/postage");
    await act(async () => link.click());
    await settle();
    expect(useShop.getState().view).toBe("postage");
    await act(async () => goView("checkout"));
    await settle();
    expect(host.querySelector(".sh-announce")).toBeNull();
  });

  it("opens an https link as an address, and draws no link that does not check out", async () => {
    await open("/", home({ announcementLink: "https://birchrow.example/news" }));
    expect(host.querySelector(".sh-announce a")!.getAttribute("href")).toBe("https://birchrow.example/news");
    act(() => root?.unmount());
    host.remove();
    await open("/", home({ announcementLink: "javascript:alert(1)" }));
    expect(host.querySelector(".sh-announce")).not.toBeNull();
    expect(host.querySelector(".sh-announce a")).toBeNull();
  });
});

describe("a legal text page, drawn", () => {
  it("is the page.text slot, with the shop's Print button placed in it and the model form after the text", async () => {
    await open("/withdrawal", undefined);
    await act(async () => useShop.setState((st) => ({ catalogue: { ...st.catalogue!, studio: { ...st.catalogue!.studio, euOn: true, withdrawalInfo: "## Your right\nFourteen days." } } })));
    await settle();
    const slot = host.querySelector('[data-slot="page.text"]')!;
    expect(slot.querySelector("article.lg-page h1")!.textContent).not.toBe("");
    expect(slot.querySelector(".lg-meta .lg-print")).not.toBeNull();
    expect(slot.querySelector(".lg-part-h")!.textContent).toBe("1Your right");
    expect(slot.querySelector(".lg-text")!.compareDocumentPosition(slot.querySelector("[data-model-form]")!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});
