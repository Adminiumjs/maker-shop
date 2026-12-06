/**
 * "HOW YOUR CONTRACT IS MADE" (legal-kit's `contractSteps`, kind `order`; § 312i(1) Nr. 2 BGB with Art. 246c EGBGB):
 * folded to its title above the order's main points and their total, and open on the terms page after the studio's
 * own terms (owner ruling 2026-12-04). The words are the kit's, locked like the button's; the shop gives facts only,
 * and nothing it cannot stand behind. Product research, not legal advice.
 *
 * The facts: the kit's own steps for an order (choose, give the details, check the summary), then the press in the
 * button's own words; the studio keeps every order (`stored`); an order's confirmation e-mail carries its terms (its
 * legal texts version, `mustCarry`), and every order gives an e-mail address, so the e-mail is said and is the last
 * step; the shop speaks each customer's own of the eight languages; no code of conduct.
 *
 * It is the shop's own block, drawn outside every skin slot like the rest of the legal lines.
 */
import { contractSteps, localeOf, type ContractSteps } from "@adminiumjs/legal-kit";
import { useId } from "react";

import { useI18n } from "../../i18n/index.tsx";
import { LOCALES } from "../../i18n/locales.ts";
import { LegalBlocks } from "../../legal/render.tsx";

/** The languages a contract can be made in: every one the shop speaks. */
export const CONTRACT_LANGUAGES = Object.keys(LOCALES);

/** The block for an order, in the reader's language. */
export function orderSteps(locale: string): ContractSteps {
  return contractSteps("order", localeOf(locale), { stored: true, email: true, languages: CONTRACT_LANGUAGES.map((tag) => localeOf(tag)), codes: [] });
}

/** Open, its title a heading of its own: the terms page, after the studio's own terms. */
export function ContractStepsBlock() {
  const { locale } = useI18n();
  const steps = orderSteps(locale);
  const id = useId();
  return (
    <section className="lg-steps" data-legal="contract-steps" aria-labelledby={id}>
      <h2 id={id} className="lg-steps-h">
        {steps.title}
      </h2>
      <LegalBlocks blocks={steps.blocks} />
    </section>
  );
}

/** Folded to its title above the order's main points and total, opened with one press. */
export function ContractStepsFold() {
  const { locale } = useI18n();
  const steps = orderSteps(locale);
  return (
    <details className="lg-steps lg-steps--fold" data-legal="contract-steps">
      <summary className="lg-steps-sum">{steps.title}</summary>
      <div className="lg-steps-body">
        <LegalBlocks blocks={steps.blocks} />
      </div>
    </details>
  );
}
