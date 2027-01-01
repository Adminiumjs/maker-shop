/**
 * AN ORDER'S OWN FIGURES: the VAT in its total, the receipt's rows, and the currency its amounts are in.
 *
 * Until 0.2.23 a studio that charges VAT had no place to say so and its receipt named none; an order kept no currency,
 * so its e-mails, its page and its receipt changed theirs when the studio changed Adminium's.
 */
import { evaluateFormula } from "@adminiumjs/manifest";
import { describe, expect, it } from "vitest";

import { DOCUMENTS } from "./documents.ts";
import { templateOf } from "./emails.ts";
import { ORDER_SELECT, PLACED_SELECT, SETTINGS_SELECT } from "./public.ts";
import { TABLES } from "./tables.ts";

const column = (table: string, ref: string) => TABLES.find((t) => t.ref === table)!.columns.find((c) => c.ref === ref)!;
const mapping = DOCUMENTS.find((one) => one.kind === "receipt")!.mapping as unknown as Record<string, { column: string }>;

function paper(total: string, postage: string | null, rate: string | null) {
  const row: Record<string, unknown> = { total, postage, vat_rate: rate };
  for (const ref of ["tax", "receipt_postage", "receipt_pieces"]) row[ref] = evaluateFormula(column("orders", ref).rules!["formula"] as never, row, 2);
  const at = (slot: string) => Number(row[mapping[slot]!.column] ?? 0);
  return { pieces: at("subtotal"), delivery: at("delivery"), rate: at("taxRate"), tax: at("tax"), total: at("total") };
}

describe("the receipt's figures", () => {
  it("name the VAT in the total at the order's rate, with the pieces and the postage before it", () => {
    expect(paper("124.95", "5.95", "19")).toEqual({ pieces: 100, delivery: 5, rate: 19, tax: 19.95, total: 124.95 });
  });

  it("are the prices themselves, and no tax, where the studio charges none", () => {
    expect(paper("38.20", "4.20", null)).toEqual({ pieces: 34, delivery: 4.2, rate: 0, tax: 0, total: 38.2 });
  });

  it("add up to the total to the cent, whatever the prices are", () => {
    for (const total of ["0.01", "9.99", "129.00", "333.33", "1234.57"]) for (const postage of [null, "0.00", "4.90"]) for (const rate of [null, "5.5", "7", "20", "25"]) {
      if (Number(postage ?? 0) > Number(total)) continue;
      const one = paper(total, postage, rate);
      expect(Math.round((one.pieces + one.delivery + one.tax) * 100), `${total} with ${String(postage)} at ${String(rate)}`).toBe(Math.round(one.total * 100));
    }
  });

  it("keep the rate the order was placed with: the settings fill it once, and no shopper writes it", () => {
    expect(column("orders", "vat_rate").rules).toMatchObject({ default: { from: { table: "settings", column: "vat_rate" } } });
    expect(SETTINGS_SELECT).toContain("vat_rate");
    for (const ref of ["vat_rate", "tax", "currency"]) expect(PLACED_SELECT, ref).toContain(ref);
  });

  it.each(["order-received", "order-unpaid", "order-paid"] as const)("%s says the VAT where the order has a rate, and nothing of it where it has none", (kind) => {
    const block = templateOf(kind).blocks.find((b) => b.id === "vat")!;
    expect(block.data).toEqual({ lines: [{ label: "Including VAT", amount: "{{order.tax}}" }], onlyWith: "order.vat_rate" });
  });
});

describe("what an order's amounts are in", () => {
  const currency = (row: Record<string, unknown>) => evaluateFormula(column("orders", "currency").rules!["formula"] as never, { pay_online: false, paid_in: null, placed_in: null, ...row }, 0);

  it("is what it was paid in, else what it was placed in", () => {
    expect(currency({ placed_in: "GBP" })).toBe("GBP");
    expect(currency({ pay_online: true, placed_in: "GBP", paid_in: "EUR" })).toBe("EUR");
    expect(currency({ placed_in: "GBP", paid_in: "EUR" })).toBe("EUR");
  });

  it("is left open while it waits to be paid online, so the page, the e-mail and the payment page say the same", () => {
    expect(currency({ pay_online: true, placed_in: "GBP" })).toBeNull();
  });

  it("is open on an order from before that was never paid online, and its lines follow their order", () => {
    expect(currency({})).toBeNull();
    expect(column("order_lines", "currency").rules).toMatchObject({ copy: { via: "order_id", from: "currency", mode: "always", follow: true } });
    expect(ORDER_SELECT).toContain("currency");
  });
});
