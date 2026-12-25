/**
 * An order that goes with the studio's own van, read for a screen (the studio's and the shopper's). What is known of
 * the delivery is what Deliveries, the add-on that plans the rounds, last said of its stop; `stage` is the one figure
 * to go by: a stop taken back while the van is out keeps its state and says 0 here. Nothing heard is not "not delivered".
 */
export type VanRow = Record<string, unknown>;

/** Whether a customer's removal in the studio reaches the stop by itself. No Adminium in reach carries it yet, so the studio's screen says what to do by hand. */
export const REMOVAL_REACHES_DELIVERIES: boolean = false;

/** How far a stop is, as Deliveries counts it. */
export const STAGES = { stopped: 0, waiting: 1, onVan: 2, onWay: 3, delivered: 4, failed: 5 } as const;

const has = (value: unknown): boolean => value !== null && value !== undefined && value !== "";
const yes = (value: unknown): boolean => value === true || value === 1 || value === "1";
const day = (value: unknown): string | null => (has(value) ? String(value).slice(0, 10) : null);

export const isVan = (order: VanRow): boolean => yes(order["by_van"]);
/** How far its stop is, or null while nothing was heard. */
export const stageOf = (order: VanRow): number | null => (has(order["delivery_stage"]) ? Number(order["delivery_stage"]) : null);

/** The day its round drives, while that day is still to come. One that went by without the order says nothing any more: it waits for a new day. */
export function roundDay(order: VanRow, today: string): string | null {
  const planned = day(order["delivery_day"]);
  return planned === null || planned < today ? null : planned;
}

export type VanState = "waits" | "set" | "van" | "way" | "delivered" | "failed" | "stopped";

/**
 * Where the van is with an order that is made, as its customer reads it; null for one that needs no line (another
 * delivery, still being made, cancelled).
 */
export function vanState(order: VanRow, today: string): VanState | null {
  const status = String(order["status"] ?? "");
  if (!isVan(order) || !["ready", "posted"].includes(status)) return null;
  switch (stageOf(order)) {
    case STAGES.stopped:
      return "stopped";
    case STAGES.onVan:
      return "van";
    case STAGES.onWay:
      return "way";
    case STAGES.delivered:
      return "delivered";
    case STAGES.failed:
      return "failed";
    default:
      return roundDay(order, today) === null ? "waits" : "set";
  }
}

/** The van's likely day of an order: counted from its last piece once it is ready, else from the day it is to be ready. Null while it waits for its payment. */
export function vanDay(order: VanRow): string | null {
  if (!isVan(order)) return null;
  // While it is made, that column says the day of the pieces made so far.
  if (has(order["van_day"]) && ["ready", "posted"].includes(String(order["status"] ?? ""))) return day(order["van_day"]);
  if (Number(order["pay_mode"] ?? 0) !== 2) return day(order["est_van_day"]);
  return Number(order["pay_hold"] ?? 0) === 1 ? null : (day(order["paid_van_day"]) ?? day(order["est_van_day"]));
}

/** How a delivery ended, by the figure the order keeps of it (`delivery_how`); null for a reason only the studio knows. */
export const HOW = { door: 1, neighbour: 2, left: 3, counter: 4, nobody: 5, part: 6 } as const;
export const howOf = (order: VanRow): number | null => (has(order["delivery_how"]) ? Number(order["delivery_how"]) : null);

/** "3/6" as Deliveries writes that only some of it was handed over; null for anything else. */
export function partOf(note: unknown): { some: string; all: string } | null {
  const found = /^(\d+)\/(\d+)$/.exec(String(note ?? "").replace(/\s/g, ""));
  return found === null ? null : { some: found[1]!, all: found[2]! };
}

// ── where it goes ───────────────────────────────────────────────────────────

const plain = (value: string): string => value.toUpperCase().replace(/[^\p{L}\p{N}]/gu, "");
/** A whole British postcode: its town part, then a figure and two letters. */
const BRITISH = /^([A-Z]{1,2}\d[A-Z\d]?)(\d[A-Z]{2})$/;

/** The postcodes a van's delivery goes to, as the studio wrote them: "37, BS3" is two beginnings. */
export const areasOf = (area: unknown): string[] =>
  String(area ?? "")
    .split(/[,;\n]/)
    .map(plain)
    .filter(Boolean);

/** The same postcodes as a reader sees them listed: "37, BS3". */
export const areasSaid = (area: unknown): string =>
  String(area ?? "")
    .split(/[,;\n]/)
    .map((one) => one.trim())
    .filter(Boolean)
    .join(", ");

/**
 * Whether the van goes to a postcode: it begins with one of the area's, and an area with none goes everywhere at home.
 * "BS1" is that part of a British town and never BS16, though a bare "BS" is all of it. An empty postcode is no answer yet.
 */
export function vanGoesTo(area: unknown, postcode: unknown): boolean {
  const areas = areasOf(area);
  if (areas.length === 0) return true;
  const code = plain(String(postcode ?? ""));
  if (code === "") return false;
  const british = BRITISH.exec(code);
  return areas.some((one) => {
    if (!code.startsWith(one)) return false;
    if (british === null || !/\d$/.test(one)) return true;
    const town = british[1]!;
    // "W1" has parts of its own (W1A); "BS1" stops before BS16; "BS16 1" is a part of BS16.
    return one.length > town.length || one === town || /^[A-Z]$/.test(town.slice(one.length));
  });
}
