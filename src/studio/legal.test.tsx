/**
 * @vitest-environment jsdom
 *
 * THE STUDIO'S LEGAL PARTS ON TODAY (plan 83, B0): the owner's warning for
 * each empty page the shop needs (the legal notice always, the terms and the
 * withdrawal information while the EU parts are on), never a pause; and
 * "Cancellations to check": as typed, oldest first, "Receipt not delivered"
 * from the outbox, linked to an order through hints, and checked off. What
 * the shopper typed is never written. The maker and the packer see none of it.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { I18nProvider } from "../i18n/index.tsx";
import { StudioProvider, type StudioEnv } from "./env.tsx";
import { candidates, hintsFor, legalGaps, toCheck } from "./screens/Legal.tsx";
import { StudioApp } from "./StudioApp.tsx";
import { useStudio } from "./store.ts";
import { FakeDoor } from "./testing/fakeDoor.ts";
import type { Row } from "./wire.ts";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let host: HTMLElement;
const INITIAL = useStudio.getState();

beforeEach(() => {
  useStudio.setState({ ...INITIAL, toasts: [], overlay: null, data: null, failure: null });
  host = document.createElement("div");
  document.body.replaceChildren(host);
  localStorage.clear();
});

afterEach(() => {
  act(() => root?.unmount());
  root = null;
});

async function settle(): Promise<void> {
  for (let i = 0; i < 6; i += 1) await act(async () => new Promise((resolve) => setTimeout(resolve, 0)));
}

async function mount(door: FakeDoor): Promise<void> {
  const env: StudioEnv = { door, draw: async () => null };
  useStudio.setState({ data: await door.load(), view: "today" });
  await act(async () => {
    root = createRoot(host);
    root.render(
      <I18nProvider>
        <StudioProvider env={env}>
          <StudioApp />
        </StudioProvider>
      </I18nProvider>,
    );
  });
  await settle();
}

const WAITING: Row[] = [
  { id: 2, number: "WD-1002", name: "Iris P.", email: "iris.p@example.com", order_ref: "br 2276", scope: "some", which: "the two coasters", received_at: "2026-08-06T09:12:00Z", checked: false, order_id: null },
  { id: 1, number: "WD-1001", name: "Sam Okafor", email: "sam@example.com", order_ref: "BR-2287", scope: "all", which: null, received_at: "2026-08-05T16:41:00Z", checked: false, order_id: null },
  { id: 3, number: "WD-1003", name: "Done Already", email: "d@example.com", order_ref: "BR-2290", scope: "all", which: null, received_at: "2026-08-04T10:00:00Z", checked: true, order_id: 12 },
];

function legalDoor(roles: string[] = ["owner"], settings: Record<string, unknown> = { eu_on: 1, legal_notice: null, terms: null, withdrawal_info: null }): FakeDoor {
  const door = new FakeDoor({ roles });
  Object.assign(door.data.settings!, settings);
  door.data.withdrawals = WAITING.map((w) => ({ ...w }));
  door.data.receipts = [{ id: 7, kind: "withdrawal-receipt", withdrawal_id: 2, status: "failed" }];
  return door;
}

const $ = (selector: string) => document.querySelector<HTMLElement>(selector);
const $$ = (selector: string) => [...document.querySelectorAll<HTMLElement>(selector)];
const press = async (el: HTMLElement | null | undefined) => {
  if (el == null) throw new Error("nothing to press");
  await act(async () => el.click());
  await settle();
};

describe("the warnings", () => {
  it("name the legal notice always, and the terms and withdrawal information only while EU is on", () => {
    expect(legalGaps({ id: 1, home_country: "GB", legal_notice: "", terms: "", withdrawal_info: "" })).toEqual(["legalNotice"]);
    expect(legalGaps({ id: 1, home_country: "DE", eu_on: 1, legal_notice: "", terms: "", withdrawal_info: "" })).toEqual(["legalNotice", "terms", "withdrawal"]);
    expect(legalGaps({ id: 1, home_country: "DE", eu_on: "1", legal_notice: "Birch Row", terms: "Ours.", withdrawal_info: "  " })).toEqual(["withdrawal"]);
    expect(legalGaps(null)).toEqual([]);
  });

  it("say so while neither the switch nor the studio's country says whether it sells in the EU", () => {
    expect(legalGaps({ id: 1, legal_notice: "Birch Row" })).toEqual(["country"]);
    expect(legalGaps({ id: 1, sells_eu: null, home_country: "  ", legal_notice: "Birch Row" })).toEqual(["country"]);
    expect(legalGaps({ id: 1, sells_eu: false, legal_notice: "Birch Row" })).toEqual([]);
    expect(legalGaps({ id: 1, home_country: "GB", legal_notice: "Birch Row" })).toEqual([]);
  });

  it("show on Today for the owner, with where to write them, and say orders still go through", async () => {
    await mount(legalDoor());
    expect($$("[data-legal-gap]").map((n) => n.dataset["legalGap"])).toEqual(["legalNotice", "terms", "withdrawal"]);
    expect($("[data-legal-gap='legalNotice']")?.textContent).toBe("Your legal notice is empty. Every shop needs one. Orders still go through. Open Legal pages");
    // The way to write it: the studio's own Legal pages.
    await press($("[data-legal-gap='legalNotice'] .lg-st-go"));
    expect(useStudio.getState().view).toBe("legal");
    expect($("#lt-title")?.textContent).toBe("Legal pages");
  });

  it("read what customers see once versions are read: the newest published text, and say when a draft is not published", () => {
    const settings = { id: 1, home_country: "DE", eu_on: 1, legal_notice: "Birch Row", terms: "Ours, changed.", withdrawal_info: "Write to us." };
    const versions = [{ id: 2, version: 2, legal_notice: "Birch Row", terms: "Ours.", withdrawal_info: null, published_at: "2026-08-05T10:00:00Z" }];
    expect(legalGaps(settings, versions)).toEqual(["withdrawal", "unpublished"]);
    expect(legalGaps({ ...settings, terms: "Ours.", withdrawal_info: null }, versions)).toEqual(["withdrawal"]);
    expect(legalGaps(settings, [])).toEqual(["legalNotice", "terms", "withdrawal", "unpublished"]);
  });

  it("are not the maker's or the packer's", async () => {
    for (const role of ["maker", "packer"]) {
      await mount(legalDoor([role]));
      expect($$("[data-legal-gap]"), role).toEqual([]);
      expect($(".lg-st-card"), role).toBeNull();
      act(() => root?.unmount());
      root = null;
      host.replaceChildren();
    }
  });
});

describe("cancellations to check", () => {
  it("lists the unchecked ones oldest first, as typed, with a failed receipt said", async () => {
    expect(toCheck(legalDoor().data).map((w) => w["number"])).toEqual(["WD-1001", "WD-1002"]);
    await mount(legalDoor());
    const rows = $$(".lg-st-wd");
    expect(rows.map((r) => r.dataset["withdrawal"])).toEqual(["WD-1001", "WD-1002"]);
    expect(rows[1]!.textContent).toContain("Some items: the two coasters");
    expect(rows[1]!.textContent).toContain("Receipt not delivered");
    expect(rows[0]!.textContent).not.toContain("Receipt not delivered");
    expect(rows[0]!.textContent).toContain("The whole order");
  });

  it("is checked off with one press: only `checked` is written", async () => {
    const door = legalDoor();
    await mount(door);
    await press($("[data-withdrawal='WD-1001'] .st-btn--accent"));
    expect(door.calls.filter((c) => c.method === "saveWithdrawal").map((c) => c.args)).toEqual([{ id: 1, values: { checked: true } }]);
    expect($$(".lg-st-wd").map((r) => r.dataset["withdrawal"])).toEqual(["WD-1002"]);
  });

  it("links to an order the hints put first: only `order_id` is written", async () => {
    const door = legalDoor();
    await mount(door);
    await press($("[data-withdrawal='WD-1002'] .lg-st-actions .st-btn--small"));
    const dialog = $("[role='dialog']")!;
    expect(dialog.textContent).toContain("The customer typed br 2276");
    const first = $$(".lg-st-pick")[0]!;
    expect(first.textContent).toContain("BR-2276");
    expect(first.textContent).toContain("Same number");
    await press(first.querySelector<HTMLElement>(".st-btn"));
    const saved = door.calls.filter((c) => c.method === "saveWithdrawal").map((c) => c.args);
    expect(saved).toEqual([{ id: 2, values: { order_id: door.data.orders.find((o) => o["number"] === "BR-2276")!["id"] } }]);
    expect($("[role='dialog']")).toBeNull();
    expect($("[data-withdrawal='WD-1002']")?.textContent).toContain("Order BR-2276");
  });
});

describe("the hints", () => {
  const order = { id: 10, number: "BR-2276", name: "Iris Pennington", email: "IRIS.P@example.com" };
  it("match a number typed loosely, the same e-mail and a shared name; never decide", () => {
    expect(hintsFor({ id: 0, order_ref: "br2276", email: "iris.p@example.com", name: "Iris P." }, order)).toEqual(["sameNumber", "sameEmail", "similarName"]);
    expect(hintsFor({ id: 0, order_ref: "2276", email: "other@example.com", name: "Someone" }, order)).toEqual(["sameNumber"]);
    expect(hintsFor({ id: 0, order_ref: "", email: "", name: "" }, order)).toEqual([]);
  });

  it("list nothing until a hint or a search finds it", () => {
    const data = legalDoor().data;
    expect(candidates(data, { id: 0, order_ref: "XX-0000", email: "nobody@example.com", name: "Nobody" }, "")).toEqual([]);
    expect(candidates(data, { id: 0, order_ref: "XX-0000", email: "nobody@example.com", name: "Nobody" }, "BR-22").length).toBeGreaterThan(0);
  });
});

// ── the Legal pages ────────────────────────────────────────────────────────

describe("the Legal pages", () => {
  const TERMS = "# Making\nEvery piece is made to order.\n\n# Delivery\nWe post within two studio days.";
  function pagesDoor(roles: string[] = ["owner"]): FakeDoor {
    const door = legalDoor(roles, { eu_on: 1, sells_eu: null, home_country: "DE", legal_notice: "Birch Row, Settle", terms: TERMS, privacy: null, withdrawal_info: "Write to us." });
    door.data.legalVersions = [{ id: 1, version: 1, status: "published", legal_notice: "Birch Row, Settle", terms: "Old terms.", privacy: null, withdrawal_info: "Write to us.", published_at: "2026-06-01T10:00:00Z", published_by: "Ada Whitlow" }];
    return door;
  }
  const open = async (door: FakeDoor) => {
    await mount(door);
    await act(async () => useStudio.setState({ view: "legal" }));
    await settle();
  };
  const close = () => {
    act(() => root?.unmount());
    root = null;
  };

  it("list the four texts with what is empty and what is a draft, and edit the legal notice first", async () => {
    await open(pagesDoor());
    expect($$(".lt-item .lt-item-name").map((n) => n.textContent)).toEqual(["Legal notice", "Terms of saleDraft", "PrivacyEmpty · needed", "Withdrawal information"]);
    expect($("#lt-ed-h")?.textContent).toBe("Legal notice");
    expect($(".lt-switch")?.getAttribute("aria-checked")).toBe("true");
  });

  it("save a draft to the settings, and publish every changed draft as the next version", async () => {
    const door = pagesDoor();
    await open(door);
    await press($$(".lt-item")[1]);
    expect($(".lt-note--info")?.textContent).toContain("customers see the published text");
    const area = $("#lt-text") as HTMLTextAreaElement;
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!;
      setter.call(area, `${TERMS}\n\n# Returns\n- Unused pieces within 14 days`);
      area.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await press($$(".lt-foot .st-btn")[0]);
    expect(door.trail()).toEqual(["saveSettings 1"]);
    expect(door.data.settings!["terms"]).toContain("# Returns");
    const publish = $$(".lt-foot .st-btn")[1]!;
    expect(publish.textContent).toBe("Publish as version 2");
    await press(publish);
    expect(door.trail()).toEqual(["saveSettings 1", "publishLegal undefined"]);
    expect(door.data.legalVersions!.map((v) => v["version"])).toEqual([2, 1]);
    expect(door.data.legalVersions![0]!["terms"]).toContain("# Returns");
  });

  it("show a text's versions, the one customers see, and a published one read-only", async () => {
    const door = pagesDoor();
    await door.publishLegal();
    await open(door);
    await press($$(".lt-item")[1]);
    expect($$(".lt-v .lt-v-n").map((n) => n.textContent)).toEqual(["Version 2", "Version 1"]);
    expect($(".lt-v[data-current] .lt-v-n")?.textContent).toBe("Version 2");
    await press($$(".lt-v button")[1]);
    expect($(".lt-editor .lt-note[role='note']")?.textContent).toContain("Version 1 is published.");
    expect($("#lt-text")).toBeNull();
    expect($(".lt-preview")?.textContent).toBe("Old terms.");
  });

  it("preview the draft as the shop draws it: its parts numbered at their headings", async () => {
    await open(pagesDoor());
    await press($$(".lt-item")[1]);
    await press($$(".lt-modes button")[1]);
    expect($$(".lt-preview .lt-part-h").map((n) => n.textContent)).toEqual(["1Making", "2Delivery"]);
  });

  it("where Adminium keeps the texts (0.3.86): link to its Studio › Legal texts, and keep the studio's earlier versions read only", async () => {
    const door = pagesDoor();
    door.data.adminiumLegal = [{ id: "adminium:2", version: 2, legal_notice: "Birch Row Ltd, Settle", terms: "New terms.", privacy: "We keep your address.", withdrawal_info: "Write to us.", published_at: "2026-12-03T10:00:00Z" }];
    await open(door);
    expect($("[data-legal='adminium']")?.textContent).toContain("Adminium keeps your legal texts now.");
    // What customers see is Adminium's: nothing is a draft or empty here.
    expect($$(".lt-item .lt-item-name").map((n) => n.textContent)).toEqual(["Legal notice", "Terms of sale", "Privacy", "Withdrawal information"]);
    // No writing, no publishing: the studio's own version is read only.
    expect($("#lt-text")).toBeNull();
    expect($$(".lt-foot .st-btn")).toEqual([]);
    await press($$(".lt-item")[1]);
    expect($$(".lt-v .lt-v-n").map((n) => n.textContent)).toEqual(["Version 1"]);
    expect($(".lt-preview")?.textContent).toBe("Old terms.");
    expect($(".lt-versions .st-small")?.textContent).toContain("Adminium copied them with the same numbers");
    // Today names what Adminium shows, and no draft is "not published yet".
    expect(legalGaps(door.data.settings, door.data.legalVersions, door.data.adminiumLegal)).toEqual([]);
    // While Adminium has none published, what the shop shows is the studio's own version.
    expect(legalGaps({ ...door.data.settings!, terms: "A changed draft." }, door.data.legalVersions, [])).toEqual([]);
    expect(legalGaps({ ...door.data.settings!, terms: "A changed draft." }, door.data.legalVersions)).toEqual(["unpublished"]);
  });

  it("turn the EU switch off", async () => {
    const door = pagesDoor();
    await open(door);
    await press($(".lt-switch"));
    expect(door.calls.at(-1)).toEqual({ method: "saveSettings", args: { id: 1, values: { sells_eu: false } } });
  });

  it("are not the maker's or the packer's", async () => {
    for (const role of ["maker", "packer"]) {
      await open(pagesDoor([role]));
      expect($("#lt-title"), role).toBeNull();
      expect($$(".st-nav-item").some((n) => n.textContent === "Legal pages"), role).toBe(false);
      close();
    }
  });
});
