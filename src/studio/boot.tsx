/**
 * The staff build's start: the studio served by Adminium at
 * `/apps/maker/staff/`, riding the signed-in person's session.
 *
 * It reads the staff `surface-config.json` (who is signed in, the tables'
 * real names, the studio's zone and money and settings, the add-ons on),
 * opens the door over the session, reads the rows, and draws the studio.
 * Nobody signed in goes to Adminium's sign-in and comes back. Every screen's
 * address is kept in step with the URL, and, inside the dashboard, with the
 * host's sidebar, theme and language.
 */
import { connectToHost } from "@adminiumjs/app-kit/embed";
import { createSessionTransport } from "@adminiumjs/app-kit/staff";
import { attachUrlSync, surfaceBase } from "@adminiumjs/app-kit/url";
import { PaidLabelSlot } from "../add-ons/paid-label.tsx";
import { StrictMode, useEffect } from "react";
import { createRoot } from "react-dom/client";

import "../styles/tokens.css";
import "../styles/base.css";
import "./studio.css";
import "./making.css";

import { I18nProvider, preloadChangedWords, useI18n } from "../i18n/index.tsx";
import { resolveLocale } from "../i18n/locales.ts";
import { AdminiumStudio } from "./adminiumStudio.ts";
import { reload, StudioProvider, type StudioEnv } from "./env.tsx";
import { STUDIO_NAV, STUDIO_PLACES, APP_KEY, signInAfterSignOut } from "./nav.ts";
import { drawLettering } from "./picture.ts";
import { currentView, go, useStudio } from "./store.ts";
import { StudioApp } from "./StudioApp.tsx";
import { loadStaffConfig } from "./transport/staffConnection.ts";

/** The host's language, as the dashboard last said it; null until it says. */
let hostLocale: string | null = null;
const localeListeners = new Set<() => void>();

function HostLocale() {
  const { setLocale } = useI18n();
  useEffect(() => {
    const apply = () => {
      if (hostLocale !== null) setLocale(resolveLocale([hostLocale]));
    };
    apply();
    localeListeners.add(apply);
    return () => void localeListeners.delete(apply);
  }, [setLocale]);
  return null;
}

/** A failure before anything could be drawn: said plainly, in a box that needs nothing else to work. */
function fail(mount: HTMLElement, message: string): void {
  const box = document.createElement("div");
  box.setAttribute("role", "alert");
  box.className = "st-failed";
  box.textContent = message;
  mount.replaceChildren(box);
}

export async function bootStudio(mount: HTMLElement): Promise<void> {
  const cfg = await loadStaffConfig();
  if (cfg === null) {
    fail(mount, "This Adminium did not answer the studio's configuration. It may be older than this app, or the app is not installed.");
    return;
  }
  if (cfg.user === null || cfg.csrfToken === null) {
    window.location.assign(`/login?next=${encodeURIComponent(window.location.pathname)}`);
    return;
  }
  if (cfg.appName !== null) document.title = cfg.appName;
  const transport = createSessionTransport({
    tableOfRef: cfg.tables,
    connectionId: cfg.connectionId ?? undefined,
    installId: cfg.installId,
    staff: { csrfToken: cfg.csrfToken, timezone: cfg.timezone, timezoneSource: cfg.timezoneSource, serverTimezone: cfg.serverTimezone, currency: cfg.currency },
    refreshToken: async () => (await loadStaffConfig())?.csrfToken ?? null,
  });
  const said = cfg.now === undefined || cfg.now === null ? Number.NaN : Date.parse(cfg.now);
  const door = new AdminiumStudio(transport, cfg, { skew: Number.isNaN(said) ? 0 : said - Date.now() });
  // A move can be refused over a paid label from any screen, and the question comes from the add-on.
  void door.addOnRegistry().catch(() => undefined);
  const env: StudioEnv = {
    door,
    draw: drawLettering,
    // Signed out, the next person signs in to the studio's own address, never to the screen this person was on.
    leave: () => window.location.assign(signInAfterSignOut(surfaceBase(window.location.pathname, import.meta.env.BASE_URL))),
  };

  // The address and the screen in step; inside the dashboard, its sidebar too.
  let bridge: { navigated: (path: string) => void } | null = null;
  const sync = attachUrlSync({ nav: [...STUDIO_NAV, ...STUDIO_PLACES], side: "staff", bakedBase: import.meta.env.BASE_URL, go: (view) => go(view), current: currentView, onPath: (path) => bridge?.navigated(path) });
  bridge = await connectToHost(APP_KEY, "staff", sync.path(), {
    onTheme: (theme) => useStudio.setState({ theme }),
    onLocale: (locale) => {
      hostLocale = locale;
      for (const listener of localeListeners) listener();
    },
    onPath: (path) => sync.applyPath(path),
  });
  useStudio.subscribe(sync.reflect);

  // The words people changed in Adminium for the language the page opens in, before the first frame (none asked when
  // the config names no folder).
  await preloadChangedWords();
  createRoot(mount).render(
    <StrictMode>
      <I18nProvider>
        <HostLocale />
        <PaidLabelSlot />
        <StudioProvider env={env}>
          <StudioApp />
        </StudioProvider>
      </I18nProvider>
    </StrictMode>,
  );
  await reload(door);
}
