// @vitest-environment jsdom
/**
 * A LOOK THE SERVED CONFIG NAMES (a preview server's `look`).
 *
 *  - `surface-config.json`'s `look` is read only when it names one of the
 *    shop's built-in looks; an unknown id, a non-string or an empty string is
 *    none, and the studio's choice stays.
 *  - The page wears the named look for this load, over the studio's choice:
 *    each look's id on <html>, its drawings in the slots.
 *  - Nothing of it is kept: no setting is written, nothing is put in the
 *    browser's storage, and the studio's own choice is untouched.
 *  - In the Look screen's preview tab the owner's unsaved look wins over it.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { I18nProvider } from "../i18n/index.tsx";
import { LOOK_IDS, type LookId } from "../theme/looks.ts";
import { resetAfter } from "./after.ts";
import { AdminiumShop } from "./door.ts";
import { lookOf } from "./looks/index.ts";
import { withPreview } from "./previewed.ts";
import { readShop, servedLookOf } from "./served.ts";
import ShopApp from "./ShopApp.tsx";
import { resetShop, useShop } from "./store.ts";
import { fakePort, sampleCatalogue } from "./testing.ts";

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

const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } });
const config = (doc: Record<string, unknown>) =>
  readShop({ hosted: true, base: "/apps/maker/customer/", baked: {}, fetchImpl: async () => json({ baseUrl: "https://shop.example.test", publishableKey: "pk", ...doc }) });

describe("the config's look", () => {
  it("is read when it names one of the shop's looks, by its id as the studio stores it", async () => {
    for (const id of LOOK_IDS) {
      expect(servedLookOf(id)).toBe(id);
      const served = await config({ look: id });
      expect(served !== null && served !== "closed" && served.look, id).toBe(id);
      expect(served !== null && served !== "closed" && new AdminiumShop(served).look(), id).toBe(id);
    }
  });

  it("is none for an unknown id, a non-string or an empty string", async () => {
    for (const bad of ["brutal", "Soft", "", " soft", 3, true, null, ["soft"], { id: "soft" }]) {
      expect(servedLookOf(bad), JSON.stringify(bad)).toBeNull();
      const served = await config({ look: bad });
      expect(served !== null && served !== "closed" && served.look, JSON.stringify(bad)).toBeUndefined();
      expect(served !== null && served !== "closed" && new AdminiumShop(served).look(), JSON.stringify(bad)).toBeNull();
    }
    const none = await config({});
    expect(none !== null && none !== "closed" && new AdminiumShop(none).look()).toBeNull();
  });

  it("is worn over the studio's choice; an id the shop has no look for is passed over", () => {
    expect(lookOf("soft", "poster", "")).toBe("poster");
    expect(lookOf(null, "editorial", "")).toBe("editorial");
    expect(lookOf("soft", "brutal", "")).toBe("soft");
    expect(lookOf("soft", "", "")).toBe("soft");
    expect(lookOf("soft", null, "")).toBe("soft");
  });
});

let host: HTMLElement | undefined;
let root: Root | null = null;

async function settle(): Promise<void> {
  for (let i = 0; i < 5; i++) await act(async () => vi.advanceTimersByTimeAsync(0));
}

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  window.scrollTo = () => {};
  resetAfter(null);
  localStorage.clear();
  sessionStorage.clear();
  document.documentElement.removeAttribute("data-look");
});

afterEach(() => {
  act(() => root?.unmount());
  root = null;
  host?.remove();
  vi.useRealTimers();
  localStorage.clear();
  sessionStorage.clear();
});

/** The shop drawn with the studio's chosen look, and the look the served config names (null: none). */
async function open(chosen: LookId, served: string | null) {
  const catalogue = sampleCatalogue();
  catalogue.studio = { ...catalogue.studio, look: chosen };
  const port = fakePort(catalogue);
  port.look = () => served;
  resetShop(port);
  window.history.replaceState(null, "", "/");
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
  return port;
}

const worn = () => document.documentElement.getAttribute("data-look");

describe("the shop, given a look by the served config", () => {
  for (const id of LOOK_IDS) {
    it(`wears ${id} for this load, over the studio's choice`, async () => {
      const chosen = LOOK_IDS.find((other) => other !== id)!;
      await open(chosen, id);
      expect(useShop.getState().catalogue?.studio.look).toBe(chosen);
      expect(worn()).toBe(id);
    });
  }

  it("keeps the studio's choice for an id it has no look for", async () => {
    await open("editorial", "brutal");
    expect(worn()).toBe("editorial");
  });

  it("keeps nothing of it: no write, nothing in the browser's storage, the studio's choice as it was", async () => {
    const port = await open("soft", "poster");
    expect(worn()).toBe("poster");
    const kept = (store: Storage) => Array.from({ length: store.length }, (_, i) => `${store.key(i)}=${store.getItem(store.key(i)!)}`);
    expect([...kept(localStorage), ...kept(sessionStorage)].filter((entry) => entry.includes("poster"))).toEqual([]);
    expect(port.calls.filter((c) => c.call === "place")).toEqual([]);
    expect(useShop.getState().catalogue?.studio.look).toBe("soft");

    // The next load without it wears the studio's choice again.
    act(() => root?.unmount());
    host?.remove();
    await open("soft", null);
    expect(worn()).toBe("soft");
  });

  it("gives way, in the Look screen's preview tab, to the owner's unsaved look", async () => {
    await open("soft", "poster");
    expect(worn()).toBe("poster");
    // What the preview tab does with the owner's draft (preview.tsx): its fields over the live studio.
    act(() => useShop.setState((s) => ({ preview: { nonce: "n", studio: { look: "editorial" }, state: "shown" }, catalogue: s.catalogue === null ? null : withPreview(s.catalogue, { look: "editorial" }) })));
    await settle();
    expect(worn()).toBe("editorial");
    // A draft that leaves the look alone keeps the served one.
    act(() => useShop.setState((s) => ({ preview: { nonce: "n", studio: {}, state: "shown" }, catalogue: s.catalogue === null ? null : withPreview(s.catalogue, { look: "soft" }) })));
    await settle();
    expect(worn()).toBe("poster");
  });
});
