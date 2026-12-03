// @vitest-environment jsdom
/**
 * THE OWNER'S THEME, IN THE SHOP.
 *
 *  - The settings row and its three lists are read as the theme layer wants
 *    them; empty (as an update leaves them) they change nothing.
 *  - The page's CSS carries only values the theme layer worked out, on the
 *    theme the page says it is in.
 *  - The footer's links are checked (a page of the shop's, `https:`,
 *    `mailto:`); the contact lines are plain lines.
 *  - The nav and the footer list the owner's pages as they chose, the home
 *    page draws its sections in their order, and the announcement can be
 *    switched off without losing its line.
 */
import { contrast } from "@adminiumjs/skin-kit";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { I18nProvider } from "../i18n/index.tsx";
import { LOOK_THEMES } from "../theme/looks.ts";
import { resetAfter } from "./after.ts";
import { brandCss } from "./brand.ts";
import { catalogueFrom } from "./door.ts";
import type { Studio } from "./port.ts";
import ShopApp from "./ShopApp.tsx";
import { resetShop } from "./store.ts";
import { fakePort, sampleCatalogue, sampleHome, samplePage } from "./testing.ts";
import { announcementProps, chosenPages, footerLines } from "./skin/points.tsx";

vi.mock("../../vendor/customiser/index.js", () => ({
  CustomiserEditor: () => null,
  designRefusal: () => null,
  heldDesign: () => null,
  hasSavedDesigns: (held: readonly unknown[]) => held.length > 0,
  openSavedLink: async () => "unknown",
  readDesigns: async () => [],
  YourDesigns: () => null,
  REFS: {},
}));

const t = ((key: string) => key) as never;
const rows = (settings: Record<string, unknown>, more: Record<string, unknown> = {}) => ({ products: [], options: [], materials: [], services: [], settings: [settings] as never[], ...more });

describe("the settings row and its lists, read", () => {
  it("leave the shop as it was while empty, as an update leaves them", () => {
    const studio = catalogueFrom(rows({ id: 1, studio_name: "Birch Row" }), () => null).studio;
    expect(studio.theme).toEqual({ accent2: null, accent2Dark: null, bg: null, bgDark: null, surface: null, surfaceDark: null, headingFace: null, textFace: null, shape: null });
    expect(studio.footer).toEqual({ contact: [], links: [] });
    expect(studio.navPages).toEqual([]);
    expect(studio.home?.order).toEqual([]);
    expect(studio.home?.announcementShown).toBe(true);
    expect(brandCss(studio, undefined, "workshop")).toBeNull();
  });

  it("carry the owner's values and lists, each list in its own order", () => {
    const studio = catalogueFrom(
      rows(
        { id: 1, studio_name: "Birch Row", page_bg: "#FAF7F2", accent_2: "#b45309", heading_face: "serif", shape: "round", footer_contact: "Unit 4, Station Yard\n\n  studio@birchrow.example  ", announcement_shown: 0 },
        {
          lookSections: [{ section: "story", shown: 1, position: 2 }, { section: "hero", shown: 0, position: 1 }, { section: "story", shown: 0, position: 3 }],
          footerLinks: [{ label: "Instagram", url: "https://instagram.com/birchrow", position: 2 }, { label: "Write to us", url: "mailto:studio@birchrow.example", position: 1 }, { label: "", url: "https://x.example", position: 3 }],
          navPages: [{ page: "visiting", in_nav: 1, in_footer: 0, position: 2 }, { page: "our-story", in_nav: 0, in_footer: 1, position: 1 }, { page: "../x", in_nav: 1, in_footer: 1, position: 3 }],
        },
      ),
      () => null,
    ).studio;
    expect(studio.theme).toMatchObject({ bg: "#FAF7F2", accent2: "#b45309", headingFace: "serif", shape: "round" });
    expect(studio.footer).toEqual({ contact: ["Unit 4, Station Yard", "studio@birchrow.example"], links: [{ label: "Write to us", url: "mailto:studio@birchrow.example" }, { label: "Instagram", url: "https://instagram.com/birchrow" }] });
    expect(studio.navPages).toEqual([{ address: "our-story", nav: false, footer: true }, { address: "visiting", nav: true, footer: false }]);
    expect(studio.home?.order).toEqual([{ section: "hero", shown: false }, { section: "story", shown: true }]);
    expect(studio.home?.announcementShown).toBe(false);
  });
});

describe("the page's CSS", () => {
  const studio = (theme: Studio["theme"]): Studio => ({ name: "Birch Row", address: null, about: null, takingOrders: true, theme });

  it("puts each theme's colours on that theme, and the faces and corners over the look's own", () => {
    const css = brandCss(studio({ bg: "#fff7ed", bgDark: "#1c1917", accent2: "#f59e0b", headingFace: "fraunces", textFace: "pacifico", shape: "square" }), undefined, "editorial")!;
    expect(css).toContain(':root:root:root[data-theme="light"] { --bg: #fff7ed;');
    expect(css).toContain(':root:root:root[data-theme="dark"] { --bg: #1c1917;');
    expect(css).toContain("@media (prefers-color-scheme: dark)");
    expect(css).toContain('--font-heading: "Fraunces"');
    // Pacifico is a script face: never the text, whatever was saved.
    expect(css).not.toContain("--font-text");
    expect(css).toContain("--radius-card: 2px");
  });

  it("never carries what was typed when it is no colour, no face of the look's or no shape", () => {
    expect(brandCss(studio({ bg: "red; } body { display: none", accent2: "#12", headingFace: "Comic Sans; } *{", shape: "blob" }), undefined, "soft")).toBeNull();
  });

  it("keeps the second accent's words readable over every look", () => {
    for (const look of ["workshop", "soft", "editorial", "poster"] as const) {
      const css = brandCss(studio({ accent2: "#fde68a" }), undefined, look)!;
      expect(css).toContain("--accent-2: #fde68a;");
      // Its words: written where the look's own would not read on it.
      const fg = /--accent-2-fg: (#[0-9a-f]{6})/.exec(css)?.[1] ?? LOOK_THEMES[look].tokens.light["--accent-2-fg"];
      expect(contrast(fg, "#fde68a"), look).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe("the footer's own lines", () => {
  it("draw only links that check out, and plain contact lines", () => {
    const studio: Studio = {
      name: "Birch Row",
      address: null,
      about: null,
      takingOrders: true,
      footer: {
        contact: ["  Unit 4   Station Yard "],
        links: [
          { label: "Instagram", url: "https://instagram.com/birchrow" },
          { label: "Mail", url: "mailto:studio@birchrow.example" },
          { label: "Postage", url: "postage" },
          { label: "Bad", url: "javascript:alert(1)" },
          { label: "Plain http", url: "http://birchrow.example" },
          { label: "Mail with more", url: "mailto:a@b.example?bcc=x@y.example" },
        ],
      },
    };
    expect(footerLines(studio)).toEqual({
      contact: ["Unit 4 Station Yard"],
      links: [
        { label: "Instagram", to: "https://instagram.com/birchrow" },
        { label: "Mail", to: "mailto:studio@birchrow.example" },
        { label: "Postage", to: "postage" },
      ],
    });
    expect(footerLines(null)).toEqual({ contact: [], links: [] });
  });
});

describe("the owner's pages in the nav and the footer", () => {
  const landing = [
    { address: "our-story", title: "Our story", language: "en" },
    { address: "visiting", title: "Visiting", language: "en" },
    { address: "gift-cards", title: "Gift cards", language: "en" },
  ];

  it("are every live page while the owner chose none", () => {
    expect(chosenPages(landing, undefined, "nav")).toEqual(landing);
    expect(chosenPages(landing, [], "footer")).toEqual(landing);
  });

  it("follow the owner's order and ticks, drop a page not live, and add a live page they never named", () => {
    const chosen = [
      { address: "visiting", nav: true, footer: false },
      { address: "a-draft", nav: true, footer: true },
      { address: "our-story", nav: true, footer: true },
    ];
    expect(chosenPages(landing, chosen, "nav").map((p) => p.address)).toEqual(["visiting", "our-story", "gift-cards"]);
    expect(chosenPages(landing, chosen, "footer").map((p) => p.address)).toEqual(["our-story", "gift-cards"]);
  });
});

describe("the announcement's switch", () => {
  it("hides the line while off, and keeps it", () => {
    expect(announcementProps({ ...sampleHome(), announcement: "Winter kiln" }, t)).not.toBeNull();
    expect(announcementProps({ ...sampleHome(), announcement: "Winter kiln", announcementShown: false }, t)).toBeNull();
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

async function open(studio: Partial<Studio>): Promise<void> {
  const catalogue = sampleCatalogue();
  catalogue.studio = { ...catalogue.studio, ...studio };
  const port = fakePort(catalogue);
  port.served = { "our-story": samplePage(), visiting: samplePage("Visiting") };
  resetShop(port);
  window.history.replaceState(null, "", "/");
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

describe("the owner's theme, drawn", () => {
  it("lists the pages the owner chose in the nav and the footer, and the footer's own lines", async () => {
    await open({
      navPages: [{ address: "visiting", nav: true, footer: false }, { address: "our-story", nav: false, footer: true }],
      footer: { contact: ["Unit 4, Station Yard"], links: [{ label: "Instagram", url: "https://instagram.com/birchrow" }, { label: "Bad", url: "javascript:x" }] },
    });
    expect([...host.querySelectorAll(".sh-nav-item")].map((b) => b.textContent)).toEqual(["Shop", "Your order", "About us", "Visiting"]);
    expect([...host.querySelectorAll(".sh-footer-link")][0]!.textContent).toBe("Our story");
    expect(host.querySelector(".sh-own-contact")!.textContent).toBe("Unit 4, Station Yard");
    const links = [...host.querySelectorAll<HTMLAnchorElement>(".sh-own-link")];
    expect(links.map((a) => [a.textContent, a.getAttribute("href")])).toEqual([["Instagram", "https://instagram.com/birchrow"]]);
  });

  it("draws the home page's sections in the owner's order, without those switched off", async () => {
    await open({ home: { ...sampleHome(), sections: true, storyText: "Two of us.", order: [{ section: "story", shown: true }, { section: "hero", shown: true }, { section: "benefits", shown: false }] } });
    const slots = [...host.querySelectorAll(".sh-home > [data-slot]")].map((el) => el.getAttribute("data-slot"));
    expect(slots[0]).toBe("home.story");
    expect(slots[1]).toBe("home.hero");
    expect(slots).not.toContain("home.benefits");
  });
});
