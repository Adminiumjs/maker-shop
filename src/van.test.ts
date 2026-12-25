import { describe, expect, it } from "vitest";

import { areasOf, partOf, roundDay, vanDay, vanGoesTo, vanState } from "./van.ts";

const TODAY = "2026-08-06";
const van = (more: Record<string, unknown>) => ({ by_van: true, status: "ready", ...more });

describe("where the van goes", () => {
  it("reads beginnings of postcodes, however they are typed", () => {
    expect(areasOf(" 37, bs3 ;\n10-12")).toEqual(["37", "BS3", "1012"]);
    expect(vanGoesTo("37, 34", "37073")).toBe(true);
    expect(vanGoesTo("37, 34", "80331")).toBe(false);
  });
  it("goes everywhere at home without an area, and nowhere yet without a postcode", () => {
    expect(vanGoesTo(null, "37073")).toBe(true);
    expect(vanGoesTo("", "")).toBe(true);
    expect(vanGoesTo("37", " ")).toBe(false);
  });
  it.each([
    ["BS1", "BS1 4DJ", true],
    ["BS1", "bs16 1qy", false],
    ["BS", "BS16 1QY", true],
    ["BS16 1", "BS16 1QY", true],
    ["BS16 1", "BS16 2QY", false],
    ["W1", "W1A 1AA", true],
    ["W1", "W11 1AA", false],
  ])("%s and %s: %s", (area, code, goes) => {
    expect(vanGoesTo(area, code)).toBe(goes);
  });
});

describe("where an order is", () => {
  it("says nothing of another delivery, or before it is ready", () => {
    expect(vanState({ status: "ready" }, TODAY)).toBeNull();
    expect(vanState(van({ status: "making", delivery_stage: 0 }), TODAY)).toBeNull();
  });
  it("waits until a round has it, and again once that round's day went by without it", () => {
    expect(vanState(van({}), TODAY)).toBe("waits");
    expect(vanState(van({ delivery_stage: 1, delivery_day: TODAY }), TODAY)).toBe("set");
    expect(vanState(van({ delivery_stage: 1, delivery_day: "2026-08-05" }), TODAY)).toBe("waits");
    expect(roundDay({ delivery_day: "2026-08-05" }, TODAY)).toBeNull();
  });
  it.each([[0, "stopped"], [2, "van"], [3, "way"], [4, "delivered"], [5, "failed"]])("stage %s is %s", (stage, state) => {
    expect(vanState(van({ status: "posted", delivery_stage: stage }), TODAY)).toBe(state);
  });
  it("reads a delivery in part, and nothing else as one", () => {
    expect(partOf("3/6")).toEqual({ some: "3", all: "6" });
    for (const other of ["door", "3 of 6", null, "1/2/3"]) expect(partOf(other)).toBeNull();
  });
});

describe("the van's day of an order", () => {
  it("is the likely one, then the one worked out as it was ready, and none while it waits for its payment", () => {
    expect(vanDay(van({ est_van_day: "2026-08-12" }))).toBe("2026-08-12");
    expect(vanDay(van({ status: "ready", est_van_day: "2026-08-12", van_day: "2026-08-08" }))).toBe("2026-08-08");
    expect(vanDay(van({ status: "making", est_van_day: "2026-08-12", van_day: "2026-08-08" }))).toBe("2026-08-12");
    expect(vanDay(van({ pay_mode: 2, pay_hold: 1, est_van_day: "2026-08-12" }))).toBeNull();
    expect(vanDay(van({ pay_mode: 2, pay_hold: 0, est_van_day: "2026-08-12", paid_van_day: "2026-08-14" }))).toBe("2026-08-14");
    expect(vanDay({ est_van_day: "2026-08-12" })).toBeNull();
  });
});
