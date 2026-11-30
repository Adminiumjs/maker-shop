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
    expect($("[data-legal-gap='legalNotice']")?.textContent).toBe("Your legal notice is empty. Every shop needs one. Orders still go through. In Adminium: Maker Shop › Settings.");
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
