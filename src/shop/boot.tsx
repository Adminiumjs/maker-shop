/**
 * The shop's start: find the Adminium it talks to, open its door, and draw
 * the shop. A build with nowhere to reach says so and stops; it never shows
 * invented rows.
 */
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import "./shop.css";

import { I18nProvider, preloadChangedWords } from "../i18n/index.tsx";
import { AdminiumShop } from "./door.ts";
import { readShop, resolveShop } from "./served.ts";
import ShopApp from "./ShopApp.tsx";
import { bootSkin } from "./skin/kit.tsx";
import { useShop } from "./store.ts";
import { startPreview } from "./preview.tsx";

/** The origin of the Adminium the shop talks to, where its studio is served. */
function originOf(url: string): string {
  try {
    return new URL(url, window.location.href).origin;
  } catch {
    return window.location.origin;
  }
}

function notConnected(mount: HTMLElement): void {
  mount.innerHTML = "";
  const box = document.createElement("div");
  box.setAttribute("role", "alert");
  box.className = "sh-unconnected";
  const h = document.createElement("h1");
  h.textContent = "This shop is not connected";
  const p = document.createElement("p");
  p.textContent = "It needs a key bound to it in Adminium (or VITE_ADMINIUM_PUBLISHABLE_KEY and VITE_ADMINIUM_API_BASE_URL baked into a build of its own).";
  box.append(h, p);
  mount.append(box);
}

function draw(mount: HTMLElement): void {
  createRoot(mount).render(
    <StrictMode>
      <I18nProvider>
        <ShopApp />
      </I18nProvider>
    </StrictMode>,
  );
}

export async function bootShop(mount: HTMLElement): Promise<void> {
  const served = await readShop();
  if (served === null) {
    notConnected(mount);
    return;
  }
  // The words people changed in Adminium for the language the page opens in, before the first frame (none asked when
  // the config names no folder).
  await preloadChangedWords();
  // Adminium closed this surface (its key was taken back, or its domain names a surface that is gone): the shop
  // says so to the shopper, in their language, with nothing else to read.
  if (served === "closed") {
    useShop.setState({ gate: "closed", loading: "ok" });
    draw(mount);
    return;
  }
  useShop.setState({ port: new AdminiumShop(served) });
  // A tab the studio's Look screen opened as its preview takes the unsaved look from it, and only from it.
  startPreview([window.location.origin, originOf(served.baseUrl)]);
  // The install's own look, when it has one: loaded within the kit's budget or not at all, before the first paint.
  await bootSkin(served.skin, async () => (await resolveShop())?.skin ?? null);
  draw(mount);
}
