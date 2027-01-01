/**
 * THE MANIFEST'S LEGAL DUTIES: the
 * `withdrawals` table, the one public write "Cancel a contract" makes and its
 * protections, its receipt e-mail, what the order e-mails carry, the EU switch
 * and its default from the studio's country, and who may do what. Product
 * research, not legal advice.
 */
import { withdrawEntry } from "@adminiumjs/legal-kit/manifest";
import { describe, expect, it } from "vitest";

import { evaluateFormula } from "@adminiumjs/manifest";
import { buildManifest } from "./build.ts";
import { templateOf } from "./emails.ts";
import { OTHERS_KEEP_IT } from "./emails-legal.ts";
import { OUTBOX } from "./outbox.ts";
import { PUBLIC_ACCESS, PUBLIC_REFS, SETTINGS_SELECT } from "./public.ts";
import { ROLES } from "./roles.ts";
import { EU_COUNTRIES, TABLES } from "./tables.ts";

const table = (ref: string) => TABLES.find((t) => t.ref === ref)!;
const column = (t: string, ref: string) => table(t).columns.find((c) => c.ref === ref)!;
type Block = { block: string; id: string; data: Record<string, unknown> };
const blocks = (kind: Parameters<typeof templateOf>[0], tag: Parameters<typeof templateOf>[1] = "en-US") => templateOf(kind, tag).blocks as Block[];

describe("the withdrawals table", () => {
  it("keeps what was typed, as typed, and when Adminium received it; the studio's link and check beside", () => {
    const t = table("withdrawals");
    expect(t.columns.map((c) => c.ref)).toEqual(["id", "number_seq", "number", "name", "order_ref", "scope", "which", "email", "language", "surface", "client_key", "received_at", "order_id", "checked", "checked_at", "checked_by", "staff_note"]);
    expect(column("withdrawals", "received_at").rules).toEqual({ stamp: { set: "now", on: "create" } });
    expect(column("withdrawals", "checked_at").rules).toEqual({ stamp: { set: "now", on: { column: "checked", values: [true] } } });
    expect(column("withdrawals", "checked_by").rules).toEqual({ stamp: { set: "user-name", on: { column: "checked", values: [true] } } });
    expect(column("withdrawals", "order_id")).toMatchObject({ type: "fk", references: "orders", nullable: true });
    expect(column("withdrawals", "surface").nullable).toBe(true);
    expect(t.keep).toEqual({ law: "contract" });
  });

  it("the outbox links a message to it", () => {
    expect(column("messages", "withdrawal_id")).toMatchObject({ type: "fk", references: "withdrawals" });
    expect(OUTBOX.links.withdrawal).toBe("withdrawal_id");
  });
});

describe("'Cancel a contract', the public write", () => {
  const entries = PUBLIC_ACCESS.filter((e) => e.table === "withdrawals") as Record<string, unknown>[];

  it("is legal-kit's: one POST behind the human check, on every surface, capped per address, per IP and per install, for anyone", () => {
    expect(entries).toHaveLength(1);
    const [entry] = entries;
    expect(entry).toEqual(withdrawEntry());
    expect(entry).toMatchObject({ methods: ["POST"], humanCheck: true, everySurface: true, clientKey: "client_key", requires: ["name", "order_ref", "scope", "email"] });
    expect(entry!["anonymous"]).toMatchObject({ perValue: { columns: ["email"], n: 2 }, perIpHour: 3, perKeyHour: 30 });
    expect(entry!["level"]).toBeUndefined();
    expect(entry!["claimedBy"]).toBeUndefined();
    expect(PUBLIC_REFS.withdraw).toBe("maker_withdrawals");
  });

  it("looks nothing up: no order is read, nothing is agreed against one, and only the reference and the time come back", () => {
    const [entry] = entries;
    expect(entry!["agrees"]).toBeUndefined();
    expect(entry!["visibleWith"]).toBeUndefined();
    expect(entry!["writable"]).toEqual(["name", "order_ref", "scope", "which", "email", "language", "client_key"]);
    expect(entry!["select"]).toEqual(["id", "number", "scope", "received_at"]);
    expect(column("withdrawals", "order_id").rules).toBeUndefined();
  });

  it("the shop reads its legal texts and whether its EU parts show, never the owner's own choice", () => {
    expect(SETTINGS_SELECT).toEqual(expect.arrayContaining(["eu_on", "legal_notice", "withdrawal_info", "terms", "privacy"]));
    expect(SETTINGS_SELECT).not.toContain("sells_eu");
  });
});

describe("the EU switch", () => {
  const formula = (column("settings", "eu_on").rules as { formula: never }).formula;
  const on = (row: Record<string, unknown>) => evaluateFormula(formula, row, 0);

  it("left alone it follows the studio's country: on in the EU, off elsewhere and while the country is unset", () => {
    expect(EU_COUNTRIES).toHaveLength(27);
    for (const code of ["DE", "FR", "DK", "CZ", "AT", "SE"]) expect(on({ sells_eu: null, home_country: code }), code).toBe("1");
    for (const code of ["US", "GB", "CH", "NO"]) expect(on({ sells_eu: null, home_country: code }), code).toBeNull();
    expect(on({ sells_eu: null, home_country: null })).toBeNull();
  });

  it("the owner's yes or no wins over the country", () => {
    expect(on({ sells_eu: false, home_country: "DE" })).toBeNull();
    expect(on({ sells_eu: true, home_country: "GB" })).toBe("1");
    expect(on({ sells_eu: true, home_country: null })).toBe("1");
  });

  it("the legal texts are long texts of the settings; the switch has no default, so empty follows the country", () => {
    for (const ref of ["legal_notice", "terms", "privacy", "withdrawal_info"]) {
      expect(column("settings", ref), ref).toMatchObject({ type: "text", nullable: true });
      expect(column("settings", ref).maxLength, ref).toBeUndefined();
    }
    expect(column("settings", "sells_eu")).toMatchObject({ type: "bool", nullable: true });
    expect(column("settings", "sells_eu").default).toBeUndefined();
  });
});

describe("the e-mails", () => {
  it("the receipt goes at once to the address typed, the same e-mail whatever was typed", () => {
    const producer = OUTBOX.producers.find((p) => p.kind === "withdrawal-receipt")!;
    // Legal-kit's producer: at most 50 a day for the install, one past that held until released (the status offers `held`).
    expect(producer).toEqual({ kind: "withdrawal-receipt", link: "withdrawal_id", onCreate: { table: "withdrawals" }, recipient: { column: "email", name: "name", language: "language" }, dailyCap: 50 });
    expect(column("messages", "status").enum).toContain("held");
    const json = JSON.stringify(blocks("withdrawal-receipt"));
    for (const v of ["withdrawal.number", "recipient.name", "withdrawal.order_ref", "withdrawal.scope.label", "withdrawal.received_at", "withdrawal.which"]) expect(json).toContain(`{{${v}}}`);
    expect(json).not.toMatch(/\{\{order\./);
    expect(templateOf("withdrawal-receipt").subject).toBe("We received your cancellation {{withdrawal.number}}");
    expect(templateOf("withdrawal-receipt", "de-DE").subject).toBe("Ihr Widerruf {{withdrawal.number}} ist bei uns eingegangen");
  });

  it.each(["order-received", "order-unpaid", "order-paid"] as const)("%s carries the texts of the version the order was placed under (Adminium's, or for an older order the studio's own), and while EU is on the made-to-design line, its withdrawal information and the model form", (kind) => {
    const b = blocks(kind);
    expect(b.map((x) => x.id).slice(-10)).toEqual(["made-to-design", "terms-title", "terms", "terms-title-kept", "terms-kept", "withdraw-title", "withdraw", "form-title", "form", "guarantee-notice"]);
    const only = (id: string) => b.find((x) => x.id === id)!.data["onlyWith"];
    expect(only("terms-title")).toBe("order.legal.terms");
    expect(only("terms")).toBe("order.legal.terms");
    expect(only("terms-title-kept")).toBe("order.legal_version.terms");
    expect(only("terms-kept")).toBe("order.legal_version.terms");
    for (const id of ["keep-it", "made-to-design", "withdraw-title", "withdraw", "form-title", "form", "guarantee-notice"]) expect(only(id), id).toBe("practice.eu_on");
    expect(b.find((x) => x.id === "terms")!.data["paras"]).toEqual(["{{order.legal.terms}}"]);
    expect(b.find((x) => x.id === "terms-kept")!.data["paras"]).toEqual(["{{order.legal_version.terms}}"]);
    // One of the two is filled for an order, never both: the one it was placed under prints.
    expect(b.find((x) => x.id === "withdraw")!.data["paras"]).toEqual(["{{order.legal.withdrawal_info|}}{{order.legal_version.withdrawal_info|}}"]);
    // The corrected made-to-design line (legal-kit's, V15): no right of withdrawal.
    expect(b.find((x) => x.id === "made-to-design")!.data["paras"]).toEqual(["Made to your design: no right of withdrawal", OTHERS_KEEP_IT["en-US"]]);
    // Only an order with such a piece: one of the studio's own pieces can be sent back, and its e-mail never says otherwise.
    expect((b.find((x) => x.id === "made-to-design") as { showWhen?: unknown }).showWhen).toEqual({ var: "order.with_own_words" });
    // The EU's own notice on the legal guarantee, by its name and the address its QR code leads to.
    expect(b.find((x) => x.id === "guarantee-notice")!.data["paras"]).toEqual(["The EU's notice on the legal guarantee: https://europa.eu/youreurope/citizens/consumers/shopping/guarantees/index_en.htm"]);
    // Never the drafts nor today's published texts: those change after the order, its version does not.
    expect(JSON.stringify(b)).not.toMatch(/practice\.(terms|withdrawal_info|privacy|legal_notice)/);
    expect(JSON.stringify(b)).not.toMatch(/\{\{legal\.(terms|withdrawal_info|privacy|legal_notice)/);
    const form = b.find((x) => x.id === "form")!.data["paras"] as string[];
    expect(form[1]).toBe("To {{legal.business.name}}, {{legal.business.address|}}, {{legal.business.email|}}:");
    expect(form).toContain("Name of consumer(s),");
  });

  it("every copy of an order's confirmation carries its terms, withdrawal information and model form, whoever edited it", () => {
    const templates = buildManifest()["emailTemplates"] as { key: string; mustCarry?: string[] }[];
    for (const kind of ["order-received", "order-unpaid", "order-paid"]) expect(templates.find((t) => t.key === `maker-${kind}`)!.mustCarry, kind).toEqual(["terms", "withdraw", "form", "guarantee-notice"]);
    expect(templates.find((t) => t.key === "maker-proof-ready")!.mustCarry).toBeUndefined();
  });

  it("no other e-mail carries the legal parts", () => {
    for (const kind of ["pay-reminder", "proof-ready", "order-posted", "request-received", "withdrawal-receipt"] as const) {
      expect(blocks(kind).map((x) => x.id), kind).not.toContain("form");
    }
  });

  it("in German the model form is the statutory Anlage 2; in Arabic and Chinese it says it is a translation", () => {
    const de = blocks("order-paid", "de-DE");
    expect(de.find((x) => x.id === "form-title")!.data["text"]).toBe("Muster-Widerrufsformular");
    expect((de.find((x) => x.id === "form")!.data["paras"] as string[])[2]).toMatch(/^Hiermit widerrufe\(n\) ich\/wir/);
    const zh = blocks("order-paid", "zh-CN");
    expect((zh.find((x) => x.id === "form")!.data["paras"] as string[])[0]).toMatch(/^欧盟示范表格的译文，仅供参考。/);
  });

  it("the manifest carries the receipt template in all eight languages", () => {
    const templates = buildManifest()["emailTemplates"] as { key: string; locales: Record<string, unknown> }[];
    const receipt = templates.find((t) => t.key === "maker-withdrawal-receipt")!;
    expect(Object.keys(receipt.locales).sort()).toEqual(["ar-EG", "cs-CZ", "da-DK", "de-DE", "en-US", "fr-FR", "zh-CN", "zh-TW"]);
  });
});

describe("who may do what", () => {
  it("the owner reads, links and checks a cancellation; nobody makes or removes one; the maker and the packer never see one", () => {
    const owner = ROLES.find((r) => r.key === "owner")!;
    expect(owner.permissions.filter((p) => p.startsWith("table:@withdrawals:")).sort()).toEqual(["table:@withdrawals:read", "table:@withdrawals:read_pii", "table:@withdrawals:update"]);
    expect((owner.limits as Record<string, unknown>)["withdrawals"]).toEqual({ writable: ["order_id", "checked", "staff_note"] });
    for (const key of ["maker", "packer"]) expect(ROLES.find((r) => r.key === key)!.permissions.filter((p) => p.includes("withdrawals")), key).toEqual([]);
  });
});

describe("the legal texts, kept by Adminium for each install (0.3.86)", () => {
  const manifest = buildManifest() as Record<string, unknown> & { legal: Record<string, unknown> };

  it("names the four texts, the withdrawal information needed only while the EU parts are on, and the studio as the business", () => {
    expect(manifest.legal).toMatchObject({
      kinds: ["legal_notice", "privacy", "terms", "withdrawal_info"],
      whenEu: ["withdrawal_info"],
      eu: { table: "settings", column: "eu_on" },
      identity: { table: "settings", name: "studio_name", address: ["address"], email: "email", phone: "phone" },
    });
  });

  it("copies the studio's own published versions once, with their numbers, dates and publishers", () => {
    expect(manifest.legal["import"]).toEqual({
      versions: { table: "legal_versions", number: "version", publishedAt: "published_at", publishedBy: "published_by", columns: { legal_notice: "legal_notice", privacy: "privacy", terms: "terms", withdrawal_info: "withdrawal_info" } },
    });
    // The rows stay, read only, for the orders that name them.
    expect(column("orders", "legal_version_id")).toMatchObject({ type: "fk", references: "legal_versions" });
    const owner = ROLES.find((r) => r.key === "owner")!;
    expect(owner.permissions.filter((p) => p.startsWith("table:@legal_versions:"))).toEqual(["table:@legal_versions:read"]);
  });

  it("records the version a new order was placed under, its moment and whether it was taken for the shopper", () => {
    expect(column("orders", "legal_version")).toMatchObject({ type: "text", maxLength: 30, nullable: true, rules: { legalVersion: { acceptedAt: "legal_accepted_at", assumed: "legal_assumed" } } });
    expect(column("orders", "legal_accepted_at")).toMatchObject({ type: "timestamptz", nullable: true });
    expect(column("orders", "legal_accepted_at").rules).toBeUndefined();
    expect(column("orders", "legal_assumed")).toMatchObject({ type: "bool", nullable: true });
    const posts = (PUBLIC_ACCESS as Record<string, unknown>[]).filter((e) => e["table"] === "orders" && (e["methods"] as string[]).includes("POST"));
    expect(posts.length).toBeGreaterThan(0);
    for (const entry of posts) {
      const writable = entry["writable"] as string[];
      expect(writable, "the checkout sends the number it showed").toContain("legal_version");
      expect(writable).not.toContain("legal_version_id");
      expect(writable).not.toContain("legal_accepted_at");
    }
  });

  it("lets the owner write and publish this install's texts and business, and nobody in the studio write an order's", () => {
    const owner = ROLES.find((r) => r.key === "owner")!;
    expect(owner.permissions).toContain("legal:@:edit");
    for (const key of ["maker", "packer"]) expect(ROLES.find((r) => r.key === key)!.permissions, key).not.toContain("legal:@:edit");
    const limits = (owner.limits as unknown as Record<string, { writable: string[]; creatable: string[] }>)["orders"]!;
    for (const ref of ["legal_version_id", "legal_version", "legal_accepted_at", "legal_assumed"]) {
      expect(limits.writable, ref).not.toContain(ref);
      expect(limits.creatable, ref).not.toContain(ref);
    }
  });
});
