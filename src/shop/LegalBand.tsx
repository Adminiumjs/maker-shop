/**
 * THE LEGAL BAND: the studio's legal pages and "Cancel a contract", on every
 * screen, outside every slot.
 *
 * The legal notice, the terms, privacy, the withdrawal information (EU) and
 * shipping and payment (the postage page), and apart from them the
 * withdrawal button "Cancel a contract" (EU; § 356a BGB, "Vertrag
 * widerrufen"), which needs no sign-in. "Visit counting" sits beside the
 * links wherever the server counts something here (Adminium 0.3.98). Drawn after the footer on every
 * screen, the checkout included. It is the shop's own and never a slot, so
 * no skin reaches it (A1 cuts the slots round it; the kit's scan checks it is
 * there and seen, `[data-kit-band]`). "Your legal guarantee rights" opens the
 * EU's own notice (EU; `GuaranteeNotice`). Product research, not legal advice.
 */
import { FileX } from "lucide-react";

import "./legal.css";

import { useI18n, type MessageKey } from "../i18n/index.tsx";
import { GuaranteeNotice } from "./GuaranteeNotice.tsx";
import { goView, useShop, type ShopView } from "./store.ts";
import { ShopVisitLink } from "./Visits.tsx";

/** The band's links, in P4's order; `eu` ones only while the shop's EU parts are on. */
const LINKS: { view: ShopView; label: MessageKey; eu?: true }[] = [
  { view: "legalNotice", label: "legal.band.legalNotice" },
  { view: "terms", label: "legal.band.terms" },
  { view: "privacy", label: "legal.band.privacy" },
  { view: "withdrawalInfo", label: "legal.band.withdrawal", eu: true },
  { view: "postage", label: "legal.band.shipping" },
];

export function LegalBand() {
  const { t } = useI18n();
  const euOn = useShop((s) => s.catalogue?.studio.euOn === true);
  const here = useShop((s) => s.view);
  // A shop Adminium closed without a key to read anything by has no legal texts to link to: only its "closed".
  const nothing = useShop((s) => s.gate !== null && s.catalogue === null);
  if (nothing) return null;
  return (
    <nav className="lg-band" data-kit-band="" data-noprint="" aria-label={t("legal.band.label")}>
      <div className="lg-band-row">
        {LINKS.filter((l) => l.eu !== true || euOn).map((l) => (
          <button key={l.view} type="button" className="lg-band-link" aria-current={here === l.view ? "page" : undefined} onClick={() => goView(l.view)}>
            {t(l.label)}
          </button>
        ))}
        <GuaranteeNotice className="lg-band-link" />
        {/* "Visit counting" (Adminium 0.3.98): drawn only where the server says something is counted here. */}
        <ShopVisitLink className="lg-band-link" />
        {euOn && (
          <button type="button" className="lg-band-cancel" data-band-cancel="" aria-current={here === "withdraw" ? "page" : undefined} onClick={() => goView("withdraw")}>
            <FileX size={14} aria-hidden="true" />
            {t("legal.band.cancel")}
          </button>
        )}
      </div>
    </nav>
  );
}
