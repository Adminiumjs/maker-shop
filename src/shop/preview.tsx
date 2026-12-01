/**
 * The shop as the owner's Look preview: the unsaved look over the live shop,
 * in a tab the studio's Look screen opened, marked "Preview: not live". How
 * the values get here and why a shopper never sees them: `theme/preview.ts`.
 */
import { Eye } from "lucide-react";

import { useT } from "../i18n/index.tsx";
import { PREVIEW_FRAGMENT, readPreviewMessage } from "../theme/preview.ts";
import type { Studio } from "./port.ts";
import { previewedStudio, withPreview } from "./previewed.ts";
import { useShop } from "./store.ts";

/** The fragment as the page opened: the shop's own moves rewrite the address, and the preview must outlive them. */
const OPENED_WITH = typeof window === "undefined" ? "" : window.location.hash;

/** The preview's one-time number, from the fragment the tab was opened with; null for any other address. */
export function previewNonceOf(hash: string = OPENED_WITH): string | null {
  return PREVIEW_FRAGMENT.exec(hash)?.[1] ?? null;
}

export interface PreviewWindow {
  location: { hash: string };
  opener: { postMessage(message: unknown, targetOrigin: string): void } | null;
  addEventListener(type: "message", listener: (event: MessageEvent) => void): void;
  removeEventListener(type: "message", listener: (event: MessageEvent) => void): void;
}

let asker: (() => void) | null = null;

/**
 * Listen for the studio's values, when this tab is a preview the studio opened: only from the window that opened it,
 * only from an origin given (the shop's own, and the Adminium it talks to), only with the tab's number. Gives back
 * what stops listening.
 */
export function startPreview(origins: readonly string[], win: PreviewWindow = window as unknown as PreviewWindow, hash: string = OPENED_WITH): () => void {
  const nonce = previewNonceOf(hash);
  const opener = win.opener;
  if (nonce === null || opener === null || opener === undefined) return () => {};
  const trusted = [...new Set(origins.filter((o) => /^https?:\/\/[^/]+$/.test(o)))];
  const onMessage = (event: MessageEvent) => {
    if (event.source !== (opener as unknown) || !trusted.includes(event.origin)) return;
    const message = readPreviewMessage(event.data);
    if (message === null || message.nonce !== nonce) return;
    if (message.kind === "maker-look-preview") showPreview(nonce, previewedStudio(message.values));
    else if (message.kind === "maker-look-preview-saved") useShop.setState((s) => (s.preview === null ? {} : { preview: { ...s.preview, state: message.ok ? "live" : "failed" } }));
  };
  win.addEventListener("message", onMessage);
  const ask = (kind: "maker-look-preview-ready" | "maker-look-preview-live") => {
    for (const origin of trusted) opener.postMessage({ kind, nonce }, origin);
  };
  asker = () => ask("maker-look-preview-live");
  ask("maker-look-preview-ready");
  return () => {
    asker = null;
    win.removeEventListener("message", onMessage);
  };
}

function showPreview(nonce: string, studio: Partial<Studio>): void {
  useShop.setState((s) => ({ preview: { nonce, studio, state: "shown" }, catalogue: s.catalogue === null ? null : withPreview(s.catalogue, studio) }));
}

/** "Make it live": the studio saves the values as its own button does, and says so. */
export function askMakeLive(): void {
  if (asker === null) return;
  useShop.setState((s) => (s.preview === null ? {} : { preview: { ...s.preview, state: "saving" } }));
  asker();
}

/** The band across the top of a preview: what it is, back to the studio, and "Make it live". */
export function PreviewBanner() {
  const t = useT();
  const preview = useShop((s) => s.preview);
  if (preview === null) return null;
  const line = preview.state === "live" ? t("look.preview.saved") : preview.state === "failed" ? t("look.preview.failed") : t("look.preview.line");
  return (
    <div className="sh-preview" role="status">
      <span className="sh-preview-badge">
        <Eye size={15} aria-hidden="true" />
        {t("look.preview.badge")}
      </span>
      <span className="sh-preview-line">{line}</span>
      <button type="button" className="sh-button sh-preview-btn" onClick={() => window.close()}>
        {t("look.preview.back")}
      </button>
      {preview.state !== "live" && (
        <button type="button" className="sh-button sh-button--accent sh-preview-btn" disabled={preview.state === "saving"} onClick={askMakeLive}>
          {t(preview.state === "saving" ? "look.preview.saving" : "look.preview.live")}
        </button>
      )}
    </div>
  );
}
