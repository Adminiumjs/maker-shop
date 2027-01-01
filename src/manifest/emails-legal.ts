/**
 * The e-mails' words for the legal duties, in the eight languages: the
 * receipt "Cancel a contract" sends, and what the order e-mails carry below
 * the order (the studio's terms, its withdrawal information, the EU's model
 * withdrawal form and the made-to-design line).
 *
 * Every word here is legal-kit's (`@adminiumjs/legal-kit`), the same in every
 * Adminium app: the receipt, the headings, the "keep this e-mail" line, the
 * EU's model form in each official wording, and the corrected made-to-design
 * line ("no right of withdrawal", § 312g(2) no. 1 BGB). Maker places them; it
 * never words them. The business they name is the install's own, as Adminium
 * keeps it (`{{legal.business.*}}`: the identity written in Studio › Legal
 * texts, else the studio's name, address and e-mail from its settings).
 *
 * Every legal text is the studio's own: nothing here is legal prose of the
 * app's. Product research, not legal advice.
 */
import { GUARANTEE_NOTICE, LEGAL_EMAIL_WORDS as KIT_WORDS, NO_WITHDRAWAL, noticeLanguageOf, noticeLink, type EmailForm } from "@adminiumjs/legal-kit";

import type { Tag } from "./labels.ts";
import type { Words } from "./emails.ts";

export type { EmailForm };

/** The outbox kinds whose words are here. */
export const LEGAL_KINDS = ["withdrawal-receipt"] as const;
export type LegalKind = (typeof LEGAL_KINDS)[number];

export interface LegalEmailWords {
  "withdrawal-receipt": Words;
  /** The receipt's rows: what was sent, as typed. */
  reference: string;
  name: string;
  orderNumber: string;
  cancelling: string;
  whichItems: string;
  received: string;
  whyWithdrawal: string;
  /** Under an order e-mail's heading while the EU parts are on: keep it. */
  keepIt: string;
  termsTitle: string;
  withdrawTitle: string;
  /** In place of a text the shop has not written yet. */
  notWritten: string;
  /** The model form, in this language's official wording (or a translation, which its first line says it is). */
  form: EmailForm;
  /** While the EU parts are on: a piece made to the shopper's design carries no right of withdrawal (§ 312g(2) no. 1 BGB). */
  madeToDesign: string;
  /** Under it, the app's own line: which pieces that is about, and that the others keep the right. */
  othersKeepIt: string;
  /** The EU's notice on the legal guarantee, by its name and its link. */
  guaranteeNotice: string;
}

/** The made-to-design line is the kit's; an order may hold other pieces too, so this says which ones it means. */
export const OTHERS_KEEP_IT: Record<Tag, string> = {
  "en-US": "That goes for the pieces made with your own words or design. For every other piece you keep the right to cancel.",
  "de-DE": "Das gilt für die Stücke, die mit Ihren eigenen Worten oder nach Ihrem Entwurf gefertigt werden. Für alle anderen Stücke haben Sie weiterhin ein Widerrufsrecht.",
  "fr-FR": "Cela vaut pour les pièces réalisées avec vos propres mots ou votre dessin. Pour toutes les autres, vous gardez votre droit de rétractation.",
  "da-DK": "Det gælder de stykker, der laves med dine egne ord eller dit eget design. For alle andre stykker har du stadig fortrydelsesret.",
  "cs-CZ": "Platí to u kousků vyrobených s vaším textem nebo podle vašeho návrhu. U všech ostatních máte právo odstoupit od smlouvy.",
  "ar-EG": "ينطبق ذلك على القطع المصنوعة بكلماتك أو بتصميمك. أما كل القطع الأخرى فيبقى لك حق الانسحاب بشأنها.",
  "zh-CN": "这适用于用您自己的文字或设计制作的作品。其他作品您仍享有撤销权。",
  "zh-TW": "這適用於用您自己的文字或設計製作的作品。其他作品您仍享有撤銷權。",
};

/** The business the e-mails name: this install's, as Adminium keeps it. */
export const BUSINESS = { name: "{{legal.business.name}}", address: "{{legal.business.address|}}", email: "{{legal.business.email|}}" } as const;

/** The trader's line of the model form: the business's name, address and e-mail, those it has. */
const TRADER = `${BUSINESS.name}, ${BUSINESS.address}, ${BUSINESS.email}`;

const named = (words: string): string => words.split("{business}").join(BUSINESS.name);

function wordsOf(tag: Tag): LegalEmailWords {
  const k = KIT_WORDS[tag];
  return {
    "withdrawal-receipt": { name: k.receipt.name, subject: k.receipt.subject, preheader: k.receipt.preheader, heading: k.receipt.heading, paras: [...k.receipt.paras], after: k.receipt.after.map(named) },
    reference: k.reference,
    name: k.name,
    orderNumber: k.orderNumber,
    cancelling: k.cancelling,
    whichItems: k.whichItems,
    received: k.received,
    whyWithdrawal: named(k.whyWithdrawal),
    keepIt: k.keepIt,
    termsTitle: k.termsTitle,
    withdrawTitle: k.withdrawTitle,
    notWritten: k.notWritten,
    form: { ...k.form, to: k.form.to.replace("{to}", TRADER) },
    madeToDesign: NO_WITHDRAWAL[tag].madeToDesign,
    othersKeepIt: OTHERS_KEEP_IT[tag],
    guaranteeNotice: `${GUARANTEE_NOTICE[tag].name}: ${noticeLink(noticeLanguageOf(tag))}`,
  };
}

const TAGS: readonly Tag[] = ["en-US", "de-DE", "fr-FR", "da-DK", "cs-CZ", "ar-EG", "zh-CN", "zh-TW"];

export const LEGAL_EMAIL_WORDS: Record<Tag, LegalEmailWords> = Object.fromEntries(TAGS.map((tag) => [tag, wordsOf(tag)])) as Record<Tag, LegalEmailWords>;
