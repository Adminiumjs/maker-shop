/**
 * MAKER SHOP WEARING POSTER, DRAWN IN A REAL BROWSER: A SCREENSHOT AND AXE PER STATE.
 *
 * The same run as `shop.visual.ts` (its machinery copied here: the demo
 * build served as the website frames it, the demo's clock, fonts waited for,
 * motion reduced, a fresh Birch Row per test), with the demo's address
 * asking for Poster (`?look=poster`), so every state below is the shop in
 * that look: its own drawings of the header, the footer, the card, the home
 * page's sections and a text page, its tokens and faces on every other
 * screen.
 *
 * ─── THE STATE TABLE ───────────────────────────────────────────────────────
 *
 *   matrix    themes         widths      languages            runs
 *   FULL      light, dark    390, 1280   en-US, ar-EG (RTL)   8
 *   REDUCED   light, dark    390, 1280   en-US                4
 *             light          390         ar-EG                +1 = 5
 *
 *   FULL     the home page with every section, the shop (the catalogue-only
 *            home), a piece, the basket, the checkout
 *   REDUCED  the terms (a legal text), the owner's page "Our story" at
 *            `/p/our-story`, and the overlay: a line too long to cut
 *
 * THE BASELINES ARE A MAC'S, and stay on the Mac that made them
 * (`__screenshots__/darwin/` is ignored): `npm run visual:update -- look-poster`
 * once, then `npm run visual -- look-poster`. Its names start `poster-`.
 *
 * ─── AXE ───────────────────────────────────────────────────────────────────
 *
 * Colour contrast and target size ON, and nothing allowed: a violation here
 * is fixed in the look, never listed.
 */
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

// ── the matrix ──────────────────────────────────────────────────────────────

type Theme = "light" | "dark";
type Lang = "en-US" | "ar-EG";
interface Look {
  theme: Theme;
  width: 390 | 1280;
  lang: Lang;
}

const HEIGHT = { 390: 844, 1280: 900 } as const;

const FULL: Look[] = (["light", "dark"] as const).flatMap((theme) =>
  ([390, 1280] as const).flatMap((width) => (["en-US", "ar-EG"] as const).map((lang) => ({ theme, width, lang }))),
);
const REDUCED: Look[] = [
  { theme: "light", width: 390, lang: "en-US" },
  { theme: "dark", width: 390, lang: "en-US" },
  { theme: "light", width: 1280, lang: "en-US" },
  { theme: "dark", width: 1280, lang: "en-US" },
  { theme: "light", width: 390, lang: "ar-EG" },
];

// ── the demo ────────────────────────────────────────────────────────────────

/** The demo's own "now" (`src/demo/sample.ts` `DEMO_START`): Thu 6 Aug 2026, 16:40 in London. */
const DEMO_START = Date.parse("2026-08-06T15:40:00.000Z");

/** A message of the demo card's protocol (`src/demo-types.ts`), posted by the page to itself. */
type DemoMessage =
  | { type: "adminium:demo:go"; dv: 1; screen: string }
  | { type: "adminium:demo:do"; dv: 1; shortcut: string }
  | { type: "adminium:demo:set"; dv: 1; theme?: Theme; locale?: string };

async function card(page: Page, message: DemoMessage): Promise<void> {
  await page.evaluate((m) => window.postMessage(m, window.location.origin), message);
}
const go = (page: Page, screen: string) => card(page, { type: "adminium:demo:go", dv: 1, screen });
const shortcut = (page: Page, id: string) => card(page, { type: "adminium:demo:do", dv: 1, shortcut: id });

/** The address, asking the demo for Poster (and for the home page as the state wants it). */
function posterPath(path: string, home?: "off" | "catalogue"): string {
  const query = new URLSearchParams({ look: "poster", ...(home === undefined ? {} : { home }) });
  return `${path}${path.includes("?") ? "&" : "?"}${query.toString()}`;
}

/** A fresh Birch Row at an address, in a look: the theme and language as the shopper's own saved choices. */
async function open(page: Page, look: Look, path: string, home?: "off" | "catalogue"): Promise<void> {
  await page.setViewportSize({ width: look.width, height: HEIGHT[look.width] });
  await page.emulateMedia({ colorScheme: look.theme, reducedMotion: "reduce" });
  await page.clock.setFixedTime(DEMO_START);
  await page.addInitScript(
    ([theme, lang]) => {
      try {
        localStorage.setItem("maker-shop-theme", theme);
        localStorage.setItem("maker-shop-locale", lang);
      } catch {
        // storage shut: the card's `set` below still says both
      }
    },
    [look.theme, look.lang] as const,
  );
  await page.goto(posterPath(path, home));
  await expect(page.locator(".sh-app")).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-look", "poster");
  await expect(page.locator(".sh-loading")).toHaveCount(0);
  // The card says the same theme and language, so the demo's own state agrees with the page's.
  await card(page, { type: "adminium:demo:set", dv: 1, theme: look.theme, locale: look.lang });
  await expect(page.locator("html")).toHaveAttribute("data-theme", look.theme);
  await expect(page.locator("html")).toHaveAttribute("dir", look.lang === "ar-EG" ? "rtl" : "ltr");
}

/**
 * Everything drawn and still: fonts in, no toast passing, two frames painted. A whole screen is taken
 * from the top: a click may have scrolled it, and the sticky header would then be drawn where the
 * scroll left it, halfway down the full-page picture. An overlay is taken where it is.
 */
async function still(page: Page, top: boolean): Promise<void> {
  await expect(page.locator(".sh-toast")).toHaveCount(0, { timeout: 10_000 });
  await page.evaluate(async (top) => {
    if (top) window.scrollTo(0, 0);
    await document.fonts.ready;
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  }, top);
}

// ── the states ──────────────────────────────────────────────────────────────

interface State {
  id: string;
  /** Where the page opens, relative to the demo's mount. */
  path: string;
  /** What a shopper (or the card) does after it opens. */
  drive?: (page: Page) => Promise<void>;
  /** The selector that proves the state was reached. */
  proof: string;
  looks: Look[];
  /** An overlay is screenshotted as the viewport shows it; a screen whole. */
  overlay?: boolean;
  /**
   * How the demo's home page opens: absent, as the website's demo shows it (its sections on, the
   * announcement above); `off` as an update leaves the shop; `catalogue` the catalogue-only home
   * under the announcement. Every state from before the home page opens with `off`.
   */
  home?: "off" | "catalogue";
}

/** The ply coasters with "Iris & Tom" on, put in the basket the way a shopper does. */
async function plyInBasket(page: Page): Promise<void> {
  await shortcut(page, "ply-lettering");
  await expect(page.locator(".sh-words-input").first()).toBeVisible();
  await page.locator(".sh-total-bar .sh-button--accent").click();
  await expect(page.locator(".sh-basket-button .sh-count")).not.toHaveText("0");
}

async function checkoutFilled(page: Page): Promise<void> {
  await plyInBasket(page);
  await go(page, "checkout");
  await expect(page.locator(".sh-form").first()).toBeVisible();
  await shortcut(page, "fill-priya");
  await expect(page.locator(".sh-summary .sh-sum-total")).toBeVisible();
}

/** Every picture on the page loaded. */
async function picturesIn(page: Page): Promise<void> {
  await page.waitForFunction(() => Array.from(document.images).every((img) => img.complete && img.naturalWidth > 0));
}

/** The home page whole: the post-by date the dry run gives, and both of the studio's pictures in. */
async function homeDrawn(page: Page): Promise<void> {
  await expect(page.locator(".po-benefit-figure")).toHaveCount(2);
  await page.waitForFunction(() => Array.from(document.images).every((img) => img.complete && img.naturalWidth > 0));
}

const STATES: State[] = [
  // The home page with every section, as the website's demo opens on it.
  { id: "home", path: "./", drive: homeDrawn, proof: ".po-story", looks: FULL },
  // The routed views a shopper walks through (`src/shop/route.ts`).
  { id: "shop", path: "./", proof: ".sh-grid .po-card", looks: FULL, home: "off" },
  { id: "product", path: "piece/coast-wal", proof: ".sh-total-bar", looks: FULL, home: "off" },
  {
    id: "basket",
    path: "./",
    drive: async (p) => {
      await plyInBasket(p);
      await go(p, "basket");
    },
    proof: ".sh-summary",
    looks: FULL,
    home: "off",
  },
  { id: "checkout", path: "./", drive: checkoutFilled, proof: "#sh-order-button[data-kit-contract]", looks: FULL, home: "off" },
  // A legal text, drawn by Poster's page.text.
  { id: "terms", path: "terms", proof: ".po-doc", looks: REDUCED, home: "off" },
  // The owner's page "Our story", a Landing page drawn inside Poster's header and footer.
  { id: "page-story", path: "p/our-story", drive: picturesIn, proof: ".kit-page h1", looks: REDUCED },
  // The overlay: a line too long to cut, refused when it goes in the basket.
  { id: "too-long", path: "./", drive: (p) => shortcut(p, "too-long"), proof: ".sh-dialog", looks: REDUCED, overlay: true, home: "off" },
];

// ── axe ─────────────────────────────────────────────────────────────────────

/** The jsdom suites' tags, with the two rules jsdom cannot run switched ON. */
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"];

interface Allowed {
  rule: string;
  /** The node's axe target, joined with a space; a pattern matches any part of it. */
  target: RegExp;
  /** Only in these states; every state when absent. */
  states?: string[];
  /** Only in this theme; both when absent. */
  theme?: Theme;
  why: string;
}

/** Nothing: Poster is fixed, never allow-listed. */
const ALLOWED: Allowed[] = [];

/** The two rules this run exists for: each must have looked at something, or the run proves nothing about it. */
const MUST_RUN = ["color-contrast", "target-size"];

function allowed(rule: string, target: string, state: string, theme: Theme): boolean {
  return ALLOWED.some((a) => a.rule === rule && a.target.test(target) && (a.states === undefined || a.states.includes(state)) && (a.theme === undefined || a.theme === theme));
}

// ── the run ─────────────────────────────────────────────────────────────────

for (const state of STATES) {
  test.describe(state.id, () => {
    for (const look of state.looks) {
      const name = `poster-${state.id}--${look.theme}-${look.width}-${look.lang}`;
      test(name, async ({ page }, info) => {
        const outside: string[] = [];
        page.on("request", (r) => {
          const url = new URL(r.url());
          if (url.protocol !== "data:" && url.protocol !== "blob:" && url.host !== new URL(info.project.use.baseURL!).host) outside.push(r.url());
        });

        await open(page, look, state.path, state.home);
        await state.drive?.(page);
        await expect(page.locator(state.proof).first(), `never reached ${state.proof}`).toBeVisible({ timeout: 15_000 });
        await still(page, state.overlay !== true);

        await expect(page).toHaveScreenshot(`${name}.png`, { fullPage: state.overlay !== true });

        const result = await new AxeBuilder({ page })
          .withTags(TAGS)
          .options({ rules: { "color-contrast": { enabled: true }, "target-size": { enabled: true } } })
          .analyze();
        const nodes = (rules: typeof result.violations) => rules.flatMap((v) => v.nodes.map((n) => ({ rule: v.id, impact: v.impact ?? "?", target: n.target.join(" "), summary: n.failureSummary ?? "" })));
        const found = nodes(result.violations);
        // What axe could not decide (text over a picture, a gradient) is kept for a reader, not failed on.
        await info.attach("axe.json", { body: JSON.stringify({ violations: found, incomplete: nodes(result.incomplete) }, null, 2), contentType: "application/json" });
        expect(result.passes.length, "axe examined nothing").toBeGreaterThan(0);
        const looked = new Set([...result.passes, ...result.violations, ...result.incomplete].map((r) => r.id));
        for (const rule of MUST_RUN) expect(looked.has(rule), `${rule} never ran`).toBe(true);
        expect(
          found.filter((f) => !allowed(f.rule, f.target, state.id, look.theme)).map((f) => `${f.rule} (${f.impact}): ${f.target}`),
          `${name}: axe found violations not in ALLOWED`,
        ).toEqual([]);

        expect(outside, "the page reached outside the static server").toEqual([]);
      });
    }
  });
}
