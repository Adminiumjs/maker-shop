/**
 * THE REVIEWS IN THE MANIFEST: what a review is about, who may be asked, the two review e-mails and their words in every
 * language, the columns no role types, and an install's sample that carries no review.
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
  it("is a posted line's piece, kept by Forms, only while the order may be asked, proved by a signed-in order", () => {
    expect(table("order_lines").review).toEqual({
      by: { addOn: "forms" },
      needs: "reviews",
      about: { link: "product_id", name: "product_name", detail: "summary" },
      when: { path: ["order_id", "review_ask"], in: [1] },
      person: ["order_id", "customer_id"],
      proved: ["order_id", "customer_proved"],
      shownName: { full: "name" },
      stamp: "reviewed_at",
      publish: { mode: { table: "settings", column: "reviews_publish" }, site: { table: "settings", column: "reviews_public" } },
    });
    // The proof is Adminium's, when the order is made: the customer signed in with their code, or named by staff.
    expect(column("orders", "customer_proved")).toMatchObject({ type: "bool", nullable: true });
    expect(column("orders", "customer_proved").rules.stamp).toEqual({ set: { proved: "customer_id" }, on: "create", strict: true });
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
  const all = (OUTBOX.producers as Any[]).filter((p) => (REVIEW_KINDS as readonly string[]).includes(p.kind));
  const producers = all.filter((p) => p.onChange.column === "status");
  const delivered = all.filter((p) => p.onChange.column !== "status");
  it("wait for the delivery of an order the studio's own van brings, by the same days", () => {
    const [request, reminder] = delivered;
    expect(delivered.map((p) => p.kind)).toEqual(["review-request", "review-reminder"]);
    for (const p of delivered) expect(p.onChange).toEqual({ table: "orders", column: "delivery_state", to: "delivered", where: { column: "review_ask", eq: 1 } });
    expect([request.due, reminder.due]).toEqual([
      { date: "delivered_at", days: REVIEW_AFTER_POSTED_DAYS, at: "10:00" },
      { date: "delivered_at", days: REVIEW_AFTER_POSTED_DAYS + REVIEW_REMINDER_DAYS, at: "10:00" },
    ]);
    for (const p of delivered) expect({ ...p, onChange: null, due: null }).toEqual({ ...producers.find((one) => one.kind === p.kind), onChange: null, due: null });
  });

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
  it("is suggested and ticked at 1.0.34, with a reviews feature that needs it, on a floor that sends reviews out", () => {
    expect((ADD_ONS.suggests as Any[]).find((s) => s.key === "forms")).toMatchObject({ range: "^1.0.34", checked: true });
    expect((ADD_ONS.features as Any[]).find((f) => f.id === "reviews")).toMatchObject({ requires: ["forms"] });
    expect(MIN_ADMINIUM).toBe("0.4.17");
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

describe("no role types what Adminium decides", () => {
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
    // The owner says "told them" as they make an order on the dashboard.
    expect((ROLES as Any[]).find((r) => r.key === "owner")?.limits.orders.creatable).toContain("told_reviews");
  });
});

describe("the dashboard's order form", () => {
  const tick = (): Any => {
    const fields = (pages() as Any[]).flatMap((p) => (p.config?.form?.sections ?? []).flatMap((s: Any) => s.fields ?? []));
    return fields.find((f: Any) => f.column === "told_reviews");
  };
  it("has the tick with the sentence to read out under it, in each of the eight languages, each a help's 200 at most", () => {
    expect(Object.keys(tick().help).sort()).toEqual(["ar-EG", "cs-CZ", "da-DK", "de-DE", "en-US", "fr-FR", "zh-CN", "zh-TW"]);
    expect(tick().help).toEqual(TOLD_REVIEWS_SAY);
    for (const [tag, words] of Object.entries(TOLD_REVIEWS_SAY)) {
      expect(words.length, tag).toBeLessThanOrEqual(200);
      expect(words, tag).not.toMatch(/free|gratis|gratuit|zdarma|免费|免費|مجان/i);
    }
  });
  it("shows the tick on a new order and on one made by staff, never on one made through the shop", () => {
    expect(tick().showWhen).toEqual({ field: "channel", in: ["desk", false] });
    // As the dashboard reads it: a yes or no compares the value as a yes or no (empty is no), a choice by its text.
    const yesNo = (v: unknown) => (v === true || v === 1 || v === "1" || v === "true" ? true : v === false || v === 0 || v === "0" || v === "false" ? false : null);
    const shown = (value: unknown) => (tick().showWhen.in as unknown[]).some((w) => (typeof w === "boolean" ? yesNo(value ?? false) === w : value !== undefined && value !== null && String(value) === String(w)));
    expect([undefined, null, "desk", "online"].map(shown)).toEqual([true, true, true, false]);
  });
});

describe("the settings", () => {
  it("start an updated install asking nobody, showing reviews, checking each first, never shown since", () => {
    expect(column("settings", "reviews_on").default).toBe(false);
    expect(column("settings", "reviews_public").default).toBe(true);
    expect(column("settings", "reviews_publish")).toMatchObject({ type: "enum", enum: ["check", "hold", "open"], default: "check" });
    expect(column("settings", "reviews_publish_asked").default).toBe(false);
    expect(column("settings", "reviews_public_since").rules.stamp).toEqual({ set: "now", on: { column: "reviews_public", values: [true] } });
  });
  it("write a new install's row asking, publishing at once and holding flagged ones, naming nobody", () => {
    const seeds = (manifest.seeds as Any[]).filter((s) => s.table === "settings");
    expect(seeds).toEqual([{ table: "settings", rows: [{ reviews_on: true, reviews_publish: "hold", reviews_publish_asked: true }] }]);
    // Every other column of the row is empty or has a default: nothing names the studio or says where it is.
    const settings = (manifest.requiredSchema.tables as Any[]).find((t) => t.ref === "settings")!;
    const unfilled = (settings.columns as Any[]).filter((c) => c.role !== "pk" && c.nullable !== true && c.default === undefined && !(c.ref in seeds[0].rows[0]));
    expect(unfilled.map((c) => c.ref)).toEqual([]);
    expect(column("settings", "studio_name")).toMatchObject({ nullable: true });
  });
});

describe("an install's sample", () => {
  it("fills the settings row a new install was written with, only where it holds nothing", () => {
    const sample = JSON.parse(readFileSync(join(__dirname, "..", "..", "seeds/maker.sample.json"), "utf8")) as { tables: { ref: string; onlyIfEmpty?: boolean; rows: Any[] }[] };
    const settings = sample.tables.find((t) => t.ref === "settings")!;
    expect(settings.onlyIfEmpty).toBeUndefined();
    expect(settings.rows).toHaveLength(1);
    expect(settings.rows[0]).toMatchObject({ "@onlyIfEmpty": true, "@fillEmpty": true, studio_name: "Birch Row" });
    // The sample says nothing of how reviews go out: the install's own row does.
    expect(Object.keys(settings.rows[0]).filter((k) => k.startsWith("review"))).toEqual([]);
  });

  it("carries no review, nor any row of Forms'", () => {
    const root = join(__dirname, "..", "..");
    for (const file of ["seeds/maker.sample.json", "seeds/maker.customiser.sample.json"]) {
      const sample = JSON.parse(readFileSync(join(root, file), "utf8")) as { tables: { ref: string; addOn?: string }[] };
      expect(sample.tables.filter((t) => /review/.test(t.ref) || t.addOn === "forms"), file).toEqual([]);
      for (const t of sample.tables.filter((one) => one.ref === "order_lines")) expect(JSON.stringify(t)).not.toContain("reviewed_at");
    }
  });
});
