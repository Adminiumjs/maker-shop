/**
 * Plan 91 in the demo: Birch Row's reviews as Forms & surveys would keep them, one for each piece the sample posted
 * (every review is from the customer who ordered that piece, sent a week after it went), six published and one
 * waiting; the shop's reads of the published ones (`RvSource`), and the studio's moves.
 *
 * Demo world only: the install's sample data carries no review (LEG-14).
 *
 * DEMO BUILD ONLY — nothing in a real build imports it.
 */
import type { RvOpen, RvPage, RvQuery, RvSent, RvSource, RvTotals } from "../reviews-module/index.ts";
import { reviewOf } from "../reviews-module/index.ts";
import type { Row } from "./sample.ts";

/** The demo's table of reviews, beside the app's own. */
export const DEMO_REVIEWS = "forms_reviews";

/** What each posted piece's customer wrote, by the line's product: stars, title, words, and the studio's reply. */
const WRITTEN: Record<string, { stars: number; title: string | null; body: string | null; reply?: string; state?: "waiting" }> = {
  "coast-wal": { stars: 5, title: "Better than the photo", body: "The grain on each coaster is different and the engraving is crisp. They came well wrapped.", reply: "Thank you, Hana. We picked the four boards with the most figure." },
  "book-wal": { stars: 5, title: null, body: "A lovely little gift. The lettering is small but very clean." },
  "key-acr": { stars: 4, title: "Bright and sturdy", body: "Exactly the colour I chose. The ring is a bit stiff to open." },
  "pot-3d": { stars: 4, title: null, body: "Looks good on the windowsill. I wish it had a drip tray." },
  "mark-slate": { stars: 5, title: "They survived the frost", body: "Easy to read from the path and the white filling has not faded." },
  "board-cut": { stars: 3, title: "Nice board, slow post", body: "The board itself is beautiful, but it took longer to arrive than I hoped.", reply: "Sorry it was slow, Priya: the courier held it a day. We have changed the service we use for boards." },
};

/**
 * The review mail's link the demo "sent" for the one posted piece nobody reviewed yet (Devon's photo block): it opens
 * the "How was it?" page at `/review#<token>`, and a review sent there waits in the studio's Reviews.
 */
export const DEMO_REVIEW_TOKEN = "demo-review-link-for-the-photo-block-0000000000";
export const DEMO_REVIEW_PIECE = "block-photo";

const DAY = 86_400_000;

/** The sample's reviews: one for each posted line whose piece has words above, eight days after it was posted. */
export function demoReviews(tables: Record<string, Row[]>): Row[] {
  const out: Row[] = [];
  const products = new Map((tables["products"] ?? []).map((p) => [String(p.id), p]));
  const customers = new Map((tables["customers"] ?? []).map((c) => [String(c.id), c]));
  for (const order of tables["orders"] ?? []) {
    if (order["status"] !== "posted" || typeof order["posted_at"] !== "string") continue;
    for (const line of (tables["order_lines"] ?? []).filter((l) => String(l["order_id"]) === String(order.id))) {
      const product = products.get(String(line["product_id"]));
      const words = product === undefined ? undefined : WRITTEN[String(product["code"])];
      if (product === undefined || words === undefined) continue;
      out.push({
        id: out.length + 1,
        state: words.state ?? "published",
        stars: words.stars,
        title: words.title,
        body: words.body,
        shown_name: String(customers.get(String(order["customer_id"]))?.["name"] ?? ""),
        submitted_at: new Date(Date.parse(order["posted_at"]) + 8 * DAY + 3_600_000).toISOString(),
        about_table: "maker_products",
        about_key: String(product.id),
        about_name: String(product["name"] ?? ""),
        about_detail: null,
        subject_key: line.id,
        reply: words.reply ?? null,
        hide_reason: null,
      });
    }
  }
  return out;
}

/** The posted line the demo's review link is for, its order and customer. */
function linkedLine(tables: Record<string, Row[]>): { line: Row; order: Row; customer: Row | undefined; product: Row } | null {
  const product = (tables["products"] ?? []).find((p) => p["code"] === DEMO_REVIEW_PIECE);
  if (product === undefined) return null;
  for (const order of tables["orders"] ?? []) {
    if (order["status"] !== "posted") continue;
    const line = (tables["order_lines"] ?? []).find((l) => String(l["order_id"]) === String(order.id) && String(l["product_id"]) === String(product.id));
    if (line !== undefined) return { line, order, product, customer: (tables["customers"] ?? []).find((c) => String(c.id) === String(order["customer_id"])) };
  }
  return null;
}

/** What the demo's review link says before the form shows; null for any other token. */
export function demoReadLink(tables: Record<string, Row[]>, token: string): RvOpen | null {
  const found = token === DEMO_REVIEW_TOKEN ? linkedLine(tables) : null;
  if (found === null) return null;
  const reviewedAt = typeof found.line["reviewed_at"] === "string" ? found.line["reviewed_at"] : null;
  return { open: reviewedAt === null, reviewedAt, shownName: String(found.customer?.["name"] ?? ""), about: String(found.product["name"] ?? ""), detail: null };
}

/** The review sent through the demo's link: it waits for the studio, and the line is stamped, once. */
export function demoTakeLink(tables: Record<string, Row[]>, token: string, review: RvSent, now: string): boolean {
  const open = demoReadLink(tables, token);
  const found = linkedLine(tables);
  if (open === null || !open.open || found === null) return false;
  const rows = (tables[DEMO_REVIEWS] ??= []);
  rows.push({
    id: Math.max(0, ...rows.map((r) => Number(r.id))) + 1,
    state: "waiting",
    stars: review.stars,
    title: review.title,
    body: review.body,
    shown_name: open.shownName,
    submitted_at: now,
    about_table: "maker_products",
    about_key: String(found.product.id),
    about_name: open.about,
    about_detail: null,
    subject_key: found.line.id,
    reply: null,
    hide_reason: null,
  });
  found.line["reviewed_at"] = now;
  return true;
}

/** A review as Forms keeps it (the demo's rows, or a test's). */
type Kept = Record<string, unknown>;

const published = <T extends Kept>(rows: readonly T[]): T[] => rows.filter((r) => r["state"] === "published");

function totalsOf(rows: readonly Kept[]): RvTotals | null {
  if (rows.length === 0) return null;
  const bars = [5, 4, 3, 2, 1].map((n) => rows.filter((r) => Number(r["stars"]) === n).length) as unknown as RvTotals["bars"];
  return { count: rows.length, sum: rows.reduce((s, r) => s + Number(r["stars"]), 0), bars };
}

/** Forms' totals rows: the app's (no key) and each piece's, of the published reviews. */
export function demoTotals(rows: readonly Row[]): Row[] {
  const shown = published(rows);
  const keys = [...new Set(shown.map((r) => String(r["about_key"])))];
  const row = (id: number, key: string, of: readonly Kept[]): Row => {
    const t = totalsOf(of)!;
    return { id, about_table: key === "" ? "" : "maker_products", about_key: key, count: t.count, sum: t.sum, c5: t.bars[0], c4: t.bars[1], c3: t.bars[2], c2: t.bars[3], c1: t.bars[4] };
  };
  return shown.length === 0 ? [] : [row(1, "", shown), ...keys.map((key, i) => row(i + 2, key, shown.filter((r) => String(r["about_key"]) === key)))];
}

const newestFirst = (a: Kept, b: Kept) => String(b["submitted_at"]).localeCompare(String(a["submitted_at"])) || Number(b.id) - Number(a.id);

/** The shop's reads of the published reviews, as the reviews module asks them of Forms. */
export function demoReviewSource(rows: () => readonly Kept[]): RvSource {
  return {
    async totals(about) {
      const shown = published(rows());
      return totalsOf(about === null ? shown : shown.filter((r) => String(r["about_key"]) === about));
    },
    async things() {
      const out = new Map<string, RvTotals>();
      const shown = published(rows());
      for (const key of new Set(shown.map((r) => String(r["about_key"])))) out.set(key, totalsOf(shown.filter((r) => String(r["about_key"]) === key))!);
      return out;
    },
    async page(query: RvQuery): Promise<RvPage> {
      const match = published(rows())
        .filter((r) => (query.about === null || String(r["about_key"]) === query.about) && (query.stars === null || Number(r["stars"]) === query.stars))
        .sort(newestFirst);
      const list = match.slice(query.offset, query.offset + query.limit).map(reviewOf);
      return { list, count: query.offset === 0 ? { rows: match.length, atLeast: false } : null };
    },
  };
}
