/**
 * MAKER SHOP'S CUSTOMER SIDE, DRAWN IN A REAL BROWSER: A SCREENSHOT AND AXE PER STATE.
 *
 * Why this exists (plan 83, A0). The jsdom suites (`src/shop/a11y.test.tsx`)
 * sweep every screen with axe but must switch `color-contrast` and
 * `target-size` off, because jsdom lays nothing out; and nothing at all
 * compared what the shop LOOKS like. A1 moves the shop's CSS onto the shared
 * tokens and cuts its header, footer, home sections and piece card into skin
 * slots. This run is how that change proves it moved nothing: every state
 * below is screenshotted against a Linux baseline, and swept by axe with both
 * rules ON. A change that is meant to show (a declared diff, D12) updates the
 * baselines in the same commit and says so in its message.
 *
 * What it drives. The demo build (`npm run build:demo`), served as the website
 * frames it (the kit's `adminium-app serve-demo`), with no Adminium anywhere: the demo holds Birch Row
 * in the page and mounts the same `ShopApp` a real shop does. A state is
 * reached by its address, by clicking what a shopper clicks, or by the demo
 * card's own messages (`adminium:demo:go` / `do` / `set`, the protocol in
 * `src/demo-types.ts`), which a top-level page may post to itself.
 *
 * Determinism. The demo's clock is its own (`DEMO_START`, Thu 6 Aug 2026,
 * 16:40 in London); the browser's `Date` is pinned to the same moment. Fonts
 * are waited for (`document.fonts.ready`), motion is reduced, animations and
 * the caret are off in every screenshot, and the server answers nothing but
 * the built files. Each test is a fresh browser context, so a fresh Birch Row
 * with an empty basket.
 *
 * ─── THE STATE TABLE ───────────────────────────────────────────────────────
 *
 *   matrix    themes         widths      languages            runs
 *   FULL      light, dark    390, 1280   en-US, ar-EG (RTL)   8
 *   REDUCED   light, dark    390, 1280   en-US                4
 *             light          390         ar-EG                +1 = 5
 *
 *   FULL     the shop (every piece), a piece (the walnut coasters), the
 *            basket (the ply coasters with words on), the checkout (Priya's
 *            details in, postage chosen), the home page with its sections,
 *            every customer review at `/reviews` (plan 91), the studio's
 *            Reviews screen as an install opens it
 *   REDUCED  every other routed view: search (results), a piece with words
 *            typed, the checkout with a price that moved, the confirmation,
 *            your order (find it; one open with a proof waiting), order
 *            again, ask us, something's wrong, postage, care, about, your
 *            designs, the legal notice, terms, privacy, withdrawal, cancel a
 *            contract, 404; the overlay: a line too long to cut; the
 *            announcement over a piece, the catalogue at `/pieces`, the
 *            catalogue-only home under the announcement, and the owner's page
 *            "Our story" at `/p/our-story`; a piece's reviews (the slate
 *            markers) and the review e-mail's page, a star chosen (plan 91);
 *            the studio's Reviews screen asking, a review's hide reasons
 *            open, its Delete open, and the checkout while the studio asks
 *            for reviews
 *
 * THE HOME PAGE. The website's demo opens on Birch Row's home page, its
 * sections on and its announcement above the header. Every state that is not
 * about the home opens with `?home=off`: the shop as an update leaves it (the
 * catalogue-only home, no announcement, no pages), so its baseline is the one it had
 * before the home page existed. `?home=catalogue` is the catalogue-only home
 * under the announcement. The demo reads it once, as the page opens.
 *
 * ─── THE AXE ALLOW-LIST ────────────────────────────────────────────────────
 *
 * Workshop as it is today is the baseline. Each violation it already has is
 * listed in `ALLOWED` with its rule, the element, and why, so the run is
 * green today and red the moment anything adds a new one. The shop is NOT
 * fixed here (A0 changes nothing visible); an entry is deleted when the shop
 * is fixed.
 */
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

import { DEMO_REVIEW_TOKEN } from "../../src/demo/review-token.ts";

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
  await page.goto(home === undefined ? path : `${path}${path.includes("?") ? "&" : "?"}home=${home}`);
  await expect(page.locator(".sh-app")).toBeVisible();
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

/** The piece's reviews in, scrolled to: the block sits below the piece. */
async function reviewsIn(page: Page): Promise<void> {
  await expect(page.locator("#reviews .rv-card").first()).toBeVisible({ timeout: 15_000 });
}

/** The studio's Reviews screen, from its sidebar (the menu first on a phone): the waiting review, the switches. */
async function studioReviews(page: Page): Promise<void> {
  await go(page, "today");
  const menu = page.locator(".st-menu-btn");
  if (await menu.isVisible().catch(() => false)) await menu.click();
  await page.locator(".st-nav-item:visible:has(.lucide-star)").first().click();
  await expect(page.locator(".rv-screen")).toBeVisible();
}

/** The studio asking for reviews: its "Ask customers for a review" switch turned on, the toast gone. */
async function reviewsAsked(page: Page): Promise<void> {
  await studioReviews(page);
  await page.locator('[role="switch"][aria-labelledby="rv-on-h"]').click();
  await expect(page.locator('[role="switch"][aria-labelledby="rv-on-h"]')).toHaveAttribute("aria-checked", "true");
  await expect(page.locator(".st-toast")).toHaveCount(0, { timeout: 10_000 });
}

/** Every picture on the page loaded. */
async function picturesIn(page: Page): Promise<void> {
  await page.waitForFunction(() => Array.from(document.images).every((img) => img.complete && img.naturalWidth > 0));
}

/** The home page whole: the post-by date the dry run gives, and both of the studio's pictures in. */
async function homeDrawn(page: Page): Promise<void> {
  await expect(page.locator(".sh-benefit-figure")).toHaveCount(2);
  await page.waitForFunction(() => Array.from(document.images).every((img) => img.complete && img.naturalWidth > 0));
}

const STATES: State[] = [
  // The routed views (`src/shop/route.ts`).
  { id: "shop", path: "./", proof: ".sh-grid .sh-piece", looks: FULL, home: "off" },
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
  { id: "search", path: "./", drive: (p) => go(p, "search"), proof: ".sh-grid .sh-piece", looks: REDUCED, home: "off" },
  { id: "product-words", path: "./", drive: (p) => shortcut(p, "ply-lettering"), proof: ".sh-words-input", looks: REDUCED, home: "off" },
  {
    id: "checkout-moved",
    path: "./",
    drive: async (p) => {
      await checkoutFilled(p);
      await shortcut(p, "price-up");
      // The shortcut quotes the basket again before it moves the price, and says nothing when done; the
      // page cannot see the world change. A second's wait is far longer than that local quote takes.
      await p.waitForTimeout(1_000);
      await p.locator("#sh-order-button[data-kit-contract]").click();
    },
    proof: ".sh-summary--moved",
    looks: REDUCED,
    home: "off",
  },
  { id: "confirm", path: "./", drive: (p) => go(p, "confirm"), proof: ".sh-confirm", looks: REDUCED, home: "off" },
  { id: "order-find", path: "order", proof: ".sh-form-grid", looks: REDUCED, home: "off" },
  { id: "order-proof", path: "./", drive: async (p) => { await go(p, "order"); await shortcut(p, "proof-waiting"); }, proof: ".sh-button--big", looks: REDUCED, home: "off" },
  { id: "again", path: "find", proof: ".sh-form-grid", looks: REDUCED, home: "off" },
  { id: "ask", path: "ask", proof: ".sh-button--wide", looks: REDUCED, home: "off" },
  { id: "problem", path: "something-wrong", proof: ".sh-services", looks: REDUCED, home: "off" },
  { id: "postage", path: "postage", proof: ".sh-service-price", looks: REDUCED, home: "off" },
  { id: "care", path: "care", proof: ".sh-tile-paint", looks: REDUCED, home: "off" },
  { id: "about", path: "about", proof: ".sh-card", looks: REDUCED, home: "off" },
  { id: "designs", path: "design", proof: ".sh-screen", looks: REDUCED, home: "off" },
  { id: "legal-notice", path: "legal-notice", proof: ".lg-page", looks: REDUCED, home: "off" },
  { id: "terms", path: "terms", proof: ".lg-page", looks: REDUCED, home: "off" },
  { id: "privacy", path: "privacy", proof: ".lg-page", looks: REDUCED, home: "off" },
  { id: "withdrawal", path: "withdrawal", proof: ".lg-form", looks: REDUCED, home: "off" },
  { id: "withdraw", path: "withdraw", proof: ".lg-wd", looks: REDUCED, home: "off" },
  { id: "missing", path: "no/such/page", proof: ".sh-h1--confirm", looks: REDUCED, home: "off" },

  // The overlay: a line too long to cut, refused when it goes in the basket.
  { id: "too-long", path: "./", drive: (p) => shortcut(p, "too-long"), proof: ".sh-dialog", looks: REDUCED, overlay: true, home: "off" },

  // The home page, as the website's demo opens on it, and what it moves.
  { id: "home", path: "./", drive: homeDrawn, proof: ".sh-story", looks: FULL },
  { id: "announcement", path: "piece/coast-wal", proof: ".sh-announce", looks: REDUCED },
  { id: "pieces", path: "pieces", proof: ".sh-grid .sh-piece", looks: REDUCED },
  { id: "home-catalogue", path: "./", proof: ".sh-intro", looks: REDUCED, home: "catalogue" },
  // The owner's page "Our story", a Landing page drawn inside the shop.
  { id: "page-story", path: "p/our-story", drive: picturesIn, proof: ".kit-page h1", looks: REDUCED },
  // Plan 91: every customer review, a piece's own (the slate markers: the coasters have none, so their states stay as
  // they were), and the review e-mail's page opened on the star tapped in it (the demo's one link, `DEMO_REVIEW_TOKEN`).
  { id: "reviews", path: "reviews", proof: ".rv-page .rv-card", looks: FULL, home: "off" },
  { id: "piece-reviews", path: "piece/mark-slate", drive: reviewsIn, proof: "#reviews .rv-card", looks: REDUCED, home: "off" },
  { id: "review-link", path: `review?home=off#${DEMO_REVIEW_TOKEN}&star=4`, proof: '.rv-form [aria-checked="true"]', looks: REDUCED },
  // The studio's Reviews screen as an install opens it (asking off, its setup note; the waiting review first), the
  // same screen asking, a published review's "hide" reasons open, and the checkout while the studio asks: the
  // shopper's notice and "Don't ask me to review this order" beside the e-mail field.
  { id: "studio-reviews", path: "./", drive: studioReviews, proof: ".rv-screen .rv-card", looks: FULL, home: "off" },
  {
    id: "studio-reviews-hide",
    path: "./",
    drive: async (p) => {
      await reviewsAsked(p);
      await p.locator(".rv-screen .st-filter").nth(1).click();
      await p.locator(".rv-screen .rv-card .st-btn:has(.lucide-eye-off)").first().click();
    },
    proof: ".rv-screen .rv-hide",
    looks: REDUCED,
    home: "off",
  },
  // A review's Delete opened, as the Super Admin and the Admin have it: the fixed reasons and "This can't be undone".
  {
    id: "studio-reviews-delete",
    path: "./",
    drive: async (p) => {
      await studioReviews(p);
      // The card's last move, in every language.
      await p.locator(".rv-screen .rv-card").first().locator(".rv-moves > button").last().click();
    },
    proof: ".rv-screen .rv-delete",
    looks: REDUCED,
    home: "off",
  },
  {
    id: "checkout-reviews",
    path: "./",
    drive: async (p) => {
      await reviewsAsked(p);
      // Back to the shopper's side, where the shortcuts and the basket are.
      await go(p, "shop");
      await expect(p.locator(".sh-grid .sh-piece").first()).toBeVisible();
      await checkoutFilled(p);
    },
    proof: "#sh-ck-review-line",
    looks: REDUCED,
    home: "off",
  },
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

/**
 * TODAY'S VIOLATIONS, EACH ONE NAMED. Workshop as it is on main; A0 fixes
 * nothing in the shop. Delete an entry when the shop is fixed; never widen one
 * to let a new element through.
 */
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
      const name = `${state.id}--${look.theme}-${look.width}-${look.lang}`;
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
