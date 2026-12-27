/**
 * Our own van: what the manifest says of Deliveries, what an order and its pieces hand over, what comes back and who
 * may read it.
 */
import { describe, expect, it } from "vitest";

import { AUTOMATIONS } from "./automations.ts";
import { buildManifest } from "./build.ts";
import { DELIVERY_SELECT } from "./public.ts";
import { DELIVERIES, HEARD, HEARS, VAN_ADDRESS, VAN_FEATURE } from "./van.ts";

type Json = Record<string, unknown>;
type Table = { ref: string; columns: (Json & { ref: string; rules?: Json })[]; postings?: Json[]; states?: Json };
type Shipped = Json & {
  addOns: { suggests: { key: string; range: string; checked?: boolean }[]; features: { id: string; requires: string[] }[] };
  requiredSchema: { tables: Table[] };
  publicAccess: (Json & { table: string; select?: string[]; writable?: string[] })[];
  roles: { key: string; limits?: Record<string, { readable?: string[]; writable?: string[]; creatable?: string[] }> }[];
  outbox: { producers: (Json & { kind: string; onChange?: Json })[] };
};
const shipped = buildManifest() as unknown as Shipped;
const table = (ref: string) => shipped.requiredSchema.tables.find((t) => t.ref === ref)!;
const vanPostings = (ref: string) => (table(ref).postings ?? []).filter((p) => p["needs"] === VAN_FEATURE);

describe("Deliveries in the manifest", () => {
  it("is suggested, never required and never ticked, from the release that answers an order", () => {
    expect(shipped.addOns.suggests.find((s) => s.key === DELIVERIES)).toMatchObject({ range: "^1.0.59" });
    expect(shipped.addOns.suggests.find((s) => s.key === DELIVERIES)!.checked ?? false).toBe(false);
    expect(shipped.addOns.features).toContainEqual(expect.objectContaining({ id: VAN_FEATURE, requires: [DELIVERIES] }));
  });

  it("is handed an order once, when it is ready, and never as it moves on to posted", () => {
    const [stop, address] = vanPostings("orders");
    const [line] = vanPostings("order_lines");
    expect([stop!["post"], line!["post"]]).toEqual([{ on: { to: ["ready"] } }, { on: { to: ["ready"] } }]);
    expect(address!["onChange"]).toBe("repost");
    for (const posting of [stop!, address!, line!]) expect(posting["reverse"]).toEqual({ on: { to: ["making"], from: ["ready"] } });
    // A cancelled piece is not in the parcel.
    expect(line!["unlessSet"]).toBe("cancelled_at");
  });

  it("never hands the van the words on a piece, nor the shopper's note", () => {
    const told = [...vanPostings("orders"), ...vanPostings("order_lines")].flatMap((p) => Object.values(p["map"] as Json));
    for (const kept of ["lettering", "summary", "note", "cancel_reason"]) expect(told, kept).not.toContain(kept);
    const madeOf = JSON.stringify(table("order_lines").columns.find((c) => c.ref === "made_of")!.rules);
    for (const kept of ["lettering", "summary"]) expect(madeOf, kept).not.toContain(kept);
  });
});

describe("removing a customer", () => {
  it("reaches the stops made of their orders, from the studio and from their own page", () => {
    const people = (shipped["people"] as { table: string; copies: Json[] }[]).find((p) => p.table === "customers")!;
    expect(people.copies).toContainEqual({ posting: "van" });
    expect(vanPostings("orders").map((p) => p["id"])).toContain("van");
    expect(shipped.publicAccess.find((e) => e.table === "customers")!["forget"]).toMatchObject({ copies: true });
  });
});

describe("what Deliveries answers", () => {
  const orders = table("orders");
  it("has a column for each thing it hears: empty until an answer comes, and nobody's to type", () => {
    for (const ref of HEARD) {
      const column = orders.columns.find((c) => c.ref === ref)!;
      expect(column["nullable"], ref).toBe(true);
      expect(column["default"], ref).toBeUndefined();
      expect(Object.keys(column.rules!).filter((word) => word !== "personal" && word !== "enumLabels"), ref).toEqual([]);
    }
    for (const entry of shipped.publicAccess) for (const ref of HEARD) expect(entry.writable ?? [], ref).not.toContain(ref);
    for (const role of shipped.roles) {
      const limit = role.limits?.["orders"];
      if (limit === undefined) continue;
      expect(limit.writable, role.key).toBeDefined();
      for (const ref of [...HEARD, "van_left_at"]) expect([...(limit.writable ?? []), ...(limit.creatable ?? [])], `${role.key} ${ref}`).not.toContain(ref);
    }
  });

  it("reaches the customer as days, times and a figure: never a reason in the studio's own words, nor the stop's state", () => {
    const shown = new Set(shipped.publicAccess.filter((e) => e.table === "orders").flatMap((e) => e.select ?? []));
    for (const ref of DELIVERY_SELECT) expect(shown.has(ref), ref).toBe(true);
    for (const kept of ["delivery_note", "delivery_state", "van_receipt"]) expect(shown.has(kept), kept).toBe(false);
    expect(Object.keys(HEARS)).toContain("delivery_note");
  });
});

describe("an order that goes with the van", () => {
  it("is posted by Adminium, once, when the driver set off, and by the studio only where the van had handed it over", () => {
    expect(AUTOMATIONS).toHaveLength(1);
    const { trigger, graph } = AUTOMATIONS[0]!;
    expect(trigger).toMatchObject({ table: "orders", changedColumn: "delivery_stage", when: [{ op: "gt", right: 2 }, { op: "is", right: "ready" }] });
    expect(graph.nodes[1]).toMatchObject({ action: { kind: "record.update", values: { status: "posted" } } });
    const moves = (table("orders").states as { moves: Record<string, unknown[]> }).moves;
    expect(moves["making"]).toContainEqual({ to: "posted", requires: { where: [{ column: "in_person", eq: 1 }] } });
  });

  it("gets no posted e-mail while Deliveries tells its customer, and is asked for a review only once delivered", () => {
    const on = (kind: string) => shipped.outbox.producers.filter((p) => p.kind === kind);
    expect(on("order-posted").map((p) => JSON.stringify(p.onChange?.["where"]))).toEqual([expect.stringContaining('"van_tells"')]);
    for (const kind of ["review-request", "review-reminder"]) {
      expect(on(kind).some((p) => p.onChange?.["column"] === "delivery_state" && p.onChange["to"] === "delivered"), kind).toBe(true);
    }
  });

  it("is never one that goes abroad: neither can be switched on while the other is", () => {
    const service = table("postage_services").columns;
    for (const ref of ["own_van", "abroad"]) {
      expect((service.find((c) => c.ref === ref)!.rules!["changes"] as Json[])[0], ref).toEqual({ to: [true], while: { column: "both_ways", in: [0] } });
    }
  });

  it("has its address held by one figure alone, for every writer", () => {
    const { lock } = table("orders").states as { lock: { except: string[] } };
    for (const ref of VAN_ADDRESS) {
      expect(lock.except, ref).toContain(ref);
      expect(table("orders").columns.find((c) => c.ref === ref)!.rules!["changes"], ref).toEqual([{ while: { column: "address_open", in: [1] } }]);
    }
  });
});
