/**
 * The studio's e-mails, one template per outbox kind, in the eight languages
 * the app ships.
 *
 * Each e-mail's words are a small record of sentences (`Words`), and the
 * layout that holds them is written once below, so a translation is only the
 * words: nobody builds a block list per language, and no language can lose a
 * block the others have. The other seven languages are in `emails-i18n.ts`.
 *
 * `{{…}}` are the outbox's variables, filled by Adminium when it sends:
 * `order.*`, `proof.*`, `request.*` and `problem.*` through the message's
 * links (and one link further: `order.service.name` is the order's postage
 * service); `row.*` each line of an order; `practice.*` the studio's settings
 * row; `appName` the studio's name; `recipient.first_name` the shopper;
 * `manage_url` the shop's order page, which the order's own code opens.
 * Adminium writes each date, amount and choice in the e-mail's language.
 *
 * What the e-mails never read: a shopper's personal columns on a linked row
 * (Adminium keeps those out of every e-mail; the shopper is greeted by the
 * recipient's own name), and anything the studio did not store. Catalogue
 * values (a piece's name, its material, the lettering) print as the studio and
 * the shopper wrote them, in every language. Every e-mail is service mail: no
 * unsubscribe line, no tracking of any kind, and a reply reaches the studio.
 */
import type { Tag } from "./labels.ts";
import { TO_STUDIO, type Kind } from "./outbox.ts";
import { EMAIL_TRANSLATIONS } from "./emails-i18n.ts";
import { LEGAL_EMAIL_WORDS, type LegalEmailWords, type LegalKind } from "./emails-legal.ts";

/** One e-mail's sentences. */
export interface Words {
  /** What the e-mail is called on the E-mails page. */
  name: string;
  subject: string;
  preheader: string;
  heading: string;
  paras: string[];
  /** Said after the buttons, when there are any. */
  after?: string[];
}

/** B0: the kinds whose words are in `emails-legal.ts` (the cancellation's receipt) are not in this record. */
export type EmailWords = Record<Exclude<Kind, LegalKind>, Words> & {
  /** The rows under an order's lines. */
  postage: string;
  total: string;
  postBy: string;
  follow: string;
  /** Under every button that carries the order's own link. */
  justForYou: string;
  /** A proof's two answers: both open the order's page, where the shopper gives one. */
  yes: string;
  change: string;
  /** The posted e-mail's rows and button. */
  service: string;
  tracking: string;
  carrier: string;
  /** The rows of a copy of what was sent. */
  what: string;
  material: string;
  when: string;
  from: string;
  orderNumber: string;
  wentWrong: string;
  happened: string;
  proof: string;
  sent: string;
  /** What a proof's picture says to a reader who sees no pictures. */
  proofPicture: string;
  /** The row naming the piece a proof is of: its label code and what it is. */
  piece: string;
  /** Paying online: the row of what was paid, the post-by of an order made once paid, the pay button and its line. */
  paidRow: string;
  postByToday: string;
  /** The day the studio brings it with its own van, in place of the post-by; and the same for an order not paid yet. */
  vanDay: string;
  vanDayToday: string;
  payOnline: string;
  payNote: string;
  startOnce: string;
  notPaid: string;
  ordered: string;
  /** The footer of a shopper's e-mail, and of the studio's own. */
  foot: string;
  staffFoot: string;
  /** The review e-mails: under the five stars, the button, the stop link and its note, the fallback line. */
  starsHint: string;
  reviewButton: string;
  reviewStop: string;
  reviewStopNote: string;
  /** Where no stop link could be made: a way to say no all the same. */
  reviewNoStop: string;
  whyReview: string;
  /** What a review e-mail says of an order the studio's own van brought: it was never posted. */
  reviewByVan: string;
  /** Said only while the shop shows its reviews (`practice.reviews_public`). */
  reviewPublic: string;
  /** Under the totals, where the order has a VAT rate. */
  vatRow: string;
  /** The five star links' words, each with its own plural: "1 star", "2 stars" … "5 stars". */
  stars: readonly [string, string, string, string, string];
};

export const EMAIL_EN: EmailWords = {
  postage: "Postage · {{order.service.name}}",
  total: "Total",
  postBy: "Post by",
  follow: "Follow your order",
  justForYou: "This link is just for you — don't forward it.",
  yes: "Yes, make it",
  change: "Ask for a change",
  service: "Sent by",
  tracking: "Tracking number",
  carrier: "Carrier",
  what: "What",
  material: "Material",
  when: "When",
  from: "From",
  orderNumber: "Order number",
  wentWrong: "What went wrong",
  happened: "What happened",
  proof: "Proof",
  sent: "Sent",
  proofPicture: "Your proof",
  piece: "Piece",
  paidRow: "Paid",
  postByToday: "Post by, if it's paid today",
  vanDay: "We'll bring it around",
  vanDayToday: "We'll bring it around, if it's paid today",
  payOnline: "Pay {{order.pay_due}} online",
  payNote: "The button opens a pay link. You'll pay on the Stripe or PayPal page.",
  startOnce: "We'll start making once it's paid.",
  notPaid: "Your order is placed. It isn't paid yet.",
  ordered: "Ordered",
  foot: "{{appName}} · {{practice.address|}}. Reply to this e-mail and it reaches the studio.",
  staffFoot: "Sent by the shop to the studio.",
  starsHint: "Tap a star to open the review page.",
  reviewButton: "Write a review",
  reviewStop: "Stop review requests",
  reviewStopNote: "One click. You don't need to sign in.",
  reviewNoStop: "Don't want these? Write to {{practice.email}} and we won't ask again.",
  whyReview: "You're getting this because you ordered from {{appName}}. We ask once, with one reminder.",
  reviewByVan: "We made it for your order {{order.number}} and brought it a week ago. Tell other shoppers what you think: it takes a minute.",
  reviewPublic: "We show good and bad reviews alike.",
  vatRow: "Including VAT",
  stars: ["1 star", "2 stars", "3 stars", "4 stars", "5 stars"],
  "order-received": {
    name: "Order received",
    subject: "We've got your order {{order.number}}",
    preheader: "{{order.total}} · post by {{order.post_by}}",
    heading: "Thanks, {{recipient.first_name}} — we've got your order {{order.number}}.",
    paras: ["Here's what you ordered. Anything with words on it gets a proof first: we'll e-mail you a picture to say yes to before we make it."],
  },
  "order-unpaid": {
    name: "Order received, not paid",
    subject: "We've got your order {{order.number}}",
    preheader: "Pay {{order.pay_due}} online · {{order.number}}",
    heading: "Thanks, {{recipient.first_name}} — we've got your order {{order.number}}.",
    paras: ["Here's what you ordered. Anything with words on it gets a proof first: we'll e-mail you a picture to say yes to before we make it."],
  },
  "order-paid": {
    name: "Order received, paid",
    subject: "We've got your order {{order.number}}",
    preheader: "Paid {{order.paid}} · {{order.number}}",
    heading: "Thanks, {{recipient.first_name}} — we've got your order {{order.number}}.",
    paras: ["Here's what you ordered. Anything with words on it gets a proof first: we'll e-mail you a picture to say yes to before we make it."],
  },
  "pay-reminder": {
    name: "Payment reminder",
    subject: "Your order is waiting for payment",
    preheader: "Pay {{order.pay_due}} online · {{order.number}}",
    heading: "Your order is waiting for payment",
    paras: ["{{recipient.first_name}}, your order {{order.number}} is placed, but we haven't had the payment yet."],
    after: ["This is the only reminder we'll send."],
  },
  "proof-ready": {
    name: "Proof ready",
    subject: "Proof {{proof.version}} for {{proof.line_code}} is ready",
    preheader: "Say yes, or tell us what to change.",
    heading: "{{recipient.first_name}}, your proof is ready",
    paras: ["Proof {{proof.version}} of your order {{order.number}} shows what we're about to make. Have a look on your order's page, then say yes or tell us what to change."],
    after: ["We won't cut anything until you say yes."],
  },
  "proof-reminder": {
    name: "Proof reminder",
    subject: "Your proof for {{proof.line_code}} is still waiting",
    preheader: "We'll start as soon as you say yes.",
    heading: "Your proof is still waiting, {{recipient.first_name}}",
    paras: ["We sent proof {{proof.version}} for your order {{order.number}} on {{proof.sent_at.date}}."],
    after: ["We won't start until you say yes. This is the only reminder we'll send."],
  },
  "order-posted": {
    name: "Order posted",
    subject: "Your order {{order.number}} is on its way",
    preheader: "It left us on {{order.posted_at.date}} · {{order.service.name}}",
    heading: "Your order {{order.number}} is on its way",
    paras: ["It left us on {{order.posted_at.date}}.", "If anything's wrong when it arrives, reply to this e-mail and tell us."],
  },
  "order-new-number": {
    name: "New tracking number",
    subject: "Your parcel has a new tracking number",
    preheader: "Your order {{order.number}}: {{order.tracking}}",
    heading: "Your parcel has a new tracking number",
    paras: ["The tracking number for your order {{order.number}} has changed. Please use this one from now on."],
  },
  "review-request": {
    name: "Review request",
    subject: "How is your {{line.product_name}}?",
    preheader: "Tap a star and tell us how it went.",
    heading: "How is your {{line.product_name}}, {{recipient.first_name}}?",
    paras: ["We made it for your order {{order.number}} and posted it a week ago. Tell other shoppers what you think: it takes a minute."],
  },
  "review-reminder": {
    name: "Review reminder",
    subject: "One last question about your {{line.product_name}}",
    preheader: "Just this once more, then we won't ask about this order again.",
    heading: "How is your {{line.product_name}}, {{recipient.first_name}}?",
    paras: ["Just this once more, then we won't ask about this order again."],
  },
  "request-received": {
    name: "Request received",
    subject: "We got your request, {{request.ref}}",
    preheader: "We'll reply within two studio days.",
    heading: "We got your request, {{recipient.first_name}}",
    paras: ["Here's a copy of what you sent. We'll reply within two studio days."],
    after: ["We talk it through with you before we make anything. To add something, reply to this e-mail."],
  },
  "problem-received": {
    name: "Problem received",
    subject: "We got your message about {{problem.order_ref}}",
    preheader: "We'll reply within one studio day.",
    heading: "We got your message about {{problem.order_ref}}",
    paras: ["Thanks, {{recipient.first_name}}. We made it ourselves, so it comes straight to us. Here's a copy of what you sent. We'll reply within one studio day."],
    after: ["A photo helps if you have one. Reply to this e-mail with it."],
  },
  "request-copy": {
    name: "Request: studio copy",
    subject: "New request {{request.ref}} from {{request.name}}",
    preheader: "{{request.idea}}",
    heading: "{{request.name}} has asked for something",
    paras: ["Request {{request.ref}}. Reply from the request in the studio."],
  },
  "problem-copy": {
    name: "Problem: studio copy",
    subject: "{{problem.name}}: {{problem.order_ref}}, {{problem.what.label}}",
    preheader: "{{problem.ref}} · {{problem.details}}",
    heading: "{{problem.name}} says something is wrong with {{problem.order_ref}}",
    paras: ["Message {{problem.ref}}. Open it in the studio to reply."],
  },
  "change-asked": {
    name: "Change asked to a proof",
    subject: "A change asked to proof {{proof.version}} of {{proof.line_code}}",
    preheader: "{{proof.change_note}}",
    heading: "A change asked to proof {{proof.version}} of {{proof.line_code}}",
    paras: ["The proof goes back to the bench: send a new one from the order in the studio."],
  },
};

type Block = { block: string; id: string; data: Record<string, unknown>; showWhen?: { var: string } };
const text = (id: string, ...paras: string[]): Block => ({ block: "email.text", id, data: { paras } });
/** Facts as label and value rows; `onlyWith` leaves the block out when its value is empty. */
const facts = (id: string, lines: { label: string; amount: string }[], onlyWith?: string): Block => ({
  block: "email.tax-breakdown",
  id,
  data: { lines, ...(onlyWith === undefined ? {} : { onlyWith }) },
});
/** The order's own page, opened by the order's code in the fragment. */
const ORDER_LINK = "{{manage_url}}#{{order.link_token}}";
const button = (id: string, label: string, url = ORDER_LINK, onlyWith?: string): Block => ({ block: "email.button", id, data: { label, url, ...(onlyWith === undefined ? {} : { onlyWith }) } });
/** DHL's own page for a parcel, by its tracking number: public, so the link goes out as it is. */

/** An order's lines: the piece and how many, its options and lettering, its customising features, what the line comes to. */
const LINES: Block = {
  block: "email.rows",
  id: "lines",
  data: {
    from: { link: "order", table: "order_lines", via: "order_id", orderBy: "position", limit: 20 },
    joins: { features: { table: "order_line_features", via: "line_id", column: "name", orderBy: "id", separator: " · " } },
    row: { title: "{{row.product_name}} × {{row.qty}}", meta: "{{row.summary}}", amount: "{{row.line_total}}", note: "{{row.features}}" },
  },
};

/** A block shown only when the e-mail's variable holds something (`order.mode_hold`: an order made once it is paid). */
const only = (block: Block, onlyWith: string): Block => ({ ...block, data: { ...block.data, onlyWith } });
/** A block shown only when the variable is empty: the way to say no where Adminium could make no stop link. */
const unless = (block: Block, onlyWithout: string): Block => ({ ...block, data: { ...block.data, onlyWithout } });

/** The review e-mails. */
const REVIEW_MAILS: ReadonlySet<Kind> = new Set(["review-request", "review-reminder"]);
/** The pay link, opened by the button: the order's live pay link, left out (with its line) when it cannot be paid online now. */
const PAY_LINK = "{{pay_url}}";
/**
 * The post-by of an order paid online: counted from placing, or, for one made once it is paid, from the payment. One
 * the studio brings itself says the van's day instead.
 */
const postByRows = (all: EmailWords): Block[] => [
  facts("post-by", [{ label: all.postBy, amount: "{{order.post_by}}" }], "order.post_free"),
  facts("post-by-paid", [{ label: all.postBy, amount: "{{order.paid_post_by}}" }], "order.post_hold"),
  facts("van-day", [{ label: all.vanDay, amount: "{{order.est_van_day}}" }], "order.van_free"),
  facts("van-day-paid", [{ label: all.vanDay, amount: "{{order.paid_van_day}}" }], "order.van_hold"),
];
/** The pay button, its line, and for an order made once it is paid, that it waits. */
const payBlocks = (all: EmailWords): Block[] => [
  button("pay", all.payOnline, PAY_LINK, "pay_url"),
  only(text("pay-note", all.payNote), "pay_url"),
  only(text("start", all.startOnce), "order.mode_hold"),
];

/** The piece a proof is of: its label code ("BR-2291/1") and what it is, as the catalogue names it. */
const PIECE = (all: EmailWords) => ({ label: all.piece, amount: "{{proof.line_code}} · {{proof.line.product_name}}" });

/**
 * The legal texts an order was placed under. From 0.2.13 Adminium keeps them (`order.legal`: the version its
 * `legal_version` column names, as that version was published). An order placed before keeps the studio's own
 * version (`order.legal_version`, through `legal_version_id`), locked. One of the two is filled, never both.
 */
const PLACED = "order.legal";
const KEPT = "order.legal_version";

/**
 * What an order e-mail carries below the order: the legal texts the order was placed under, never the studio's
 * current drafts nor a version published since. Its terms (left out while that version has none), and while its EU
 * parts are on (`practice.eu_on`) the made-to-design line (for an order with such a piece), its withdrawal information and the EU's model withdrawal
 * form. Only one of the two versions is ever filled, so each text reads both: the one the order names prints, the
 * other prints nothing. (A block takes one condition, so an empty withdrawal text prints no placeholder line: Adminium
 * tells the owner in Studio while a needed text is empty.) The words are legal-kit's. Product research, not legal
 * advice.
 */
const legalParts = (all: AllWords): Block[] => [
  // Only an order with a piece made with the buyer's words or design, and it says which pieces it is about.
  { ...only(text("made-to-design", all.madeToDesign, all.othersKeepIt), "practice.eu_on"), showWhen: { var: "order.with_own_words" } },
  only({ block: "email.heading", id: "terms-title", data: { text: all.termsTitle, level: 2 } }, `${PLACED}.terms`),
  only(text("terms", `{{${PLACED}.terms}}`), `${PLACED}.terms`),
  only({ block: "email.heading", id: "terms-title-kept", data: { text: all.termsTitle, level: 2 } }, `${KEPT}.terms`),
  only(text("terms-kept", `{{${KEPT}.terms}}`), `${KEPT}.terms`),
  only({ block: "email.heading", id: "withdraw-title", data: { text: all.withdrawTitle, level: 2 } }, "practice.eu_on"),
  only(text("withdraw", `{{${PLACED}.withdrawal_info|}}{{${KEPT}.withdrawal_info|}}`), "practice.eu_on"),
  only({ block: "email.heading", id: "form-title", data: { text: all.form.title, level: 2 } }, "practice.eu_on"),
  only(text("form", all.form.intro, all.form.to, ...all.form.lines, all.form.note), "practice.eu_on"),
  // The Commission's guidelines want the EU's notice on the legal guarantee named in the confirmation too, by its link.
  only(text("guarantee-notice", all.guaranteeNotice), "practice.eu_on"),
];

/** The blocks every copy of an order's confirmation carries, whoever edited it (`mustCarry`, Adminium 0.3.86). */
export const MUST_CARRY = ["terms", "withdraw", "form", "guarantee-notice"] as const;
/** B0: the receipt "Cancel a contract" sends: what was sent, as it was typed, and when it was received. */
const receiptFacts = (all: AllWords): Block[] => [
  facts("declared", [
    { label: all.reference, amount: "{{withdrawal.number}}" },
    { label: all.name, amount: "{{recipient.name}}" },
    { label: all.orderNumber, amount: "{{withdrawal.order_ref}}" },
    { label: all.cancelling, amount: "{{withdrawal.scope.label}}" },
    { label: all.received, amount: "{{withdrawal.received_at}}" },
  ]),
  { block: "email.quote", id: "which", data: { text: "{{withdrawal.which}}", onlyWith: "withdrawal.which" } },
];

/** The e-mails that confirm an order: each ends with the studio's terms, and while EU is on its withdrawal parts. */
const CONFIRMS: ReadonlySet<Kind> = new Set(["order-received", "order-unpaid", "order-paid"]);

/** Every e-mail's words in one language: the e-mails' own and the legal duties' (B0). */
type AllWords = EmailWords & LegalEmailWords;

function layout(kind: Kind, all: AllWords) {
  const w = all[kind];
  // A review of what the studio's own van brought says so: the sentence about the post is for the others.
  const body = kind === "review-request" ? [unless(text("body", ...w.paras), "order.van_order"), only(text("body-van", all.reviewByVan), "order.van_order")] : [text("body", ...w.paras)];
  const blocks: Block[] = [{ block: "email.heading", id: "heading", data: { text: w.heading } }, ...body];
  if (CONFIRMS.has(kind)) blocks.push(only(text("keep-it", all.keepIt), "practice.eu_on"));
  switch (kind) {
    case "order-received":
      blocks.push(LINES);
      blocks.push(facts("totals", [
        { label: all.postage, amount: "{{order.postage}}" },
        { label: all.total, amount: "{{order.total}}" },
      ]));
      blocks.push(facts("vat", [{ label: all.vatRow, amount: "{{order.tax}}" }], "order.vat_rate"));
      // One the studio brings with its own van says the van's day, any other the day it is posted.
      blocks.push(unless(facts("post-by", [{ label: all.postBy, amount: "{{order.post_by}}" }]), "order.van_order"));
      blocks.push(facts("van-day", [{ label: all.vanDay, amount: "{{order.est_van_day}}" }], "order.van_order"));
      blocks.push(button("follow", all.follow));
      break;
    case "order-unpaid":
      blocks.push(text("not-paid", all.notPaid));
      blocks.push(LINES);
      blocks.push(facts("totals", [
        { label: all.postage, amount: "{{order.postage}}" },
        { label: all.total, amount: "{{order.total}}" },
      ]));
      blocks.push(facts("vat", [{ label: all.vatRow, amount: "{{order.tax}}" }], "order.vat_rate"));
      // Nothing is made before it is paid: the date is the one it would be posted by if it were paid now.
      blocks.push(facts("post-by", [{ label: all.postBy, amount: "{{order.post_by}}" }], "order.post_free"));
      blocks.push(facts("post-by-today", [{ label: all.postByToday, amount: "{{order.post_by}}" }], "order.post_hold"));
      blocks.push(facts("van-day", [{ label: all.vanDay, amount: "{{order.est_van_day}}" }], "order.van_free"));
      blocks.push(facts("van-day-today", [{ label: all.vanDayToday, amount: "{{order.est_van_day}}" }], "order.van_hold"));
      blocks.push(...payBlocks(all));
      blocks.push(button("follow", all.follow));
      break;
    case "order-paid":
      blocks.push(LINES);
      blocks.push(facts("totals", [
        { label: all.postage, amount: "{{order.postage}}" },
        { label: all.paidRow, amount: "{{order.paid}}" },
      ]));
      blocks.push(facts("vat", [{ label: all.vatRow, amount: "{{order.tax}}" }], "order.vat_rate"));
      blocks.push(...postByRows(all));
      blocks.push(button("follow", all.follow));
      break;
    case "pay-reminder":
      blocks.push(facts("totals", [
        { label: all.total, amount: "{{order.total}}" },
        { label: all.ordered, amount: "{{order.placed_at.date}}" },
      ]));
      blocks.push(...payBlocks(all));
      break;
    case "proof-ready":
    case "proof-reminder":
      // The piece it is of, by its label code and what it is: two lines of one order each have a proof 1.
      blocks.push(facts("piece", [PIECE(all)]));
      // The proof's own picture; a proof sent as a PDF is no picture, and is left out: the buttons open it.
      blocks.push({ block: "email.image", id: "picture", data: { fileId: "{{proof.picture}}", alt: all.proofPicture } });
      blocks.push({ block: "email.quote", id: "note", data: { text: "{{proof.note}}", onlyWith: "proof.note" } });
      blocks.push(button("yes", all.yes), button("change", all.change));
      break;
    case "order-posted":
      blocks.push(facts("service", [{ label: all.service, amount: "{{order.service.name}}" }]));
      blocks.push({ block: "email.text", id: "detail", data: { paras: ["{{order.service.detail}}"], onlyWith: "order.service.detail" } });
      // The company and number of the label staff handed over, in plain text. With none, the service and nothing more.
      blocks.push(facts("carrier", [{ label: all.carrier, amount: "{{order.carrier}}" }], "order.carrier"));
      blocks.push({ block: "email.box", id: "tracking", data: { label: all.tracking, value: "{{order.tracking}}", onlyWith: "order.tracking" } });
      break;
    case "order-new-number":
      blocks.push(facts("carrier", [{ label: all.carrier, amount: "{{order.carrier}}" }], "order.carrier"));
      blocks.push({ block: "email.box", id: "tracking", data: { label: all.tracking, value: "{{order.tracking}}", onlyWith: "order.tracking" } });
      break;
    case "request-received":
    case "request-copy":
      blocks.push(facts("what", [{ label: all.what, amount: "{{request.idea}}" }]));
      blocks.push(facts("material", [{ label: all.material, amount: "{{request.material}}" }], "request.material"));
      blocks.push(facts("when", [{ label: all.when, amount: "{{request.wanted_when}}" }], "request.wanted_when"));
      if (kind === "request-copy") blocks.push(facts("from", [{ label: all.from, amount: "{{request.name}}" }]));
      break;
    case "problem-received":
    case "problem-copy":
      blocks.push(facts("problem", [
        { label: all.orderNumber, amount: "{{problem.order_ref}}" },
        { label: all.wentWrong, amount: "{{problem.what.label}}" },
        { label: all.happened, amount: "{{problem.details}}" },
      ]));
      break;
    case "change-asked":
      blocks.push({ block: "email.quote", id: "asked", data: { text: "{{proof.change_note}}", onlyWith: "proof.change_note" } });
      blocks.push(facts("proof", [PIECE(all), { label: all.proof, amount: "{{proof.version}}" }, { label: all.sent, amount: "{{proof.sent_at}}" }]));
      break;
    case "withdrawal-receipt":
      blocks.push(...receiptFacts(all));
      break;
    case "review-request":
    case "review-reminder":
      // A star opens the page with it chosen, and saves nothing until the shopper sends it: mail scanners follow links.
      blocks.push({ block: "email.social", id: "stars", data: { links: [1, 2, 3, 4, 5].map((n) => ({ label: `${"★".repeat(n)} ${all.stars[n - 1]!}`, url: `{{reviewLink}}&star=${String(n)}` })) } });
      blocks.push(text("hint", all.starsHint), button("write", all.reviewButton, "{{reviewLink}}"));
      // What happens to it, only while the shop shows reviews at all.
      blocks.push(only(text("public", all.reviewPublic), "practice.reviews_public"));
      // The way to say no: Adminium's stop link where it could make one, else the studio's address.
      blocks.push(only({ block: "email.social", id: "stop", data: { links: [{ label: all.reviewStop, url: "{{stopLink}}" }] } }, "stopLink"));
      blocks.push(only(text("stop-note", all.reviewStopNote), "stopLink"), unless(text("no-stop", all.reviewNoStop), "stopLink"));
      break;
  }
  if (w.after !== undefined) blocks.push(text("after", ...w.after));
  if (kind === "withdrawal-receipt") blocks.push(text("why", all.whyWithdrawal));
  // Every e-mail that carries the order's own code says whose it is.
  if (JSON.stringify(blocks).includes("{{order.link_token}}")) blocks.push(text("just-for-you", all.justForYou));
  // B0: below the order and its link, the contract's texts.
  if (CONFIRMS.has(kind)) blocks.push(...legalParts(all));
  // A review e-mail says why it came; its footer carries the studio's postal address as every shopper's does.
  const footer = TO_STUDIO.has(kind) ? all.staffFoot : REVIEW_MAILS.has(kind) ? `${all.whyReview} ${all.foot}` : all.foot;
  return { subject: w.subject, preheader: w.preheader, blocks, footer };
}

/** Every language's words: English here, the others in `emails-i18n.ts`, and the legal duties' in `emails-legal.ts`. */
export function emailWords(): Record<Tag, AllWords> {
  const own: Record<Tag, EmailWords> = { "en-US": EMAIL_EN, ...EMAIL_TRANSLATIONS };
  return Object.fromEntries(Object.entries(own).map(([tag, w]) => [tag, { ...w, ...LEGAL_EMAIL_WORDS[tag as Tag] }])) as Record<Tag, AllWords>;
}

/** Every kind's template in one language: what a test reads. */
export function templateOf(kind: Kind, tag: Tag = "en-US") {
  return layout(kind, emailWords()[tag]);
}

/** The links Adminium makes for a mail as it sends it: `{{reviewLink}}` and `{{stopLink}}`. */
const ENGINE_LINKS: ReadonlySet<string> = new Set(["reviewLink", "stopLink"]);

/** The variables each template reads, for the template editor's list. */
function varsOf(kind: Kind): string[] {
  const text = JSON.stringify(layout(kind, emailWords()["en-US"]));
  const found = new Set<string>();
  for (const [, name] of text.matchAll(/\{\{([A-Za-z_.]+)[|}]/g)) found.add(name!);
  // The review link and the stop link are Adminium's own, made at the send: never a variable to list.
  return [...found].filter((name) => !name.startsWith("row.") && !ENGINE_LINKS.has(name)).sort();
}

/** The manifest's `emailTemplates`: one per kind, in every language the words are in. */
export function emailTemplates(kinds: readonly Kind[]): unknown[] {
  const words = emailWords();
  return kinds.map((kind) => ({
    key: `maker-${kind}`,
    name: Object.fromEntries(Object.entries(words).map(([tag, w]) => [tag, w[kind].name])),
    vars: varsOf(kind),
    ...(CONFIRMS.has(kind) ? { mustCarry: [...MUST_CARRY] } : {}),
    locales: Object.fromEntries(Object.entries(words).map(([tag, w]) => [tag, layout(kind, w)])),
  }));
}
