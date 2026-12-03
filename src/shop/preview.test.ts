/**
 * A SHOP TAB TAKES A LOOK PREVIEW ONLY FROM THE STUDIO THAT OPENED IT.
 *
 * Only with the fragment's one-time number, only from its opener, only from an
 * origin it trusts, only values of the known shape; a shopper's tab (no
 * opener) asks nothing and shows nothing. The values are read as a saved row
 * is, so a preview can draw nothing a saved look could not. The handshake is
 * the skin kit's; these hold Maker's use of it.
 */
import { afterEach, describe, expect, it } from "vitest";

import { readPreviewMessage as readKit } from "@adminiumjs/skin-kit/preview";

import { LOOK_PREVIEW } from "../theme/preview.ts";
import { previewNonceOf, startPreview, type PreviewWindow } from "./preview.tsx";
import { previewedStudio } from "./previewed.ts";
import { resetShop, useShop } from "./store.ts";

const NONCE = "a".repeat(32);
const VALUES = { settings: { look: "poster", page_bg: "#fff7ed", heading_face: "bricolage", announcement_text: "Winter kiln", announcement_shown: true }, lists: { lookSections: [], footerLinks: [{ label: "Instagram", url: "https://instagram.com/birchrow", position: 1 }], navPages: [] } };
const readPreviewMessage = (data: unknown) => readKit(data, LOOK_PREVIEW);

function fakeWindow(opener: boolean) {
  const sent: { message: unknown; origin: string }[] = [];
  let listener: ((event: MessageEvent) => void) | null = null;
  const openerWin = { postMessage: (message: unknown, origin: string) => sent.push({ message, origin }) };
  const win: PreviewWindow = {
    location: { hash: `#look-preview=${NONCE}` },
    opener: opener ? openerWin : null,
    addEventListener: (_type, l) => (listener = l),
    removeEventListener: () => (listener = null),
  };
  const deliver = (data: unknown, origin: string, source: unknown = openerWin) => listener?.({ data, origin, source } as MessageEvent);
  return { win, sent, deliver, openerWin };
}

afterEach(() => resetShop(null));

describe("the preview tab", () => {
  it("is only a tab opened with the fragment's number", () => {
    expect(previewNonceOf(`#look-preview=${NONCE}`)).toBe(NONCE);
    expect(previewNonceOf("#look-preview=short")).toBeNull();
    expect(previewNonceOf("")).toBeNull();
  });

  it("asks nothing and shows nothing in a shopper's tab, which has no opener", () => {
    const { win, sent } = fakeWindow(false);
    startPreview(["https://shop.example"], win, win.location.hash)();
    expect(sent).toEqual([]);
    expect(useShop.getState().preview).toBeNull();
  });

  it("asks its opener at the trusted origins only, and takes the values only from it, there, with its number", () => {
    const { win, sent, deliver } = fakeWindow(true);
    const stop = startPreview(["https://shop.example", "javascript:x", "https://shop.example"], win, win.location.hash);
    expect(sent).toEqual([{ message: { kind: "maker-look-preview-ready", nonce: NONCE }, origin: "https://shop.example" }]);
    deliver({ kind: "maker-look-preview", nonce: NONCE, values: VALUES }, "https://evil.example");
    deliver({ kind: "maker-look-preview", nonce: NONCE, values: VALUES }, "https://shop.example", {});
    deliver({ kind: "maker-look-preview", nonce: "b".repeat(32), values: VALUES }, "https://shop.example");
    deliver({ kind: "maker-look-preview", nonce: NONCE, values: { ...VALUES, settings: { look: { evil: true } } } }, "https://shop.example");
    expect(useShop.getState().preview).toBeNull();
    deliver({ kind: "maker-look-preview", nonce: NONCE, values: VALUES }, "https://shop.example");
    const preview = useShop.getState().preview!;
    expect(preview.state).toBe("shown");
    expect(preview.studio.look).toBe("poster");
    expect(preview.studio.theme?.bg).toBe("#fff7ed");
    stop();
  });

  it("reads the values as a saved row is read", () => {
    const studio = previewedStudio({ ...VALUES, lists: { ...VALUES.lists, footerLinks: [{ label: "Bad", url: "javascript:x", position: 1 }], navPages: [{ page: "../x", in_nav: true, in_footer: true, position: 1 }] } });
    expect(studio.navPages).toEqual([]);
    expect(studio.home?.announcement).toBe("Winter kiln");
    // A link is kept as typed here and checked where it is drawn (`footerLines`), as a saved one is.
    expect(studio.footer?.links).toEqual([{ label: "Bad", url: "javascript:x" }]);
  });

  it("reads a message strictly", () => {
    expect(readPreviewMessage({ kind: "maker-look-preview", nonce: NONCE, values: { ...VALUES, extra: 1 } })).not.toBeNull();
    expect(readPreviewMessage({ kind: "maker-look-preview", nonce: NONCE, values: { ...VALUES, lists: { ...VALUES.lists, navPages: [{ page: { a: 1 } }] } } })).toBeNull();
    // The lists the studio wrote beside the settings before the kit's handshake are read too.
    expect(readPreviewMessage({ kind: "maker-look-preview", nonce: NONCE, values: { settings: VALUES.settings, ...VALUES.lists } })).toEqual({ kind: "values", nonce: NONCE, values: VALUES });
    expect(readPreviewMessage({ kind: "maker-look-preview", nonce: NONCE, values: { ...VALUES, settings: { page_bg: "x".repeat(3000) } } })).toBeNull();
    expect(readPreviewMessage({ kind: "something-else", nonce: NONCE })).toBeNull();
    expect(readPreviewMessage("maker-look-preview")).toBeNull();
  });
});
