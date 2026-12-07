/**
 * @vitest-environment jsdom
 *
 * THE STUDIO'S LOOK SCREEN.
 *
 *  - The draft is read from the settings row and its lists, and turned back
 *    into what "Make it live" writes (only what changed) and what Preview
 *    hands the shop tab (plain values only).
 *  - A colour that is no six-digit hex value, or a link the shop would not
 *    draw, can't be saved; "Shown as …" says where the shop moves a colour.
 *  - Sections move with buttons, from the keyboard too, the focus following
 *    the row; "Make it live" saves the look and its lists.
 *  - Preview opens the shop with a one-time number in the fragment, and hands
 *    the values only to that tab, at the shop's origin, with that number.
 */
import { readPreviewMessage } from "@adminiumjs/skin-kit/preview";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { I18nProvider } from "../i18n/index.tsx";
import { LOOK_PREVIEW } from "../theme/preview.ts";
import { StudioProvider, type StudioEnv } from "./env.tsx";
import { changedParts, draftOf, previewOf, problemsOf, saveOf, withLook, type LookDraft } from "./look.ts";
import { StudioApp } from "./StudioApp.tsx";
import { useStudio } from "./store.ts";
import { FakeDoor } from "./testing/fakeDoor.ts";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const LANDING = [
  { address: "our-story", title: "Our story" },
  { address: "visiting", title: "Visiting" },
];

describe("the draft", () => {
  const saved = draftOf({ id: 1, look: "soft", page_bg: "#faf7f2", heading_face: "pacifico", footer_contact: "Unit 4\nSettle" }, { navPages: [{ id: 9, page: "visiting", in_nav: 1, in_footer: 0, position: 1 }, { id: 8, page: "gone", in_nav: 1, in_footer: 1, position: 2 }] }, LANDING);

  it("reads the row and its lists, the live pages in the owner's order, the rest after", () => {
    expect(saved.look).toBe("soft");
    expect(saved.colours.bg.light).toBe("#faf7f2");
    expect(saved.headingFace).toBe("pacifico");
    expect(saved.contact).toEqual(["Unit 4", "Settle"]);
    expect(saved.sections.map((s) => s.section)).toEqual(["hero", "categories", "featured", "benefits", "story"]);
    expect(saved.pages).toEqual([
      { id: 9, address: "visiting", title: "Visiting", nav: true, footer: false },
      { address: "our-story", title: "Our story", nav: true, footer: true },
    ]);
  });

  it("writes only what changed, and the lists that changed, whole and in order", () => {
    const draft: LookDraft = { ...saved, colours: { ...saved.colours, accent2: { light: "#f59e0b", dark: "" } }, sections: [saved.sections[4]!, ...saved.sections.slice(0, 4)] };
    expect(changedParts(draft, saved)).toEqual(["colours", "home"]);
    const { values, lists } = saveOf(draft, saved);
    expect(values).toEqual({ accent_2: "#f59e0b" });
    expect(Object.keys(lists)).toEqual(["look_sections"]);
    expect(lists.look_sections?.map((r) => r["section"])).toEqual(["story", "hero", "categories", "featured", "benefits"]);
  });

  it("refuses a colour that is no six-digit hex value, and a link the shop would not draw", () => {
    const draft: LookDraft = { ...saved, colours: { ...saved.colours, surface: { light: "walnut", dark: "#fff" } }, links: [{ label: "Instagram", url: "instagram.com/birchrow" }, { label: "Pinterest", url: "https://pinterest.com/birchrow" }], annLink: "javascript:alert(1)" };
    expect(problemsOf(draft)).toEqual({ colours: [{ colour: "surface", theme: "light" }, { colour: "surface", theme: "dark" }], links: [0], annLink: true });
    expect(problemsOf(saved)).toEqual({ colours: [], links: [], annLink: false });
  });

  it("moves a face the next look does not offer back to the look's own", () => {
    expect(withLook(saved, "editorial").headingFace).toBe("");
    expect(withLook({ ...saved, headingFace: "serif" }, "editorial").headingFace).toBe("serif");
  });

  it("hands the preview plain values only, no row ids", () => {
    const values = previewOf(saved);
    expect(values.settings.look).toBe("soft");
    expect(values.lists["navPages"]).toEqual([
      { page: "visiting", in_nav: true, in_footer: false, position: 1 },
      { page: "our-story", in_nav: true, in_footer: true, position: 2 },
    ]);
    expect(JSON.parse(JSON.stringify(values))).toEqual(values);
  });
});

describe("the face samples' sheet", () => {
  it("draws each face with the theme layer's own stack", async () => {
    const { readFileSync } = await import("node:fs");
    const { FACES } = await import("../theme/looks.ts");
    const css = readFileSync(`${process.cwd()}/src/studio/screens/look.css`, "utf8");
    for (const [id, face] of Object.entries(FACES)) expect(css, id).toContain(`.lk-face-${id} { font-family: ${face.stack}; }`);
  });
});

// ── drawn ────────────────────────────────────────────────────────────────

let root: Root | null = null;
let host: HTMLElement;
const INITIAL = useStudio.getState();

beforeEach(() => {
  useStudio.setState({ ...INITIAL, toasts: [], overlay: null, data: null, failure: null });
  host = document.createElement("div");
  document.body.replaceChildren(host);
});

afterEach(() => {
  act(() => root?.unmount());
  root = null;
  vi.restoreAllMocks();
});

async function settle(): Promise<void> {
  for (let i = 0; i < 6; i += 1) await act(async () => new Promise((resolve) => setTimeout(resolve, 0)));
}

async function mount(door: FakeDoor): Promise<void> {
  const env: StudioEnv = { door, draw: async () => null };
  useStudio.setState({ data: await door.load(), view: "look" });
  await act(async () => {
    root = createRoot(host);
    root.render(
      <I18nProvider>
        <StudioProvider env={env}>
          <StudioApp />
        </StudioProvider>
      </I18nProvider>,
    );
  });
  await settle();
}

const $ = (selector: string) => host.querySelector<HTMLElement>(selector);

async function press(el: HTMLElement | null): Promise<void> {
  if (el === null) throw new Error("nothing to press");
  await act(async () => el.dispatchEvent(new MouseEvent("click", { bubbles: true })));
  await settle();
}

async function type(selector: string, value: string): Promise<void> {
  const input = $(selector) as HTMLInputElement;
  const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), "value")!.set!;
  await act(async () => {
    setter.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await settle();
}

function door(): FakeDoor {
  const d = new FakeDoor();
  Object.assign(d.data.settings!, { look: "workshop", home_sections: true });
  d.pages = LANDING;
  return d;
}

describe("the Look screen", () => {
  it("says a moved colour is shown as another, and refuses one that is no colour", async () => {
    await mount(door());
    await type("#lk-c-bg-light", "#333333");
    expect($("#lk-c-bg-light-msg")!.textContent).toMatch(/^Shown as #[0-9a-f]{6} so text stays readable$/);
    expect($(".lk-bar")!.textContent).toContain("1 unsaved change");
    await type("#lk-c-bg-light", "charcoal");
    expect($("#lk-c-bg-light")!.getAttribute("aria-invalid")).toBe("true");
    expect(($(".lk-bar .st-btn--accent") as HTMLButtonElement).disabled).toBe(true);
    expect($(".lk-bar")!.textContent).toContain("Page background");
  });

  it("moves a section from the keyboard, the focus following it, and makes it live", async () => {
    const d = door();
    await mount(d);
    const up = $("#lk-sec-story-up")!;
    up.focus();
    await press(up);
    expect(document.activeElement?.id).toBe("lk-sec-story-up");
    expect([...host.querySelectorAll(".lk-item-name")].map((el) => el.textContent)).toEqual(["Hero", "Categories", "Featured pieces", "The studio story", "Reasons to order"]);
    await press($("#lk-sec-hero-up")!.parentElement!.querySelector<HTMLElement>("[role='switch']"));
    await press($(".lk-bar .st-btn--accent"));
    const saved = d.calls.find((c) => c.method === "saveLook")!;
    expect(saved.args["values"]).toEqual({});
    expect((saved.args["lists"] as Record<string, Record<string, unknown>[]>)["look_sections"]).toEqual([
      { section: "hero", shown: false },
      { section: "categories", shown: true },
      { section: "featured", shown: true },
      { section: "story", shown: true },
      { section: "benefits", shown: true },
    ]);
    expect($(".lk-bar")!.textContent).toContain("Everything here is live.");
  });

  it("lists the live pages for the nav and the footer, and saves their order and ticks", async () => {
    const d = door();
    await mount(d);
    expect([...host.querySelectorAll(".lk-page-name")].map((el) => el.textContent)).toEqual(["Our story", "Visiting"]);
    await press($("#lk-page-visiting-up"));
    await press(host.querySelector<HTMLElement>("input[aria-label='Visiting in the footer']"));
    await press($(".lk-bar .st-btn--accent"));
    const lists = d.calls.find((c) => c.method === "saveLook")!.args["lists"] as Record<string, Record<string, unknown>[]>;
    expect(lists["nav_pages"]).toEqual([
      { page: "visiting", in_nav: true, in_footer: false },
      { page: "our-story", in_nav: true, in_footer: true },
    ]);
  });

  it("says nothing of a skin package while the shop wears none", async () => {
    await mount(door());
    expect($("#lk-package")).toBeNull();
  });

  it("says a skin package is worn over the look, linking Studio › Skins only for someone who may open it", async () => {
    const d = door();
    d.package = { name: "Fernlight", server: false };
    await mount(d);
    const banner = $("#lk-package")!;
    expect(banner.dataset["set"]).toBe("shop");
    expect(banner.textContent).toContain("Your own skin package is worn over Workshop: Fernlight. Its layout is the package’s; your colours and corners still apply, and its own faces stay. It is chosen in Studio › Skins.");
    expect(banner.querySelector("a")).toBeNull();
    act(() => root?.unmount());

    const may = door();
    may.package = { name: "Fernlight", server: false };
    may.skinsAt = "http://localhost:3000/studio/add-ons#skins";
    host = document.createElement("div");
    document.body.replaceChildren(host);
    await mount(may);
    const link = $("#lk-package a") as HTMLAnchorElement;
    expect(link.textContent).toBe("Open Studio › Skins");
    expect(link.href).toBe("http://localhost:3000/studio/add-ons#skins");
    expect(link.target).toBe("_blank");
    expect(link.rel).toBe("noopener");
  });

  it("says the server's admin chose the package for every shop", async () => {
    const d = door();
    d.package = { name: "Fernlight", server: true };
    await mount(d);
    const banner = $("#lk-package")!;
    expect(banner.dataset["set"]).toBe("server");
    expect(banner.textContent).toContain("Fernlight was chosen by the server’s admin for every shop, over Workshop. Its layout is the package’s; your colours and corners still apply. Only someone who manages Studio can change it.");
  });

  it("opens the preview with a one-time number, and hands the values only to that tab, at the shop's origin", async () => {
    const posted: { message: unknown; origin: string }[] = [];
    const tab = { closed: false, postMessage: (message: unknown, origin: string) => posted.push({ message, origin }) };
    await mount(door());
    expect(host.querySelector(".lk-bar a")).toBeNull();
    await type("#lk-c-accent2-light", "#f59e0b");
    const link = host.querySelector<HTMLAnchorElement>(".lk-bar a")!;
    expect([link.target, link.rel]).toEqual(["_blank", "opener"]);
    const nonce = /^http:\/\/localhost:3000\/apps\/maker\/customer\/#look-preview=([A-Za-z0-9_-]{16,64})$/.exec(link.href)?.[1];
    expect(nonce).toBeDefined();
    const ready = (source: unknown, origin: string, n: string) => act(async () => window.dispatchEvent(new MessageEvent("message", { data: { kind: "maker-look-preview-ready", nonce: n }, origin, source: source as Window })));
    const first = link.href;
    link.addEventListener("click", (e) => e.preventDefault());
    await press(link);
    expect(host.querySelector<HTMLAnchorElement>(".lk-bar a")!.href).not.toBe(first);
    // Another origin, another number: nothing.
    await ready(tab, "https://evil.example", nonce!);
    await ready(tab, "http://localhost:3000", "0".repeat(32));
    expect(posted).toEqual([]);
    await ready(tab, "http://localhost:3000", nonce!);
    expect(posted).toHaveLength(1);
    expect(posted[0]!.origin).toBe("http://localhost:3000");
    expect((posted[0]!.message as { kind: string }).kind).toBe("maker-look-preview");
    const message = readPreviewMessage(posted[0]!.message, LOOK_PREVIEW);
    expect(message?.kind === "values" && message.values.settings["accent_2"]).toBe("#f59e0b");
    // The number is spent: a second tab saying it is not answered.
    await ready({ closed: false, postMessage: () => posted.push({ message: "again", origin: "" }) }, "http://localhost:3000", nonce!);
    expect(posted).toHaveLength(1);
  });
});
