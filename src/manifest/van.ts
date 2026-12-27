/**
 * The studio's own van: what an order hands to Deliveries (the add-on that puts orders on a round, gives the driver a
 * phone and the customer a page) and what it hears back.
 *
 * Deliveries is suggested, never needed: without it no postage service is the van's, nothing here is posted and every
 * column below stays empty.
 *
 * An order goes whole: it is handed over when it is ready, which is when the last of its pieces is, so a piece made
 * earlier waits on the shelf for the others. Two postings are on the order itself: an answer goes only to the posting
 * that made the stop, so `van` is posted once and hears, and `van-address` is posted again whenever the address
 * changes and hears nothing. Their names sort in the order they are to run: the stop, its address, its pieces.
 */
import { l } from "./labels.ts";
import { DELIVERIES, VAN_POSTING } from "./van-key.ts";

export { DELIVERIES };
/** The first release that says which of its rows hold a customer, so removing one reaches their stops (`people.ts`). */
export const DELIVERIES_RANGE = "^1.0.59";
export const VAN_FEATURE = "own-van";

export const VAN_SUGGESTION = { key: DELIVERIES, range: DELIVERIES_RANGE, reason: l("Bring orders to customers yourself: rounds for the studio, a phone for the driver, a page for the customer.") };
export const VAN_FEATURE_ENTRY = { id: VAN_FEATURE, label: l("Our own van"), requires: [DELIVERIES] };

/** An order's columns only Deliveries' answers fill, by what each hears. Nobody types one. */
export const HEARS = {
  delivery_state: "state",
  delivery_stage: "stage",
  delivered_at: "ended_at",
  delivery_note: "outcome",
  window_from: "window_from",
  window_to: "window_to",
  delivery_day: "run_day",
  again_on: "again_on",
} as const;
export const VAN_RECEIPT = "van_receipt";
export const HEARD = [...Object.keys(HEARS), VAN_RECEIPT];

/** Where a stop is, as Deliveries says it. */
export const DELIVERY_STATES: Record<string, string> = {
  waiting: "Not on a round yet",
  planned: "On a round",
  on_way: "On its way",
  in_doubt: "Being checked",
  delivered: "Delivered",
  failed: "Not delivered",
  withdrawn: "Taken back",
  cancelled: "Cancelled",
};

/** The parts of an order's address that may be corrected on the way, each followed by the stop. */
export const VAN_ADDRESS = ["name", "address_line1", "address_line2", "postcode", "town", "phone"];

const into = (action: string) => ({ addOn: DELIVERIES, ledger: "stops", action });
/** Given back when a piece of it goes back to the bench. An order is never cancelled once it is ready. */
const backOnTheBench = { on: { to: ["making"], from: ["ready"] } };
/**
 * A stop is made when the order is ready, and only then: one the van handed over although it was back on the bench is
 * moved on to posted, and that is no second stop.
 */
const whenReady = { post: { on: { to: ["ready"] } }, reverse: backOnTheBench };
const vanOnly = { only: { column: "by_van", eq: true } };

/** What an order posts. */
export const VAN_ON_ORDERS = [
  { id: VAN_POSTING, needs: VAN_FEATURE, into: into("stop"), ...vanOnly, ...whenReady, map: { reference: "number", language: "language" }, receipt: VAN_RECEIPT, hears: HEARS },
  {
    id: "van-address",
    needs: VAN_FEATURE,
    into: into("address"),
    ...vanOnly,
    // Once it is on its way too: an address may still be put right after a try that failed.
    post: { on: { to: ["ready", "posted"] } },
    reverse: backOnTheBench,
    onChange: "repost",
    map: { name: "name", line1: "address_line1", line2: "address_line2", postcode: "postcode", town: "town", country: "country", phone: "phone", email: "email", wanted_day: "van_day" },
  },
];
/**
 * What an order's piece posts: what to hand over, a cancelled one left out. A piece of an order that has no stop writes
 * nothing. The words on it may be somebody's name or a present's secret, so the driver reads what it is made of and no more.
 */
export const VAN_ON_LINES = [{ id: "van-line", needs: VAN_FEATURE, via: "order_id", into: into("line"), ...whenReady, unlessSet: "cancelled_at", map: { name: "product_name", quantity: "qty", note: "made_of" } }];
