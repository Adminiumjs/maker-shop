/**
 * The studio's e-mails: the `messages` table is the outbox, and every e-mail
 * is a row in it the dashboard lists.
 *
 * To the shopper, every one service mail (each is about their own order,
 * proof or request):
 *   order-received       the order is in: its lines, what it comes to, when
 *                        it will be posted, and the order's own link (an
 *                        order placed with payments off, at once);
 *   order-paid           the same once an order asked to pay online is paid:
 *                        what was paid, and it is the receipt;
 *   order-unpaid         the same an hour after such an order, still unpaid:
 *                        the button that opens its pay link;
 *   pay-reminder         the one nudge the studio day after, still unpaid;
 *   proof-ready          a proof of a line is waiting: approve it or ask for
 *                        a change;
 *   proof-reminder       the studio's one nudge about a proof still waiting;
 *   order-posted         the parcel went: the service, and the tracking number
 *                        with a "Track it" button when DHL carried it. Not
 *                        one the studio's own van has: Deliveries writes then;
 *   review-request       at 10 seven days after the parcel was
 *                        posted (nobody knows when it arrives), "how is
 *                        it?", about the order's dearest piece;
 *   review-reminder      four days after the request, only while that piece
 *                        has no review. Both are sent for the `surveys`
 *                        purpose: each carries Adminium's stop link, and a
 *                        "no" to it stops them. Only for an order the studio
 *                        may ask (`orders.review_ask`), while "Ask customers
 *                        for a review" is on and Forms & surveys keeps
 *                        reviews;
 *   request-received     a copy of what "Ask us for something" sent;
 *   problem-received     a copy of what "Something's wrong" sent.
 * and to whoever used "Cancel a contract" (B0), at the address they typed:
 *   withdrawal-receipt   the receipt: what they sent, as they typed it, and
 *                        when it was received.
 * To the studio's own address (staff mail, no class):
 *   request-copy, problem-copy   what the shopper sent;
 *   change-asked                 a shopper asked for a change to a proof.
 *
 * Two more e-mails a shopper gets are not the app's: the code they sign in
 * with is Adminium's own, and a saved design's link is the Customiser's.
 */

import { receiptProducer } from "@adminiumjs/legal-kit/manifest";

export const KINDS = [
  "order-received",
  "order-unpaid",
  "order-paid",
  "pay-reminder",
  "proof-ready",
  "proof-reminder",
  "order-posted",
  "order-new-number",
  "review-request",
  "review-reminder",
  "request-received",
  "problem-received",
  "withdrawal-receipt",
  "request-copy",
  "problem-copy",
  "change-asked",
] as const;
export type Kind = (typeof KINDS)[number];

/** Mail to the studio's own address: no class. */
export const TO_STUDIO: ReadonlySet<Kind> = new Set(["request-copy", "problem-copy", "change-asked"]);

/** The outbox's kinds, as the E-mails page names them. */
export const KIND_NAMES: Record<Kind, string> = {
  "order-received": "Order received",
  "order-unpaid": "Order received, not paid",
  "order-paid": "Order received, paid",
  "pay-reminder": "Payment reminder",
  "proof-ready": "Proof ready",
  "proof-reminder": "Proof reminder",
  "order-posted": "Order posted",
  "order-new-number": "New tracking number",
  "review-request": "Review request",
  "review-reminder": "Review reminder",
  "request-received": "Request received",
  "problem-received": "Problem received",
  "withdrawal-receipt": "Cancellation received",
  "request-copy": "Request: studio copy",
  "problem-copy": "Problem: studio copy",
  "change-asked": "Change asked to a proof",
};

const studio = { setting: { table: "settings", column: "email" } };

/** A message asking for the payment waits while nothing is paid, and is skipped once it is, or once the order is cancelled. */
const UNTIL_PAID = [
  { column: "pay_due", lte: 0, reason: "paid" },
  { column: "status", eq: "cancelled", reason: "void" },
];

/** The review request's reminder: four days after the request, as Bookings. */
export const REVIEW_REMINDER_DAYS = 4;
/** Nobody knows when a parcel arrives: the request goes a week after it was posted. */
export const REVIEW_AFTER_POSTED_DAYS = 7;

/**
 * Both review e-mails hear the order's move to posted, only for an order the studio may ask (`review_ask`), and only
 * while the switch is on and Forms keeps reviews. The reminder overtakes a request still waiting; one due after the
 * piece was reviewed is skipped as reviewed. An order is never posted back, so nothing undoes the move. One the
 * studio's own van brings is heard again when it is delivered, and asked about only from then on.
 */
const reviewMail = (kind: "review-request" | "review-reminder", from: "posted" | "delivered" = "posted") => ({
  kind,
  link: "order_id",
  gate: { feature: "reviews", setting: { table: "settings", column: "reviews_on" } },
  onChange: { table: "orders", column: from === "posted" ? "status" : "delivery_state", to: from, where: { column: "review_ask", eq: 1 } },
  due: { date: `${from}_at`, days: kind === "review-request" ? REVIEW_AFTER_POSTED_DAYS : REVIEW_AFTER_POSTED_DAYS + REVIEW_REMINDER_DAYS, at: "10:00" },
  supersede: "review",
  dropWhen: [{ column: "review_ask", eq: 0, reason: "no-longer-needed" }],
});

/** The two review e-mails: a "no" to the `surveys` purpose stops them, and each prints its piece's review link. */
export const REVIEW_KINDS = ["review-request", "review-reminder"] as const satisfies readonly Kind[];

export const OUTBOX = {
  table: "messages",
  columns: {
    kind: "kind",
    status: "status",
    to: "to_address",
    language: "language",
    due: "due",
    sentAt: "sent_at",
    error: "error",
    skipReason: "skip_reason",
    repeatKey: "repeat_key",
  },
  links: { order: "order_id", line: "line_id", proof: "proof_id", request: "request_id", problem: "problem_id", customer: "customer_id", withdrawal: "withdrawal_id" },
  recipient: {
    via: "customer_id",
    table: "customers",
    email: "email",
    name: "name",
    // Written in the language the order was placed in, whatever the customer's own row says.
    language: { column: "language" },
    fallback: { via: "order_id", email: "email", name: "name", language: "language" },
  },
  // A reply to any of them reaches the studio's own mailbox, as the e-mails promise.
  settings: { table: "settings", name: "studio_name", phone: "phone", replyTo: "email" },
  // An order's own link opens its page on the shop's side; its code rides the fragment.
  pages: { manage: "/order", booking: "/" },
  kinds: Object.fromEntries(KINDS.map((kind) => [kind, `maker-${kind}`])),
  classes: Object.fromEntries(KINDS.filter((kind) => !TO_STUDIO.has(kind)).map((kind) => [kind, "service"])),
  // The review e-mails are the only ones a shopper may refuse: Adminium's stop link in each.
  purposes: Object.fromEntries(REVIEW_KINDS.map((kind) => [kind, "surveys"])),
  // Each prints `{{reviewLink}}`: a link that reviews its one piece and nothing else, opening the shop's `/review`.
  reviewLinks: { kinds: [...REVIEW_KINDS], link: "line", page: "/review" },
  producers: [
    // While the studio takes no payments online (as Adminium judges it when the order comes in): at once, as it always was.
    { kind: "order-received", link: "order_id", onCreate: { table: "orders" }, payments: "off" },
    // While it does, the same at once for an order the studio placed itself (on the dashboard): nobody was asked to pay.
    { kind: "order-received", link: "order_id", onCreate: { table: "orders", where: { column: "pay_online", eq: false } }, payments: "on" },
    // An order the shop placed asking to pay online: its e-mail goes when the money comes in, and is the receipt …
    { kind: "order-paid", link: "order_id", onCreate: { table: "payments", via: "order_id" } },
    // … or, still unpaid an hour after it was placed, as the e-mail with the pay link (paid meanwhile, it never goes) …
    { kind: "order-unpaid", link: "order_id", onCreate: { table: "orders", where: { column: "pay_online", eq: true } }, payments: "on", holdSeconds: 3600, dropWhen: UNTIL_PAID },
    // … and, still unpaid the studio day after, the one reminder.
    { kind: "pay-reminder", link: "order_id", onCreate: { table: "orders", where: { column: "pay_online", eq: true } }, payments: "on", due: { date: "remind_on", days: 0, at: "17:00" }, dropWhen: UNTIL_PAID },
    // About the proof itself, so each proof of an order is its own e-mail; the order and the shopper are found through it.
    // Only a proof with its picture: one added on the dashboard with none has nothing to look at, and is e-mailed once
    // it is given its picture.
    { kind: "proof-ready", link: "proof_id", onCreate: { table: "proofs", where: { column: "picture", isNull: false } } },
    { kind: "proof-ready", link: "proof_id", onChange: { table: "proofs", columns: ["picture"], changed: true, where: { column: "picture", isNull: false } } },
    { kind: "proof-reminder", link: "proof_id", onChange: { table: "proofs", columns: ["reminded_at"], changed: true } },
    // Not one the studio's own van has: Deliveries tells its customer (`orders.van_tells`), so nobody is told twice.
    { kind: "order-posted", link: "order_id", onChange: { table: "orders", column: "status", to: "posted", where: { column: "van_tells", isNull: true } } },
    // "How is it?", a week after it was posted, and one reminder.
    reviewMail("review-request"),
    reviewMail("review-reminder"),
    // One the studio's own van brought, a week after it was delivered. (Delivered before the order was posted, the move
    // to posted sends them, as above: `review_ask` is 1 for one of the two.)
    reviewMail("review-request", "delivered"),
    reviewMail("review-reminder", "delivered"),
    // Only when staff press "New number: tell the customer": a number changing by itself mails nobody.
    { kind: "order-new-number", link: "order_id", onChange: { table: "orders", columns: ["number_told_at"], changed: true, where: { column: "number_told_at", isNull: false } } },
    { kind: "request-received", link: "request_id", onCreate: { table: "commission_requests" }, recipient: { column: "email", name: "name", language: "language" } },
    { kind: "problem-received", link: "problem_id", onCreate: { table: "problem_reports" }, recipient: { column: "email", name: "name", language: "language" } },
    // "Cancel a contract" was sent. The receipt goes at once to the address typed, whatever was typed: the same e-mail
    // whether an order of that number exists or not. Legal-kit's producer: at most 50 a day for this install, one past
    // that kept, held, until someone releases it (the shopper is answered the same).
    receiptProducer(),
    { kind: "request-copy", link: "request_id", onCreate: { table: "commission_requests" }, recipient: studio },
    { kind: "problem-copy", link: "problem_id", onCreate: { table: "problem_reports" }, recipient: studio },
    { kind: "change-asked", link: "proof_id", onChange: { table: "proofs", column: "state", to: "change_asked" }, recipient: studio },
  ],
};
