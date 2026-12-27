/**
 * `manifest.json` is written from `src/manifest/` (`npm run manifest`), and
 * this is what keeps the two from drifting: an edit to a module that was not
 * written out, or a hand edit to the file, fails here with the fix named.
 *
 * It also holds the manifest's own promises that the validator cannot see:
 * every price, weight and date is Adminium's; a shopper reads nothing of
 * anybody else's and nothing the studio keeps to itself; the Customiser is
 * bound as its README asks; the studio's roles write only what their work
 * needs.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { buildManifest, CUSTOMER_ROUTES, manifestText } from "./build.ts";
import { untranslated } from "./labels.ts";
import { DESIGN_POSTING } from "./postings.ts";
import { PUBLIC_REFS } from "./public.ts";
import { VAN_ON_LINES } from "./van.ts";
import UNTRANSLATED from "./untranslated-labels.json" with { type: "json" };

const FILE = join(__dirname, "..", "..", "manifest.json");

type Json = Record<string, unknown>;
type Entry = Json & { table: string; methods: string[]; key?: string; select?: string[] };
const manifest = buildManifest() as Json & {
  requiredSchema: { prefixed: boolean; tables: (Json & { ref: string; columns: (Json & { ref: string })[] })[] };
  publicAccess: Entry[];
  roles: (Json & { key: string; permissions: string[]; limits?: Record<string, Json>; tables?: Json[] })[];
  addOns: { requires: Json[]; suggests: Json[] };
  people: (Json & { copies: Json[] })[];
};
const table = (ref: string) => manifest.requiredSchema.tables.find((t) => t.ref === ref)!;
const column = (t: string, c: string) => table(t).columns.find((col) => col.ref === c)!;
const rules = (t: string, c: string) => (column(t, c)["rules"] ?? {}) as Json;
const role = (key: string) => manifest.roles.find((r) => r.key === key)!;

describe("manifest.json is what src/manifest/ writes", () => {
  it("is byte for byte the modules' output — run `npm run manifest` after changing them", () => {
    expect(readFileSync(FILE, "utf8") === manifestText()).toBe(true);
  });

  it("is prefixed, keyed maker, at 0.2.22, and needs the engine that reads its rules", () => {
    expect(manifest.requiredSchema.prefixed).toBe(true);
    expect(manifest["key"]).toBe("maker");
    expect(manifest["version"]).toBe("0.2.22");
    expect((manifest["compatibility"] as Json)["minAdminiumVersion"]).toBe("0.4.17");
    // Both sides may be installed once per database.
    expect((manifest["frontends"] as Json[]).map((f) => [f["side"], f["instances"]])).toEqual([["staff", true], ["customer", true]]);
  });

  it("holds its English-only labels to the list recorded, so a new one cannot slip in untranslated", () => {
    buildManifest();
    expect(untranslated()).toEqual(UNTRANSLATED);
  });
});

describe("selling abroad", () => {
  const publicEntries = manifest["publicAccess"] as Json[];
  const orders = (manifest["shipping"] as { orders: Json[] }).orders[0]!;

  it("declares what a customer paid a unit, which a line's quantity multiplies to its total", () => {
    expect((orders["customs"] as { lines: Json }).lines).toMatchObject({ table: "order_lines", order: "order_id", quantity: "qty", unitValue: "each_with_features", description: "product_name" });
    expect(rules("order_lines", "each_with_features")["formula"]).toEqual({ add: ["each", { mul: [{ coalesce: ["features_each", 0] }, { coalesce: ["pieces_per_unit", 1] }] }] });
    expect(rules("order_lines", "line_total")["formula"]).toEqual({ add: [{ mul: ["each", "qty"] }, { coalesce: ["features_total", 0] }] });
    expect(rules("order_lines", "features_total")["formula"]).toEqual({ mul: [{ coalesce: ["features_each", 0] }, "pieces"] });
  });

  it("takes an order's country from its delivery, and never from the shopper", () => {
    expect(rules("orders", "country")["copy"]).toEqual({ via: "service_id", from: "country", mode: "default" });
    expect(rules("orders", "country")["default"]).toBeDefined();
    for (const entry of publicEntries) expect((entry["writable"] as string[] | undefined) ?? []).not.toContain("country");
  });

  it("needs a phone on a parcel abroad, and shows it on no public read", () => {
    expect(rules("orders", "phone")["requiredWhen"]).toEqual({ column: "abroad", in: [true] });
    expect(rules("orders", "phone")["validation"]).toEqual({ format: "phone" });
    // Orders are kept for tax, but a phone is not part of that record: erasing the person takes it.
    expect(manifest.people[0]!.copies.find((c) => c["table"] === "orders" && c["column"] === "phone")?.["evenIfKept"]).toBe(true);
    for (const entry of publicEntries.filter((e) => e["table"] === "orders")) expect((entry["select"] as string[] | undefined) ?? []).not.toContain("phone");
  });
});

describe("every price, weight and date is Adminium's", () => {
  it("prices a line from its product and the product's own options", () => {
    expect(rules("order_lines", "unit_price")["copy"]).toEqual({ via: "product_id", from: "price", mode: "always" });
    for (const [link, kind] of [["material_id", "material"], ["size_id", "size"], ["finish_id", "finish"]] as const) {
      expect(rules("order_lines", link)["linkable"]).toEqual({
        where: [{ column: "kind", eq: kind }, { column: "active", eq: true }],
        same: [{ column: "product_id", as: "product_id" }],
      });
    }
    expect(rules("order_line_features", "option_id")["linkable"]).toEqual({
      where: [{ column: "kind", eq: "feature" }, { column: "active", eq: true }],
      same: [{ column: "product_id", as: "line_id.product_id" }],
    });
  });

  it("picks the product's quantity break and the postage rate by band", () => {
    expect(rules("order_lines", "break_id")["band"]).toEqual({ table: "options", min: "break_from", value: "qty", scope: [{ column: "product_id", equals: "product_id" }] });
    // Only an offered break has a quantity the band reads: one switched off, or another kind of option, has none.
    expect(rules("options", "break_from")["formula"]).toEqual({ if: [{ and: [{ eq: ["kind", "break"] }, { eq: ["active", true] }] }, "min_qty", { div: [0, 0] }] });
    expect(rules("orders", "postage_rate_id")["band"]).toMatchObject({ table: "postage_rates", value: "weight_g", scope: [{ column: "service_id", equals: "service_id" }] });
    expect(rules("orders", "postage")["copy"]).toEqual({ via: "postage_rate_id", from: "price", mode: "always" });
  });

  it("keeps a customising feature flat a piece, outside the break", () => {
    expect(rules("order_lines", "features_total")["formula"]).toEqual({ mul: [{ coalesce: ["features_each", 0] }, "pieces"] });
    expect(rules("order_lines", "line_total")["formula"]).toEqual({ add: [{ mul: ["each", "qty"] }, { coalesce: ["features_total", 0] }] });
  });

  it("dates a line's post-by in studio days from the order coming in, with the cut-off and the closures", () => {
    const set = ((rules("order_lines", "post_by")["stamp"] as Json)["set"] as Json)["addWorkingDays"];
    expect(set).toEqual({
      from: "placed_at",
      days: "lead_days",
      weekdays: "studio_days",
      cutoff: "cutoff",
      closures: { table: "closures", from: "from_date", to: "to_date", active: "active" },
    });
    expect(rules("orders", "post_by")["rollup"]).toEqual({ from: "order_lines", via: "order_id", latest: { of: "post_by", by: "post_by" } });
    const settings = manifest["settings"] as Json[];
    expect(settings.map((s) => [s["key"], s["default"]])).toEqual([["studio_days", "tue,wed,thu,fri,sat"], ["cutoff", "17:00"], ["van_days", "tue,wed,thu,fri,sat"]]);
  });

  it("numbers orders without gaps, from the settings' first number and prefix", () => {
    expect(rules("orders", "number_seq")["sequence"]).toEqual({ gapless: true, startSetting: { table: "settings", column: "first_order_number" } });
    expect(rules("orders", "number")["format"]).toEqual({ from: "number_seq", prefixSetting: { table: "settings", column: "ref_prefix" } });
  });
});

describe("the Customiser is bound as its README asks", () => {
  it("requires it at the release that carries it, and names the page its saved-design mail opens", () => {
    expect(manifest.addOns.requires).toEqual([expect.objectContaining({ key: "customiser", range: "^1.0.26" })]);
    expect(CUSTOMER_ROUTES.customiserDesign).toBe("/design");
    expect(manifest.addOns.suggests.map((s) => s["key"])).toEqual(["shipping-dhl", "shipping-shippo", "barcode-labels", "inventory", "invoices", "forms", "holiday-calendars", "deliveries"]);
  });

  it("links a product to its base, and a line to its design by the design's code only", () => {
    expect(rules("products", "base_id")["addOnLink"]).toEqual({ addOn: "customiser", table: "bases" });
    expect(rules("order_lines", "design_id")).toEqual({
      addOnLink: { addOn: "customiser", table: "designs" },
      lookup: { from: "design_code", table: { addOn: "customiser", table: "designs" }, column: "code" },
    });
    const create = manifest.publicAccess.find((e) => e.table === "orders" && e.methods.includes("POST"))!;
    const lines = (create["children"] as Json)["order_lines"] as Json;
    expect(lines["writable"]).toContain("design_code");
    expect(lines["writable"]).not.toContain("design_id");
  });

  it("checks the design a line names against the features it pays for, and posts it when the line is made", () => {
    expect(table("order_lines")["check"]).toEqual({ by: { addOn: "customiser" }, design: "design_id", paid: { table: "order_line_features", via: "line_id", feature: "feature" } });
    expect(table("order_lines")["postings"]).toEqual([DESIGN_POSTING, ...VAN_ON_LINES]);
    expect(rules("options", "feature_id")["addOnLink"]).toEqual({ addOn: "customiser", table: "features" });
  });

  it("copies a person onto the words on their lines, and what they asked to change on a proof and its picture", () => {
    const own = manifest.people[0]!.copies.filter((c) => c["table"] === "order_lines" || c["table"] === "proofs");
    expect(own).toEqual([
      { table: "order_lines", column: "lettering", holds: "details", via: "customer_id" },
      { table: "order_lines", column: "summary", holds: "details", via: "customer_id" },
      { table: "proofs", column: "change_note", holds: "details", via: "customer_id" },
      { table: "proofs", column: "picture", holds: "details", via: "customer_id" },
    ]);
    expect(rules("order_lines", "customer_id")["copy"]).toEqual({ via: "order_id", from: "customer_id", mode: "always" });
    expect(rules("proofs", "customer_id")["copy"]).toEqual({ via: "line_id", from: "customer_id", mode: "always" });
  });

  it("copies a person onto the designs their lines name, their versions and files", () => {
    const copies = manifest.people[0]!.copies.filter((c) => c["addOn"] === "customiser");
    expect(copies).toEqual([
      { addOn: "customiser", table: "designs", column: "email", holds: "email", via: "order_lines.design_id" },
      { addOn: "customiser", table: "designs", column: "values", holds: "details", via: "order_lines.design_id" },
      { addOn: "customiser", table: "designs", column: "logo_file", holds: "details", via: "order_lines.design_id" },
      { addOn: "customiser", table: "designs", column: "photo_file", holds: "details", via: "order_lines.design_id" },
      { addOn: "customiser", table: "design_versions", column: "values", holds: "details", via: "order_lines.design_id", from: ["design_id"] },
      { addOn: "customiser", table: "design_versions", column: "proof_file", holds: "details", via: "order_lines.design_id", from: ["design_id"] },
      { addOn: "customiser", table: "version_files", column: "file", holds: "details", via: "order_lines.design_id", from: ["version_id", "design_id"] },
    ]);
  });
});

describe("a shopper reads nothing of anyone else's, and nothing the studio keeps", () => {
  const NEVER = ["link_token", "client_key", "customer_id", "number_seq", "number_code", "posted_by", "sent_by", "made_by", "staff_note", "reminded_at", "may_email"];
  const selects = (e: Json): string[] => [
    ...((e["select"] as string[] | undefined) ?? []),
    ...Object.values((e["children"] ?? {}) as Record<string, Json>).flatMap((child) => [
      ...((child["select"] as string[] | undefined) ?? []),
      ...Object.values((child["children"] ?? {}) as Record<string, Json>).flatMap((grand) => (grand["select"] as string[] | undefined) ?? []),
    ]),
  ];

  it("never selects a link code, a retry key, a stamp of who, or a studio note", () => {
    for (const entry of manifest.publicAccess) {
      for (const name of NEVER) expect(selects(entry), `${entry.table} ${entry.methods.join(",")}`).not.toContain(name);
    }
  });

  it("counts a look at one piece for the Visitors tab, and nothing else", () => {
    const counted = manifest.publicAccess.filter((e) => e["counted"] !== undefined);
    expect(counted.map((e) => [e.key ?? "customer", e.table, e["counted"]])).toEqual([["customer", "products", "Products"]]);
    // Only an entry anyone reads, that only reads: never a shopper's own row.
    expect(counted[0]!.methods).toEqual(["GET"]);
    for (const word of ["claim", "claimedBy", "visibleWith", "level"]) expect(counted[0]![word], word).toBeUndefined();
  });

  it("reads orders only through a signed-in shopper, or one order by its own link", () => {
    for (const entry of manifest.publicAccess.filter((e) => e.table === "orders" && e.methods.includes("GET"))) {
      const claimed = entry["claimedBy"] !== undefined && entry["level"] === "verified";
      const own = entry.key === "order" && (entry["claim"] as Json | undefined)?.["own"] === true;
      expect(claimed || own).toBe(true);
    }
  });

  it("answers a proof only to approve it or ask for a change, while it waits", () => {
    const answers = manifest.publicAccess.filter((e) => e.table === "proofs");
    expect(answers.map((e) => e.key ?? "customer")).toEqual(["customer", "order"]);
    for (const entry of answers) {
      expect(entry["writable"]).toEqual(["state", "change_note"]);
      expect(entry["writableValues"]).toEqual({ state: ["approved", "change_asked"] });
      expect(entry["writableWhen"]).toEqual({ state: ["sent"] });
    }
  });

  it("finds a problem's order only among the orders sent to the address it gives", () => {
    expect(rules("problem_reports", "order_id")["lookup"]).toEqual({ from: "order_ref", table: "orders", column: "number_code", scope: [{ column: "email", equals: "email" }] });
  });

  it("prints a receipt whose each times how many is the line's total, the features named under it, and no postage as tax", () => {
    const receipt = (manifest["documents"] as (Json & { kind: string; mapping: Record<string, Json> })[]).find((d) => d.kind === "receipt")!;
    const lines = (receipt.mapping["items"]!["collections"] as Json[])[0]!;
    expect(lines["columns"]).toMatchObject({ qty: "qty", rate: "each_with_features", amount: "line_total", options: { list: { table: "order_line_features", via: "line_id", column: "name", orderBy: "id" } } });
    // line_total = each × qty + features a piece × pieces, and pieces = qty × pieces a unit: so each_with_features × qty is it.
    expect(rules("order_lines", "line_total")["formula"]).toEqual({ add: [{ mul: ["each", "qty"] }, { coalesce: ["features_total", 0] }] });
    expect(rules("order_lines", "features_total")["formula"]).toEqual({ mul: [{ coalesce: ["features_each", 0] }, "pieces"] });
    expect(rules("order_lines", "pieces")["formula"]).toEqual({ mul: ["qty", { coalesce: ["pieces_per_unit", 1] }] });
    expect(rules("order_lines", "each_with_features")["formula"]).toEqual({ add: ["each", { mul: [{ coalesce: ["features_each", 0] }, { coalesce: ["pieces_per_unit", 1] }] }] });
    // A tax the add-on would otherwise take as the total less the pieces, which is the postage.
    expect([receipt.mapping["subtotal"], receipt.mapping["tax"], receipt.mapping["total"]]).toEqual([{ column: "pieces_total" }, { column: "tax" }, { column: "total" }]);
    expect(rules("orders", "tax")["formula"]).toEqual({ mul: [{ coalesce: ["total", 0] }, 0] });
  });

  it("counts a customer's orders and what they were charged without the cancelled ones", () => {
    expect(rules("customers", "order_count")["rollup"]).toEqual({ from: "orders", via: "customer_id", count: true, unlessSet: "cancelled_at" });
    expect(rules("customers", "spent")["rollup"]).toEqual({ from: "orders", via: "customer_id", sum: "total", unlessSet: "cancelled_at" });
    expect(rules("orders", "cancelled_at")["stamp"]).toEqual({ set: "now", on: { column: "status", values: ["cancelled"] } });
  });

  it("keeps every address a shopper types trimmed and in lower case, so one typed in another case is the same", () => {
    for (const ref of ["customers", "orders", "commission_requests", "problem_reports"]) expect(rules(ref, "email")["normalize"], ref).toBe("email");
  });

  it("places an order with a retry key, a quote first, and a refusal if the total moved", () => {
    const create = manifest.publicAccess.find((e) => e.table === "orders" && e.methods.includes("POST"))!;
    expect([create["dryRun"], create["expect"], create["clientKey"], create["humanCheck"]]).toEqual([true, "total", "client_key", true]);
    expect((create["consent"] as Json)["column"]).toBe("may_email");
  });
});

describe("the shop's pages call each entry by the ref Adminium gives it", () => {
  it("names every entry, in order, as Adminium names them", () => {
    const taken = new Set<string>();
    const refs = manifest.publicAccess.map((entry) => {
      const real = `maker_${entry.table}`;
      const reached = entry["claimedBy"] !== undefined || entry["visibleWith"] !== undefined;
      const base = entry["claim"] !== undefined || (reached && entry["level"] !== "verified") ? `${real}_claimed` : reached ? `${real}_verified` : real;
      let ref = base;
      for (let n = 2; taken.has(ref); n += 1) ref = `${base}_${String(n)}`;
      taken.add(ref);
      return ref;
    });
    expect(Object.values(PUBLIC_REFS)).toEqual(refs);
  });
});

describe("the proof e-mail", () => {
  it("goes about each proof once it has its picture: on its making when it has one, else when it is given one", () => {
    const producers = (manifest.outbox as unknown as { producers: Record<string, unknown>[] }).producers.filter((p) => p["kind"] === "proof-ready");
    expect(producers.map((p) => p["link"])).toEqual(["proof_id", "proof_id"]);
    expect(producers.map((p) => p["onCreate"] ?? p["onChange"])).toEqual([
      { table: "proofs", where: { column: "picture", isNull: false } },
      { table: "proofs", columns: ["picture"], changed: true, where: { column: "picture", isNull: false } },
    ]);
  });
});

describe("the studio writes only what its work needs", () => {
  it("keeps the maker and the packer on the studio's screens", () => {
    expect(role("maker")["screensOnly"]).toBe(true);
    expect(role("packer")["screensOnly"]).toBe(true);
    expect(role("owner")["screensOnly"]).toBeUndefined();
  });

  it("reads the design a line names, for every role that sees orders", () => {
    for (const key of ["owner", "maker", "packer"]) {
      expect(role(key).tables?.find((t) => t["addOn"] === "customiser" && t["table"] === "designs")?.["actions"], key).toContain("read");
    }
  });

  it("never lets a role write a price, a total or the shopper's own tick", () => {
    for (const key of ["owner", "maker", "packer"]) {
      for (const [ref, limit] of Object.entries(role(key).limits ?? {})) {
        for (const list of ["writable", "creatable"] as const) {
          const named = (limit[list] as string[] | undefined) ?? [];
          for (const c of named) {
            const r = rules(ref, c);
            // A copy that only fills what a write leaves out (a new order's country) stays a person's to correct.
            expect(["rollup", "formula", "copy", "band", "stamp", "sequence", "format", "code", "lookup"].filter((k) => r[k] !== undefined && !(k === "copy" && (r[k] as { mode?: string }).mode === "default")), `${key} ${ref}.${c}`).toEqual([]);
          }
          if (ref === "orders") expect(named, key).not.toContain("may_email");
        }
      }
    }
  });

  it("takes as a proof's picture every kind and size the Customiser's proof of a version may be", () => {
    expect(rules("proofs", "picture")["file"]).toEqual({ accept: ["png", "jpeg", "webp", "pdf"], maxBytes: 26214400 });
    // Held to the add-on's own column when its checkout is beside this one (CI's contract job has it).
    const theirs = join(process.env["ADD_ONS_REPO"] ?? join(__dirname, "..", "..", "..", "add-ons"), "packages", "customiser", "manifest.json");
    if (!existsSync(theirs)) return;
    const customiser = JSON.parse(readFileSync(theirs, "utf8")) as { requiredSchema: { tables: { ref: string; columns: { ref: string; rules?: { file?: { accept: string[]; maxBytes: number } } }[] }[] } };
    const proof = customiser.requiredSchema.tables.find((t) => t.ref === "design_versions")!.columns.find((c) => c.ref === "proof_file")!.rules!.file!;
    const ours = rules("proofs", "picture")["file"] as { accept: string[]; maxBytes: number };
    expect(proof.accept.filter((kind) => !ours.accept.includes(kind))).toEqual([]);
    expect(ours.maxBytes).toBeGreaterThanOrEqual(proof.maxBytes);
  });

  it("shows the proof's own picture in the proof e-mails, in every language, and makes it optional", () => {
    const templates = (manifest["emailTemplates"] as { key: string; locales: Record<string, { blocks: Json[] }> }[]).filter((t) => t.key === "maker-proof-ready" || t.key === "maker-proof-reminder");
    expect(templates).toHaveLength(2);
    for (const template of templates) {
      for (const [tag, { blocks }] of Object.entries(template.locales)) {
        const picture = blocks.find((b) => b["block"] === "email.image");
        // A PDF proof is no picture: left out, never `required`, so the e-mail still goes.
        expect(picture?.["data"], `${template.key} ${tag}`).toEqual({ fileId: "{{proof.picture}}", alt: expect.any(String) });
      }
    }
  });

  it("names the piece in every proof e-mail, in every language: two lines' proof 1 read apart", () => {
    const templates = (manifest["emailTemplates"] as { key: string; locales: Record<string, { subject: string; blocks: Json[] }> }[]).filter((t) => ["maker-proof-ready", "maker-proof-reminder", "maker-change-asked"].includes(t.key));
    expect(templates).toHaveLength(3);
    for (const template of templates) {
      for (const [tag, { subject, blocks }] of Object.entries(template.locales)) {
        // The subject by the line's label code ("BR-2291/1"), which the order's number alone is not.
        expect(subject, `${template.key} ${tag}`).toContain("{{proof.line_code}}");
        expect(subject, `${template.key} ${tag}`).not.toContain("{{order.number}}");
        // The body by its label code and what it is.
        const lines = blocks.flatMap((b) => ((b["data"] as { lines?: { amount: string }[] } | undefined)?.lines ?? []).map((l) => l.amount));
        expect(lines, `${template.key} ${tag}`).toContain("{{proof.line_code}} · {{proof.line.product_name}}");
      }
    }
  });

  it("ties a proof to its line's own order, which nobody sends", () => {
    expect(rules("proofs", "order_id")["copy"]).toEqual({ via: "line_id", from: "order_id", mode: "always" });
    expect((role("maker").limits!["proofs"] as Json)["creatable"]).not.toContain("order_id");
  });

  it("lets the packer only post what is ready", () => {
    expect(role("packer").limits!["orders"]).toEqual({ writable: ["status", "tracking", "carrier", "number_told_at"], writableValues: { status: ["posted"] }, writableFrom: { status: ["ready", "posted"] } });
  });
});
