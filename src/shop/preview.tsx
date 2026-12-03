/**
 * The shop as the owner's Look preview: the unsaved look over the live shop,
 * in a tab the studio's Look screen opened, marked "Preview: not live". How
 * the values get here and why a shopper never sees them: `theme/preview.ts`.
 */
import { previewNonceOf as nonceOf, startPreview as startKitPreview, type PreviewTab, type PreviewWindow } from "@adminiumjs/skin-kit/preview";
import { Eye } from "lucide-react";

import { useT } from "../i18n/index.tsx";
import { LOOK_PREVIEW } from "../theme/preview.ts";
import type { Studio } from "./port.ts";
import { previewedStudio, withPreview } from "./previewed.ts";
import { useShop } from "./store.ts";

export type { PreviewWindow };

/** The fragment as the page opened: the shop's own moves rewrite the address, and the preview must outlive them. */
const OPENED_WITH = typeof window === "undefined" ? "" : window.location.hash;

/** The preview's one-time number, from the fragment the tab was opened with; null for any other address. */
export function previewNonceOf(hash: string = OPENED_WITH): string | null {
  return nonceOf(hash);
}

let tab: PreviewTab | null = null;

/**
 * Listen for the studio's values, when this tab is a preview the studio opened: only from the window that opened it,
 * only from an origin given (the shop's own, and the Adminium it talks to), only with the tab's number (the kit's
 * handshake). Gives back what stops listening.
 */
export function startPreview(origins: readonly string[], win: PreviewWindow = window as unknown as PreviewWindow, hash: string = OPENED_WITH): () => void {
  const nonce = previewNonceOf(hash);
  if (nonce === null) return () => {};
  const started = startKitPreview(
    LOOK_PREVIEW,
    {
      origins,
      onValues: (values) => showPreview(nonce, previewedStudio(values)),
      onSaved: (ok) => useShop.setState((s) => (s.preview === null ? {} : { preview: { ...s.preview, state: ok ? "live" : "failed" } })),
    },
    win,
    hash,
  );
  if (started === null) return () => {};
  tab = started;
  return () => {
    tab = null;
    started.stop();
  };
}

function showPreview(nonce: string, studio: Partial<Studio>): void {
  useShop.setState((s) => ({ preview: { nonce, studio, state: "shown" }, catalogue: s.catalogue === null ? null : withPreview(s.catalogue, studio) }));
}

/** "Make it live": the studio saves the values as its own button does, and says so. */
export function askMakeLive(): void {
  if (tab === null) return;
  useShop.setState((s) => (s.preview === null ? {} : { preview: { ...s.preview, state: "saving" } }));
  tab.askLive();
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
