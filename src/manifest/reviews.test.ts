/**
 * PLAN 91 IN THE MANIFEST: what a review is about, who may be asked, the two review e-mails and their words in every
 * language, the columns no role types, and an install's sample that carries no review (LEG-14).
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { ADD_ONS } from "./add-ons.ts";
import { buildManifest, CUSTOMER_ROUTES, MIN_ADMINIUM } from "./build.ts";
import { emailTemplates, templateOf } from "./emails.ts";
import { LOCALES } from "./labels.ts";
import { KINDS, OUTBOX, REVIEW_AFTER_POSTED_DAYS, REVIEW_KINDS, REVIEW_REMINDER_DAYS } from "./outbox.ts";
import { pages, TOLD_REVIEWS_SAY } from "./pages.ts";
import { PUBLIC_ACCESS } from "./public.ts";
import { REVIEW_DECIDED_ON_LINES, REVIEW_DECIDED_ON_ORDERS, REVIEW_SAID_AT_SALE, ROLES, SHOPPERS_OWN } from "./roles.ts";
import { TABLES } from "./tables.ts";

type Any = Record<string, any>;
const table = (ref: string) => TABLES.find((t) => t.ref === ref) as unknown as Any;
const column = (t: string, ref: string) => (table(t).columns as Any[]).find((c) => c.ref === ref) as Any;
const manifest = buildManifest() as Any;

describe("what a review is about", () => {
  it("is a posted line's piece, kept by Forms, only while the order may be asked, proved by a signed-in order (MOD-7)", () => {
    expect(table("order_lines").review).toEqual({
      by: { addOn: "forms" },
      needs: "reviews",
      about: { link: "product_id", name: "product_name", detail: "summary" },
      when: { path: ["order_id", "review_ask"], in: [1] },
      person: ["order_id", "customer_id"],
      proved: ["order_id", "customer_proved"],
      shownName: { full: "name" },
      stamp: "reviewed_at",
    });
    // The proof is a bool column no rule and no role fills.
    expect(column("orders", "customer_proved")).toMatchObject({ type: "bool", nullable: true });
    expect(column("orders", "customer_proved").rules).toBeUndefined();
  });

  it("asks about the dearest piece of the order, a cancelled one left out", () => {
    expect(column("orders", "line_id").rules.rollup).toEqual({ from: "order_lines", via: "order_id", latest: { of: "id", by: "line_total" }, unlessSet: "cancelled_at" });
    expect(column("order_lines", "cancelled_at").rules.stamp).toEqual({ set: "now", on: { column: "stage", values: ["cancelled"] } });
    expect(column("messages", "line_id")).toMatchObject({ type: "fk", nullable: true });
  });
});

describe("who may be asked (review_ask)", () => {
  const formula = JSON.stringify(column("orders", "review_ask").rules.formula);
  it("needs the update's stamp, a customer, a piece, no box ticked, posted, and online or told", () => {
    for (const part of ['{"isNull":"review_ask_from"}', '{"isNull":"customer_id"}', '{"isNull":"line_id"}', '{"eq":["no_review_request",true]}', '{"eq":["status","posted"]}', '{"eq":["channel","online"]}', '{"eq":["told_reviews",true]}']) expect(formula).toContain(part);
  });
  it("stamps where the order was made, and from when it may be asked, both when it is made", () => {
    expect(column("orders", "channel").rules.stamp).toEqual({ set: { byOrigin: { public: "online", staff: "desk" } }, on: "create", strict: true });
    expect(column("orders", "review_ask_from").rules.stamp).toEqual({ set: "now", on: "create", strict: true });
    expect(column("orders", "review_ask_from").default).toBeUndefined();
  });
  it("lets the shopper tick the box at checkout, and only there", () => {
    const placing = (PUBLIC_ACCESS as Any[]).filter((e) => e.table === "orders" && Array.isArray(e.writable) && e.writable.includes("may_email"));
    expect(placing.length).toBeGreaterThan(0);
    for (const entry of placing) expect(entry.writable).toContain("no_review_request");
    expect(SHOPPERS_OWN).toContain("no_review_request");
  });
});

describe("the review e-mails", () => {
  const producers = (OUTBOX.producers as Any[]).filter((p) => (REVIEW_KINDS as readonly string[]).includes(p.kind));
  it("wait for the posting, a week on at 10:00, and the reminder four days after, only for an order that may be asked", () => {
    expect(producers.map((p) => p.kind)).toEqual(["review-request", "review-reminder"]);
    for (const p of producers) {
      expect(p.gate).toEqual({ feature: "reviews", setting: { table: "settings", column: "reviews_on" } });
      expect(p.onChange).toEqual({ table: "orders", column: "status", to: "posted", where: { column: "review_ask", eq: 1 } });
      expect(p.supersede).toBe("review");
      expect(p.dropWhen).toEqual([{ column: "review_ask", eq: 0, reason: "no-longer-needed" }]);
    }
    expect(producers.map((p) => p.due)).toEqual([
      { date: "posted_at", days: REVIEW_AFTER_POSTED_DAYS, at: "10:00" },
      { date: "posted_at", days: REVIEW_AFTER_POSTED_DAYS + REVIEW_REMINDER_DAYS, at: "10:00" },
    ]);
    expect([REVIEW_AFTER_POSTED_DAYS, REVIEW_REMINDER_DAYS]).toEqual([7, 4]);
  });

  it("are the only ones a shopper may refuse, each with its piece's review link at /review", () => {
    expect(OUTBOX.purposes).toEqual({ "review-request": "surveys", "review-reminder": "surveys" });
    expect(OUTBOX.reviewLinks).toEqual({ kinds: ["review-request", "review-reminder"], link: "line", page: "/review" });
    expect((OUTBOX.links as Any).line).toBe("line_id");
    expect(CUSTOMER_ROUTES.review).toBe("/review");
    expect(KINDS).toEqual(expect.arrayContaining([...REVIEW_KINDS]));
  });

  it("never list Adminium's own links as variables", () => {
    for (const t of emailTemplates(REVIEW_KINDS) as Any[]) {
      expect(t.vars).not.toContain("reviewLink");
      expect(t.vars).not.toContain("stopLink");
      expect(t.vars).toContain("line.product_name");
    }
  });

  it("say each star's plural: 1 star, 2 stars", () => {
    const stars = (templateOf("review-request", "en-US") as Any).blocks.find((b: Any) => b.id === "stars");
    expect(stars.data.links.map((l: Any) => l.label)).toEqual(["★ 1 star", "★★ 2 stars", "★★★ 3 stars", "★★★★ 4 stars", "★★★★★ 5 stars"]);
  });

  describe.each(LOCALES)("in %s", (tag) => {
    it.each(REVIEW_KINDS)("%s: five stars to tap, the button, the stop link or the address, the studio's address in the footer", (kind) => {
      const mail = templateOf(kind, tag) as Any;
      const stars = mail.blocks.find((b: Any) => b.id === "stars");
      expect(stars.data.links.map((l: Any) => l.url)).toEqual([1, 2, 3, 4, 5].map((n) => `{{reviewLink}}&star=${String(n)}`));
      // Each star's own words, its figure first: "★★ 2 stars", never "2 star".
      const figure = (n: number) => (tag === "ar-EG" ? "٠١٢٣٤٥"[n]! : String(n));
      stars.data.links.forEach((l: Any, i: number) => expect(l.label.startsWith(`${"★".repeat(i + 1)} ${figure(i + 1)} `), l.label).toBe(true));
      expect(new Set(stars.data.links.map((l: Any) => l.label.replace(/^★+ \S+ /, ""))).size).toBeGreaterThan(tag.startsWith("zh") ? 0 : 1);
      expect(mail.blocks.find((b: Any) => b.id === "write").data.url).toBe("{{reviewLink}}");
      expect(mail.blocks.find((b: Any) => b.id === "stop").data).toMatchObject({ onlyWith: "stopLink", links: [{ url: "{{stopLink}}" }] });
      expect(mail.blocks.find((b: Any) => b.id === "stop-note").data.onlyWith).toBe("stopLink");
      const noStop = mail.blocks.find((b: Any) => b.id === "no-stop").data;
      expect(noStop.onlyWithout).toBe("stopLink");
      expect(noStop.paras.join(" ")).toContain("{{practice.email}}");
      // "We publish good and bad alike": only while the shop shows its reviews.
      expect(mail.blocks.find((b: Any) => b.id === "public").data.onlyWith).toBe("practice.reviews_public");
      expect(mail.footer).toContain("{{practice.address|}}");
      expect(mail.subject).toContain("{{line.product_name}}");
    });
  });
});

describe("Forms & surveys and the floor", () => {
  it("is suggested and ticked at 1.0.34, with a reviews feature that needs it, and the floor stays 0.3.99", () => {
    expect((ADD_ONS.suggests as Any[]).find((s) => s.key === "forms")).toMatchObject({ range: "^1.0.34", checked: true });
    expect((ADD_ONS.features as Any[]).find((f) => f.id === "reviews")).toMatchObject({ requires: ["forms"] });
    expect(MIN_ADMINIUM).toBe("0.3.99");
  });

  it("lets the owner read and moderate the studio's reviews, and nothing more of them", () => {
    const owner = (ROLES as Any[]).find((r) => r.key === "owner")!;
    const forms = (owner.tables as Any[]).filter((t) => t.addOn === "forms");
    expect(forms).toEqual([
      { addOn: "forms", table: "reviews", actions: ["read", "update"], limit: { writable: ["state", "hide_reason", "reply"] } },
      { addOn: "forms", table: "review_totals", actions: ["read"] },
    ]);
  });
});

describe("no role types what Adminium decides (MOD-6)", () => {
  const limits = (table: string) => (ROLES as Any[]).map((r) => ({ role: r.key as string, limit: r.limits?.[table] as Any | undefined, can: (action: string) => (r.permissions as string[]).some((p) => p === `table:@${table}:${action}`) }));
  const ADMINIUMS_ON_ORDERS = [...REVIEW_DECIDED_ON_ORDERS, "no_review_request", "channel", "review_ask_from", "line_id", "review_ask"];
  it("keeps the review stamp, the proof and the shopper's box off every role, and the tick off every change", () => {
    for (const { role, limit } of limits("order_lines")) {
      for (const c of REVIEW_DECIDED_ON_LINES) {
        expect(limit?.writable ?? [], `${role} order_lines writable`).not.toContain(c);
        expect(limit?.creatable ?? [], `${role} order_lines creatable`).not.toContain(c);
      }
    }
    for (const { role, limit } of limits("orders")) {
      for (const c of [...ADMINIUMS_ON_ORDERS, ...REVIEW_SAID_AT_SALE]) expect(limit?.writable ?? [], `${role} ${c}`).not.toContain(c);
      for (const c of ADMINIUMS_ON_ORDERS) expect(limit?.creatable ?? [], `${role} ${c}`).not.toContain(c);
    }
    // Every role that may change an order or a line names what it may type.
    const updaters = ["orders", "order_lines"].flatMap((table) => limits(table).filter((r) => r.can("update")).map((r) => ({ ...r, table })));
    expect(updaters.length).toBeGreaterThan(2);
    for (const { role, limit, table } of updaters) expect(limit?.writable, `${role} ${table}`).toBeDefined();
    // The owner says "told them" as they make an order on the dashboard (LEG-6).
    expect((ROLES as Any[]).find((r) => r.key === "owner")?.limits.orders.creatable).toContain("told_reviews");
  });
});

describe("the dashboard's order form (LEG-6)", () => {
  it("has the tick with the sentence to read out under it", () => {
    const fields = JSON.stringify((pages() as Any[]).filter((p) => JSON.stringify(p).includes('"told_reviews"')));
    expect(fields).toContain('"column":"told_reviews"');
    expect(TOLD_REVIEWS_SAY.length).toBeLessThanOrEqual(200);
    expect(fields).toContain(JSON.stringify(TOLD_REVIEWS_SAY).slice(1, -1));
  });
});

describe("the settings (Q12)", () => {
  it("start asking nobody, showing reviews, never shown since", () => {
    expect(column("settings", "reviews_on").default).toBe(false);
    expect(column("settings", "reviews_public").default).toBe(true);
    expect(column("settings", "reviews_public_since").rules.stamp).toEqual({ set: "now", on: { column: "reviews_public", values: [true] } });
    // No seed: the settings row is the owner's own, its name never invented.
    expect((manifest.seeds as Any[]).some((s) => s.ref === "settings" || s.table === "settings")).toBe(false);
  });
});

describe("an install's sample (LEG-14)", () => {
  it("carries no review, nor any row of Forms'", () => {
    const root = join(__dirname, "..", "..");
    for (const file of ["seeds/maker.sample.json", "seeds/maker.customiser.sample.json"]) {
      const sample = JSON.parse(readFileSync(join(root, file), "utf8")) as { tables: { ref: string; addOn?: string }[] };
      expect(sample.tables.filter((t) => /review/.test(t.ref) || t.addOn === "forms"), file).toEqual([]);
      for (const t of sample.tables.filter((one) => one.ref === "order_lines")) expect(JSON.stringify(t)).not.toContain("reviewed_at");
    }
  });
});
