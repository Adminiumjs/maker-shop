/**
 * THE OWNER'S THEME OVER A LOOK, THE LOOK SCREEN AND ITS PREVIEW, DRAWN IN A
 * REAL BROWSER: A SCREENSHOT AND AXE PER STATE.
 *
 * The same machinery as `look-poster.visual.ts` (the demo build served as the
 * website frames it, the demo's clock, fonts waited for, motion reduced, a
 * fresh Birch Row per test). `?own=sample` dresses the demo in an owner's own
 * theme (a warm page and surface, a blue accent, an amber second accent,
 * serif headings, square corners, the story first, a contact line and a
 * link in the footer), over Workshop and over Soft. The Look screen is the
 * studio's, reached from its sidebar; its Preview opens the shop in a new tab
 * that takes the unsaved look from it, marked "Preview: not live".
 *
 * THE BASELINES ARE A MAC'S, and stay on the Mac that made them
 * (`__screenshots__/darwin/` is ignored): `npm run visual:update -- look-theme`
 * once, then `npm run visual -- look-theme`. Its names start `theme-`.
 *
 * Colour contrast and target size ON, and nothing allowed: the theme layer
 * holds every colour, so a violation here is a defect in it.
 */
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page, type TestInfo } from "@playwright/test";

type Theme = "light" | "dark";
type Lang = "en-US" | "ar-EG";
interface Look {
  theme: Theme;
  width: 390 | 1280;
  lang: Lang;
}

const HEIGHT = { 390: 844, 1280: 900 } as const;
const WIDE: Look[] = [
  { theme: "light", width: 1280, lang: "en-US" },
  { theme: "dark", width: 1280, lang: "en-US" },
  { theme: "light", width: 390, lang: "en-US" },
  { theme: "light", width: 1280, lang: "ar-EG" },
];
const TWO: Look[] = [
  { theme: "light", width: 1280, lang: "en-US" },
  { theme: "dark", width: 1280, lang: "en-US" },
];

/** The demo's own "now" (`src/demo/sample.ts` `DEMO_START`): Thu 6 Aug 2026, 16:40 in London. */
const DEMO_START = Date.parse("2026-08-06T15:40:00.000Z");

type DemoMessage = { type: "adminium:demo:go"; dv: 1; screen: string } | { type: "adminium:demo:set"; dv: 1; theme?: Theme; locale?: string };

async function card(page: Page, message: DemoMessage): Promise<void> {
  await page.evaluate((m) => window.postMessage(m, window.location.origin), message);
}

/** A fresh Birch Row in the owner's sample theme, the theme and language the shopper's own saved choices. */
async function open(page: Page, look: Look, query: string): Promise<void> {
  await page.setViewportSize({ width: look.width, height: HEIGHT[look.width] });
  await page.emulateMedia({ colorScheme: look.theme, reducedMotion: "reduce" });
  await page.clock.setFixedTime(DEMO_START);
  // On the context, so a preview tab the page opens starts the same way.
  await page.context().addInitScript(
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
  await page.goto(`./?${query}`);
  await expect(page.locator(".sh-app")).toBeVisible();
  await expect(page.locator(".sh-loading")).toHaveCount(0);
  await card(page, { type: "adminium:demo:set", dv: 1, theme: look.theme, locale: look.lang });
  await expect(page.locator("html")).toHaveAttribute("data-theme", look.theme);
}

async function still(page: Page): Promise<void> {
  await expect(page.locator(".sh-toast, .st-toast")).toHaveCount(0, { timeout: 10_000 });
  await page.evaluate(async () => {
    window.scrollTo(0, 0);
    await document.fonts.ready;
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  });
}

/** The studio's Look screen, from its sidebar. */
async function lookScreen(page: Page): Promise<void> {
  await card(page, { type: "adminium:demo:go", dv: 1, screen: "today" });
  const menu = page.locator(".st-menu-btn");
  if (await menu.isVisible().catch(() => false)) await menu.click();
  await page.locator(".st-nav-item:visible", { hasText: "Look" }).first().click();
  await expect(page.locator(".lk-bar")).toBeVisible();
}

/** The Look screen with a second accent typed, its Preview opened: the preview tab, once it has the values. */
async function preview(page: Page): Promise<Page> {
  await lookScreen(page);
  await page.locator("#lk-c-accent2-light").fill("#e11d48");
  const [tab] = await Promise.all([page.waitForEvent("popup"), page.locator(".lk-bar .st-btn", { hasText: "Preview" }).click()]);
  await tab.emulateMedia({ colorScheme: (await page.evaluate(() => document.documentElement.dataset["theme"])) === "dark" ? "dark" : "light", reducedMotion: "reduce" });
  await tab.setViewportSize(page.viewportSize()!);
  await expect(tab.locator(".sh-preview")).toBeVisible({ timeout: 15_000 });
  return tab;
}

interface State {
  id: string;
  query: string;
  looks: Look[];
  /** What is done after the page opens; gives back the page to take. */
  drive?: (page: Page) => Promise<Page>;
  proof: string;
}

const STATES: State[] = [
  // The owner's theme over Workshop and over Soft: the home page, the story first, the footer's own lines.
  { id: "workshop-home", query: "own=sample", looks: WIDE, proof: ".sh-own-link" },
  { id: "soft-home", query: "own=sample&look=soft", looks: WIDE, proof: ".sh-own-link" },
  // The studio's Look screen, as saved: the colours, one shown as another, the faces, the sections, the pages.
  { id: "look-screen", query: "own=sample", looks: [...TWO, { theme: "light", width: 390, lang: "en-US" }], drive: async (p) => (await lookScreen(p), p), proof: ".lk-thumbs" },
  // The preview tab: the unsaved look over the live shop, "Preview: not live" across its top.
  { id: "preview", query: "own=sample", looks: TWO, drive: preview, proof: ".sh-preview" },
];

const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"];
const MUST_RUN = ["color-contrast", "target-size"];

async function axe(page: Page, info: TestInfo, name: string): Promise<void> {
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
  expect(found.map((f) => `${f.rule} (${f.impact}): ${f.target}`), `${name}: axe found violations`).toEqual([]);
}

for (const state of STATES) {
  test.describe(state.id, () => {
    for (const look of state.looks) {
      const name = `theme-${state.id}--${look.theme}-${look.width}-${look.lang}`;
      test(name, async ({ page }, info) => {
        await open(page, look, state.query);
        const shown = (await state.drive?.(page)) ?? page;
        await expect(shown.locator(state.proof).first(), `never reached ${state.proof}`).toBeVisible({ timeout: 15_000 });
        await still(shown);
        await expect(shown).toHaveScreenshot(`${name}.png`, { fullPage: true });
        await axe(shown, info, name);
      });
    }
  });
}
