/**
 * MAKER SHOP WEARING SOFT, IN A REAL BROWSER: A SCREENSHOT AND AXE PER STATE.
 *
 * The same run as `shop.visual.ts` (its machinery, copied: the demo build
 * served as the website frames it, the demo's clock, fonts waited for, motion
 * reduced, a fresh Birch Row per test), with the demo asked for the Soft look
 * (`?look=soft`, read once as the page opens). Soft draws the header, the
 * footer, the piece card, the announcement, the home page's sections and the
 * legal texts itself; the rest of the shop wears its tokens and faces. axe runs
 * with colour contrast and target size ON, and nothing is allowed: a violation
 * is fixed in the look, never listed.
 *
 * ─── THE STATE TABLE ───────────────────────────────────────────────────────
 *
 *   matrix    themes         widths      languages            runs
 *   FULL      light, dark    390, 1280   en-US, ar-EG (RTL)   8
 *   REDUCED   light, dark    390, 1280   en-US                4
 *             light          390         ar-EG                +1 = 5
 *   PHONE     light, dark    390         en-US                2
 *             light          390         ar-EG                +1 = 3
 *
 *   FULL     the home page with every section, the shop, a piece, the basket,
 *            the checkout
 *   REDUCED  the terms (a legal text), the owner's page "Our story", the
 *            overlay (a line too long to cut)
 *   PHONE    the menu open: the search, the nav and the theme switch behind
 *            the menu button
 *
 * The baselines are the Mac's (`__screenshots__/darwin/`, not committed):
 * `npm run build:demo`, then `npx playwright test -c e2e/visual/playwright.config.ts look-soft --update-snapshots`
 * once, and the same without the flag to compare.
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
const PHONE: Look[] = [
  { theme: "light", width: 390, lang: "en-US" },
  { theme: "dark", width: 390, lang: "en-US" },
  { theme: "light", width: 390, lang: "ar-EG" },
];

// ── the demo ────────────────────────────────────────────────────────────────

/** The demo's own "now" (`src/demo/sample.ts` `DEMO_START`): Thu 6 Aug 2026, 16:40 in London. */
const DEMO_START = Date.parse("2026-08-06T15:40:00.000Z");

type DemoMessage =
  | { type: "adminium:demo:go"; dv: 1; screen: string }
  | { type: "adminium:demo:do"; dv: 1; shortcut: string }
  | { type: "adminium:demo:set"; dv: 1; theme?: Theme; locale?: string };

async function card(page: Page, message: DemoMessage): Promise<void> {
  await page.evaluate((m) => window.postMessage(m, window.location.origin), message);
}
const go = (page: Page, screen: string) => card(page, { type: "adminium:demo:go", dv: 1, screen });
const shortcut = (page: Page, id: string) => card(page, { type: "adminium:demo:do", dv: 1, shortcut: id });

/** A fresh Birch Row wearing Soft at an address: the theme and language as the shopper's own saved choices. */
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
  const query = new URLSearchParams({ look: "soft", ...(home === undefined ? {} : { home }) });
  await page.goto(`${path}?${query.toString()}`);
  await expect(page.locator(".sh-app")).toBeVisible();
  await expect(page.locator(".sh-loading")).toHaveCount(0);
  await card(page, { type: "adminium:demo:set", dv: 1, theme: look.theme, locale: look.lang });
  await expect(page.locator("html")).toHaveAttribute("data-theme", look.theme);
  await expect(page.locator("html")).toHaveAttribute("data-look", "soft");
  await expect(page.locator("html")).toHaveAttribute("dir", look.lang === "ar-EG" ? "rtl" : "ltr");
  await expect(page.locator(".sf-header")).toBeVisible();
}

/**
 * Everything drawn and still: the look's sheet in (its card radius is on the
 * root), fonts in, no toast passing, two frames painted. A whole screen is
 * taken from the top; an overlay where it is.
 */
async function still(page: Page, top: boolean): Promise<void> {
  await expect(page.locator(".sh-toast")).toHaveCount(0, { timeout: 10_000 });
  await page.waitForFunction(() => getComputedStyle(document.documentElement).getPropertyValue("--radius-card").trim() === "24px");
  await page.evaluate(async (top) => {
    if (top) window.scrollTo(0, 0);
    await document.fonts.ready;
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  }, top);
}

// ── the states ──────────────────────────────────────────────────────────────

interface State {
  id: string;
  path: string;
  drive?: (page: Page) => Promise<void>;
  proof: string;
  looks: Look[];
  overlay?: boolean;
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

async function picturesIn(page: Page): Promise<void> {
  await page.waitForFunction(() => Array.from(document.images).every((img) => img.complete && img.naturalWidth > 0));
}

/** The home page whole: both worked-out figures (the post-by date from the dry run), and every picture in. */
async function homeDrawn(page: Page): Promise<void> {
  await expect(page.locator(".sf-benefit-figure")).toHaveCount(2);
  await picturesIn(page);
}

const STATES: State[] = [
  { id: "home", path: "./", drive: homeDrawn, proof: ".sf-story", looks: FULL },
  { id: "shop", path: "./", drive: picturesIn, proof: ".sh-grid .sf-card", looks: FULL, home: "off" },
  { id: "product", path: "piece/coast-wal", drive: picturesIn, proof: ".sh-total-bar", looks: FULL, home: "off" },
  {
    id: "basket",
    path: "./",
    drive: async (p) => {
      await plyInBasket(p);
      await go(p, "basket");
      await picturesIn(p);
    },
    proof: ".sh-summary",
    looks: FULL,
    home: "off",
  },
  { id: "checkout", path: "./", drive: checkoutFilled, proof: "#sh-order-button[data-kit-contract]", looks: FULL, home: "off" },
  { id: "terms", path: "terms", proof: ".sf-doc .lg-text", looks: REDUCED, home: "off" },
  { id: "page-story", path: "p/our-story", drive: picturesIn, proof: ".kit-page h1", looks: REDUCED },
  { id: "too-long", path: "./", drive: (p) => shortcut(p, "too-long"), proof: ".sh-dialog", looks: REDUCED, overlay: true, home: "off" },
  {
    id: "menu",
    path: "./",
    drive: async (p) => {
      await picturesIn(p);
      await p.locator(".sf-menu-button").click();
      await expect(p.locator(".sf-menu-panel .sh-search-input")).toBeVisible();
    },
    proof: ".sf-menu-panel[role='dialog']",
    looks: PHONE,
    overlay: true,
  },
];

// ── axe ─────────────────────────────────────────────────────────────────────

const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"];

/** The two rules this run exists for: each must have looked at something. */
const MUST_RUN = ["color-contrast", "target-size"];

// ── the run ─────────────────────────────────────────────────────────────────

for (const state of STATES) {
  test.describe(`soft ${state.id}`, () => {
    for (const look of state.looks) {
      const name = `soft-${state.id}--${look.theme}-${look.width}-${look.lang}`;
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
        await info.attach("axe.json", { body: JSON.stringify({ violations: found, incomplete: nodes(result.incomplete) }, null, 2), contentType: "application/json" });
        expect(result.passes.length, "axe examined nothing").toBeGreaterThan(0);
        const looked = new Set([...result.passes, ...result.violations, ...result.incomplete].map((r) => r.id));
        for (const rule of MUST_RUN) expect(looked.has(rule), `${rule} never ran`).toBe(true);
        expect(
          found.map((f) => `${f.rule} (${f.impact}): ${f.target} :: ${f.summary.split("\n").slice(0, 2).join(" ")}`),
          `${name}: axe found violations`,
        ).toEqual([]);

        expect(outside, "the page reached outside the static server").toEqual([]);
      });
    }
  });
}
