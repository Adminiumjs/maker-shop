/**
 * The checkout's legal lines (after the Online Shop's). Product research, not legal advice
 * (`workplan/83-research/D-outside.md`).
 *
 *   - At its start (§ 312j(1) BGB): where the studio delivers and how one can
 *     pay, from its own country and the countries it lists, and the way it
 *     takes money now (online, or the invoice it sends).
 *   - Directly above the order button (§ 312j(2)): the order's main points
 *     (each piece and how many, the post, the total), the legal-guarantee box
 *     while the EU parts are on (labelled as a translation where the language
 *     is not an official EU one) with the EU's own notice in it, what a piece
 *     made with the buyer's words means for cancelling it, and the links to the terms, privacy and
 *     withdrawal pages. No acceptance tick: the button is the acceptance (CD2).
 *   - The button's own words (§ 312j(3)): "zahlungspflichtig bestellen",
 *     "Order and pay" (`legal.orderButton`), whatever the way to pay.
 *
 * Every figure is the dry run's, as Adminium priced it.
 */
import { CreditCard, Truck } from "lucide-react";

import "../legal.css";

import { useI18n, type MessageKey } from "../../i18n/index.tsx";
import { guarantee } from "../../i18n/kit.ts";
import { hrefOf } from "../route.ts";
import { countryName, count, listOf, money } from "../format.ts";
import { Mono } from "../parts.tsx";
import { useShop, type ShopView } from "../store.ts";
import { GuaranteeNotice } from "../GuaranteeNotice.tsx";
import { VatInTotal } from "../Vat.tsx";
import { ContractStepsFold } from "./ContractSteps.tsx";
import { rich } from "../words.tsx";

/** P4 D: where the studio delivers and how one can pay, at the start of the checkout. */
export function CheckoutStartLines({ online }: { online: boolean }) {
  const { t, locale } = useI18n();
  const catalogue = useShop((s) => s.catalogue);
  if (catalogue === null) return null;
  const home = catalogue.studio.homeCountry ?? null;
  const codes = home === null ? [] : [...new Set([home, ...catalogue.abroad.map((one) => one.country)])];
  const names = codes.map((code) => countryName(code, locale)).sort((a, b) => a.localeCompare(b, locale));
  return (
    <div className="lg-co-start" data-legal="start">
      <p>
        <Truck size={16} aria-hidden="true" />
        <span>
          <strong>{t("legal.co.delivers")}</strong> <span className="lg-co-say">{names.length === 0 ? t("legal.co.byPost") : t("legal.co.countries", { countries: listOf(names, locale) })}</span>
        </span>
      </p>
      <p>
        <CreditCard size={16} aria-hidden="true" />
        <span>
          <strong>{t("legal.co.pays")}</strong> <span className="lg-co-say">{t(online ? "legal.co.payOnline" : "legal.co.payInvoice")}</span>
        </span>
      </p>
    </div>
  );
}

/** The legal-guarantee box, while the EU parts are on (`../../legal/texts.ts` has its words and why). */
export function GuaranteeBox() {
  const { locale, legal } = useI18n();
  const g = guarantee(locale, legal);
  return (
    <div className="lg-guarantee" role="note" aria-labelledby="lg-guarantee-h" data-legal="guarantee">
      <span className="lg-guarantee-mark" aria-hidden="true">
        EU
      </span>
      <div className="lg-guarantee-body">
        {g.translation !== null && <span className="lg-tag">{g.translation}</span>}
        <h3 id="lg-guarantee-h">{g.title}</h3>
        {g.paras.map((p, i) => (
          <p key={i}>{p}</p>
        ))}
        {/* The EU's own notice, which the words above don't replace. */}
        <GuaranteeNotice picture />
      </div>
    </div>
  );
}

/** A link to a legal page, in a new tab: the order in progress stays as it is. */
function PageLink({ view, label }: { view: ShopView; label: MessageKey }) {
  const { t } = useI18n();
  return (
    <a href={hrefOf({ view, code: null })} target="_blank" rel="noopener">
      {t(label)}
    </a>
  );
}

/** P4 E: above the order button, how the contract is made (folded, owner 2026-12-04); then directly above it the main points, the guarantee (EU), and the pages it accepts. */
export function BeforeOrder() {
  const { t, locale } = useI18n();
  const euOn = useShop((s) => s.catalogue?.studio.euOn === true);
  const currency = useShop((s) => s.config.currency);
  const figures = useShop((s) => s.basketQuote?.figures ?? null);
  const m = (value: unknown) => money(value, currency, locale);
  const lines = figures?.lines ?? [];
  // The basket's lines, in the same order: which of them carry the buyer's own words or design.
  const basket = useShop((s) => s.basket);
  const ownWords = (i: number) => basket[i] !== undefined && ((basket[i]!.lettering ?? "") !== "" || basket[i]!.design !== null);
  return (
    <div className="lg-before" data-legal="before-order">
      <ContractStepsFold />
      <section className="lg-points" aria-labelledby="lg-points-h">
        <h3 id="lg-points-h">{t("legal.co.points")}</h3>
        <ul>
          {lines.map((line, i) => (
            <li key={i}>
              <span>{rich(t, "legal.co.line", { name: String(line["product_name"] ?? ""), qty: <Mono>{count(Number(line["qty"] ?? 0), locale)}</Mono> })}
                {/* A main point of a piece made with them, and of that piece only. */}
                {euOn && ownWords(i) && <span className="lg-points-note" data-legal="made-to-design">{t("legal.madeToDesign")}</span>}
              </span>
              <Mono>{m(line["line_total"])}</Mono>
            </li>
          ))}
          {figures !== null && (
            <li>
              <span>{t("legal.co.delivery")}</span>
              <Mono>{m(figures.order["postage"])}</Mono>
            </li>
          )}
          {figures !== null && (
            <li className="lg-points-total">
              <span>{t("legal.co.total")}</span>
              <Mono>{m(figures.order["total"])}</Mono>
            </li>
          )}
        </ul>
        <VatInTotal order={figures?.order ?? null} currency={currency} />
      </section>
      {euOn && <GuaranteeBox />}
      <p className="lg-accept">
        {euOn
          ? rich(t, "legal.co.acceptEu", { terms: <PageLink view="terms" label="legal.co.terms" />, privacy: <PageLink view="privacy" label="legal.co.privacy" />, withdrawal: <PageLink view="withdrawalInfo" label="legal.co.withdrawal" /> })
          : rich(t, "legal.co.accept", { terms: <PageLink view="terms" label="legal.co.terms" />, privacy: <PageLink view="privacy" label="legal.co.privacy" /> })}
      </p>
    </div>
  );
}
