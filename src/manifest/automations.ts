/**
 * What Adminium does by itself for the studio: one rule, and only for an order that goes with the studio's own van.
 *
 * Nobody presses "Hand it over" for the van's: the order is posted when Deliveries says the driver has set off for its
 * door, or, where nobody pressed that, when it was handed over or could not be. Its pieces follow within minutes
 * (`order_lines.states.timed`), by the moment this writes.
 */
import { l } from "./labels.ts";
import { STAGES } from "../van.ts";

export const AUTOMATIONS = [
  {
    key: "van-order-posted",
    name: l("Our own van set off with an order: it is posted"),
    description: l("Moves an order that is ready to Posted when Deliveries says the driver has set off for it, handed it over or could not. A failed delivery changes nothing else: the studio decides."),
    enabled: true,
    trigger: {
      kind: "record",
      event: "updated",
      table: "orders",
      changedColumn: "delivery_stage",
      when: [
        { left: { field: "delivery_stage" }, op: "gt", right: STAGES.onVan },
        { left: { field: "status" }, op: "is", right: "ready" },
      ],
    },
    graph: {
      version: 1,
      nodes: [
        { id: "t", kind: "trigger", title: l("The van set off with an order") },
        { id: "posted", kind: "action", title: l("Mark it posted"), action: { kind: "record.update", values: { status: "posted", van_left_at: { now: true } } } },
      ],
    },
  },
];
