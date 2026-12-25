/**
 * The add-ons this app needs and the ones it works better with.
 *
 * It needs the Customiser: a shopper makes a piece their own there (their
 * words, their logo, a ready-made design), and the order line names the
 * design they made. Everything else is offered: the studio takes, makes and
 * posts orders without any of them.
 *
 * The ranges name the add-ons' release this app is made against: 1.0.21 lets
 * an app's role hold everything the Customiser's set-up page reads and
 * writes (the owner sets the shop up without the Customiser's designer
 * role), 1.0.22 shows a shop's 3D models from above, and 1.0.23 keeps
 * each shop app's roles to their own customers' designs and set-up rows,
 * and lets the owner set the shop's settings; 1.0.24 labels two designs in
 * one order apart and keeps each app's fonts to itself, 1.0.25 draws its
 * line panel on the studio's screens, and 1.0.26 lets a shopper order a
 * ready-made design again.
 */
import { l } from "./labels.ts";
import { CUSTOMISER } from "./postings.ts";
import { VAN_FEATURE_ENTRY, VAN_SUGGESTION } from "./van.ts";

/** The add-ons' release whose orders take two designs, with the owner's own-rows set-up and shop settings. */
export const ADD_ONS_RANGE = "^1.0.26";
/** Forms 1.0.34 hides a review its author asked to take down (`author-asked`). */
export const FORMS_RANGE = "^1.0.34";

export const ADD_ONS = {
  requires: [{ key: CUSTOMISER, range: ADD_ONS_RANGE, reason: l("Shoppers make a piece their own: their words, their logo, a ready-made design.") }],
  suggests: [
    { key: "shipping-dhl", range: ADD_ONS_RANGE, reason: l("Try DHL's dispatch flow (a demo carrier this release).") },
    { key: "shipping-shippo", range: "^1.0.36", reason: l("Buy a carrier's label for a parcel with your own Shippo account.") },
    { key: "barcode-labels", range: ADD_ONS_RANGE, reason: l("Print a label for each piece and each parcel.") },
    { key: "inventory", range: ADD_ONS_RANGE, reason: l("Keep sheets, blanks, filament and glaze in stock, with what each batch takes.") },
    { key: "invoices", range: ADD_ONS_RANGE, checked: true, reason: l("Send a receipt with each order, and print one from the dashboard.") },
    { key: "forms", range: FORMS_RANGE, checked: true, reason: l("Take reviews from customers who bought.") },
    { key: "holiday-calendars", range: ADD_ONS_RANGE, reason: l("Close the studio for public holidays in a tap.") },
    VAN_SUGGESTION,
  ],
  features: [
    { id: "tracking", label: l("Tracking numbers"), requires: ["shipping-shippo"] },
    { id: "carrier-labels", label: l("Carrier labels"), requires: ["shipping-shippo"] },
    { id: "labels", label: l("Piece and parcel labels"), requires: ["barcode-labels"] },
    { id: "stock", label: l("Stock through Inventory"), requires: ["inventory"] },
    { id: "receipts", label: l("Receipts"), requires: ["invoices"] },
    { id: "holiday-closures", label: l("Public holidays as closures"), requires: ["holiday-calendars"] },
    // Reviews of the pieces, kept by Forms & surveys; the review e-mails wait for it.
    { id: "reviews", label: l("Reviews"), requires: ["forms"] },
    // Orders the studio brings itself: rounds, the driver's phone and the customer's page are Deliveries'.
    VAN_FEATURE_ENTRY,
  ],
};
