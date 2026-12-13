/**
 * The shop's side: its header and footer, the screen the address names, the
 * toasts and the one sheet a piece's page opens.
 *
 * The screens of the order after it is placed (Your order, About us, the
 * footer's pages, search) are routed here and drawn by their own modules
 * (`ELSEWHERE` in `route.ts`).
 */
import { CircleCheck, Info, TriangleAlert } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import "./shop.css";
import "./after.css";

import { useI18n } from "../i18n/index.tsx";
import { applyBrand } from "./brand.ts";
import { PreviewBanner } from "./preview.tsx";
import { attachShopUrl, type Place } from "./route.ts";
import { backFromPaying, drawnView, goView, loadPages, loadShop, onShopNavigate, openCatalogue, openProduct, servedLookWorn, useShop, type DrawnView } from "./store.ts";
import { onVisibleAgain } from "@adminiumjs/skin-kit/loader";
import { BasketScreen } from "./screens/Basket.tsx";
import { CheckoutScreen } from "./screens/Checkout.tsx";
import { ConfirmScreen } from "./screens/Confirm.tsx";
import { CustomiseScreen } from "./screens/Customise.tsx";
import { ProductScreen } from "./screens/Product.tsx";
import { ShopScreen } from "./screens/Shop.tsx";
import { HomeScreen } from "./screens/Home.tsx";
import { PageScreen } from "./screens/Page.tsx";
import { sectionsOn } from "./home.ts";
import { AgainScreen } from "./screens/Again.tsx";
import { OrderScreen } from "./screens/Order.tsx";
import { AboutScreen, CareScreen, DesignsScreen, MissingScreen, PostageScreen, SearchScreen, SignInScreen } from "./screens/Pages.tsx";
import { AskScreen, ProblemScreen } from "./screens/Requests.tsx";
import { GateScreen } from "./screens/Gate.tsx";
import { LegalNoticeScreen, PrivacyScreen, TermsScreen, WithdrawalInfoScreen, WithdrawScreen } from "./screens/Legal.tsx";
import { LegalBand } from "./LegalBand.tsx";
import { lookFor, lookOf } from "./looks/index.ts";
import { LookContext } from "./skin/hosts.tsx";
import { isRulesScreen, ShopSkin, useLoadedSkin } from "./skin/kit.tsx";
import { AnnouncementPoint, FooterPoint, HeaderPoint } from "./skin/points.tsx";
import { browserKey, KEYS } from "../browser-keys.ts";
import { useCountedVisits } from "./visits.ts";
import { ShopVisitBanner } from "./Visits.tsx";
import { ReviewLinkScreen, ReviewsScreen } from "./reviews.tsx";

const THEME_SLOT = () => browserKey(KEYS.theme);

function initialTheme(): "light" | "dark" {
  try {
    const kept = localStorage.getItem(THEME_SLOT());
    if (kept === "light" || kept === "dark") return kept;
  } catch {
    // no storage: follow the device
  }
  return typeof matchMedia === "function" && matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

/** Open the screen a place names. */
export function openPlace(place: Place): void {
  // Back from the pay page, on the order's page with nothing in its address: the confirmation this tab kept.
  if (place.view === "order" && window.location.hash === "" && backFromPaying()) return;
  if (place.view === "product" || place.view === "customise") openProduct(place.code, place.view);
  else if (place.view === "pieces" && place.code !== null) openCatalogue(place.code);
  else if (place.view === "page") goView("page", place.code);
  // `/reviews?about=<piece>`: the reviews page standing on that piece.
  else if (place.view === "reviews") goView("reviews", place.code);
  else if (place.view === "confirm") goView("checkout");
  else goView(place.view);
}

function Screen({ view, home }: { view: DrawnView; home: boolean }): ReactNode {
  switch (view) {
    // The customer surface keeps the shop from this visitor: closed, sign in, or not invited.
    case "gate":
      return <GateScreen />;
    case "shop":
      return home ? <HomeScreen /> : <ShopScreen />;
    case "pieces":
      return <ShopScreen />;
    case "product":
      return <ProductScreen />;
    case "customise":
      return <CustomiseScreen />;
    case "basket":
      return <BasketScreen />;
    case "checkout":
      return <CheckoutScreen />;
    case "confirm":
      return <ConfirmScreen />;
    case "order":
      return <OrderScreen />;
    case "find":
      return <AgainScreen />;
    case "ask":
      return <AskScreen />;
    case "problem":
      return <ProblemScreen />;
    case "postage":
      return <PostageScreen />;
    case "care":
      return <CareScreen />;
    case "about":
      return <AboutScreen />;
    case "search":
      return <SearchScreen />;
    case "design":
      return <DesignsScreen />;
    case "link":
      return <SignInScreen />;
    case "missing":
      return <MissingScreen />;
    case "page":
      return <PageScreen />;
    // B0: the legal band's pages and "Cancel a contract".
    case "legalNotice":
      return <LegalNoticeScreen />;
    case "terms":
      return <TermsScreen />;
    case "privacy":
      return <PrivacyScreen />;
    case "withdrawalInfo":
      return <WithdrawalInfoScreen />;
    case "withdraw":
      return <WithdrawScreen />;
    // Plan 91: every published review, and the review mail's page.
    case "reviews":
      return <ReviewsScreen />;
    case "review":
      return <ReviewLinkScreen />;
  }
}

function Loading() {
  const { t } = useI18n();
  return (
    <div className="sh-loading" aria-busy="true">
      <span className="sh-sr">{t("shop.loading")}</span>
      <div className="sh-skel sh-skel--title" />
      <div className="sh-grid">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="sh-skel sh-skel--tile" />
        ))}
      </div>
    </div>
  );
}

function Failed() {
  const { t } = useI18n();
  return (
    <section className="sh-screen sh-empty" aria-labelledby="sh-failed-title">
      <h1 id="sh-failed-title" className="sh-empty-title">
        {t("shop.failed.title")}
      </h1>
      <p>{t("shop.failed.body")}</p>
      <button type="button" className="sh-button sh-button--accent" onClick={() => void loadShop()}>
        {t("shop.retry")}
      </button>
    </section>
  );
}

/** "That line is too long to cut": the words are over the piece's limit, so nothing went in the basket. */
function LimitSheet() {
  const { t } = useI18n();
  const open = useShop((s) => s.limitWarn);
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (open) button.current?.focus();
  }, [open]);
  if (!open) return null;
  const close = () => {
    useShop.setState({ limitWarn: false });
    document.getElementById("sh-words")?.focus();
  };
  return (
    <div className="sh-scrim" onClick={close} onKeyDown={(e) => e.key === "Escape" && close()}>
      <div role="dialog" aria-modal="true" aria-labelledby="sh-limit-title" aria-describedby="sh-limit-body" className="sh-dialog" onClick={(e) => e.stopPropagation()}>
        <span className="sh-dialog-icon">
          <TriangleAlert size={19} aria-hidden="true" />
        </span>
        <h2 id="sh-limit-title" className="sh-dialog-title">
          {t("shop.limit.title")}
        </h2>
        <p id="sh-limit-body" className="sh-small">
          {t("shop.limit.body")}
        </p>
        <button ref={button} type="button" className="sh-button sh-button--ink" onClick={close}>
          {t("shop.limit.shorten")}
        </button>
      </div>
    </div>
  );
}

function Toasts() {
  const { t } = useI18n();
  const toasts = useShop((s) => s.toasts);
  return (
    <div className="sh-toasts" role="status" aria-live="polite">
      {toasts.map((one) => (
        <div key={one.id} className={one.tone === "ok" ? "sh-toast sh-toast--ok" : "sh-toast"}>
          {one.tone === "ok" ? <CircleCheck size={16} aria-hidden="true" /> : <Info size={16} aria-hidden="true" />}
          <span>{t(one.key, one.params)}</span>
        </div>
      ))}
    </div>
  );
}

export interface ShopAppProps {
  /** The theme someone outside the shop holds (the demo card); the shop keeps its own when it is not given. */
  theme?: "light" | "dark";
  /** Told when the shopper switches the theme themselves. */
  onTheme?: (theme: "light" | "dark") => void;
  /** Whether the tab is the shop's own, so its title and icon are the studio's; the demo keeps the page's. */
  ownTab?: boolean;
}

export default function ShopApp({ theme: held, onTheme, ownTab = true }: ShopAppProps = {}) {
  // The screen the address names, or the surface's gate in its place.
  const view = useShop(drawnView);
  const loading = useShop((s) => s.loading);
  const studio = useShop((s) => s.catalogue?.studio ?? null);
  const servedLook = useShop(servedLookWorn);
  const [own, setOwn] = useState(initialTheme);
  const theme = held ?? own;
  const look = useMemo(
    () => ({
      theme,
      setTheme: (next: "light" | "dark") => {
        setOwn(next);
        onTheme?.(next);
      },
      ownTab,
    }),
    [theme, onTheme, ownTab],
  );
  const main = useRef<HTMLElement>(null);

  // The built-in look the shop wears (the studio's, or the one the served config names for this load): its sheet
  // loaded, and named on the page for its tokens and rules.
  const lookId = lookOf(studio?.look, servedLook);
  useEffect(() => {
    document.documentElement.setAttribute("data-look", lookId);
    void lookFor(lookId).sheet?.();
  }, [lookId]);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    try {
      localStorage.setItem(THEME_SLOT(), theme);
    } catch {
      // not remembered, still shown
    }
  }, [theme]);

  useEffect(() => {
    const url = attachShopUrl(openPlace);
    openPlace(url.current());
    onShopNavigate((next, code) => url.push({ view: next, code }));
    void loadShop().then(() => loadPages());
    // The owner's pages are asked again when the tab is shown again: one switched off drops out of the nav.
    const stopPages = onVisibleAgain(() => void loadPages());
    return () => {
      stopPages();
      onShopNavigate(null);
      url.detach();
    };
  }, []);

  // The studio's own look (Maker Shop › Settings): its colours and typeface, and the tab's title and icon. A worn
  // skin's grounds are what the owner's accent is held to.
  // A skin package's grounds when it wears one, else the built-in look's (Workshop's are brand.ts's own).
  const skinTokens = useLoadedSkin()?.tokens ?? null;
  const grounds = skinTokens ?? lookFor(lookId).grounds ?? null;
  useEffect(() => applyBrand(studio, { tab: ownTab, look: lookId, ...(grounds === null ? {} : { skin: grounds }) }), [studio, ownTab, grounds, lookId]);

  // Each screen the shopper is shown, and each piece they look at, told to Adminium once a change (Visitors).
  useCountedVisits();

  // A new screen starts at its top, with the reader's place at its heading.
  useEffect(() => {
    window.scrollTo?.(0, 0);
  }, [view]);

  return (
    <LookContext.Provider value={look}>
      <ShopSkin view={view}>
        <div className="sh-app">
          <PreviewBanner />
          <AnnouncementPoint />
          <HeaderPoint />

          {/* The review mail's page draws its own `<main id="main">` (the reviews module's): one main, where the skip link points. */}
          {view === "review" && loading === "ok" ? (
            <div className="sh-main">
              <div className="sh-page">
                <Screen view={view} home={sectionsOn(studio)} />
              </div>
            </div>
          ) : (
            <main ref={main} id="main" className="sh-main">
              {/* On a rules screen the main content keeps the shop's own text faces, whatever a skin's. */}
              <div className="sh-page" {...(isRulesScreen(view) ? { "data-kit-rules-main": "" } : {})}>
                {loading === "loading" ? <Loading /> : loading === "failed" ? <Failed /> : <Screen view={view} home={sectionsOn(studio)} />}
              </div>
            </main>
          )}

          <FooterPoint />
          <LegalBand />

          <LimitSheet />
          <Toasts />
          {/* The visit banner, the server's own words: outside every slot, so no skin reaches it. */}
          <ShopVisitBanner />
        </div>
      </ShopSkin>
    </LookContext.Provider>
  );
}
