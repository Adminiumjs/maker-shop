/**
 * @vitest-environment jsdom
 *
 * STUDIO › REVIEWS, as Forms & surveys keeps them. Waiting, published and hidden; Publish only while the shop shows
 * reviews and only for one not sent while they were hidden; hiding asks a reason (the author's own ask among them); a
 * reply posted, never empty; the two switches and how new reviews go out, offered once to an updated install; why a
 * review waits; Delete for good with a reason, for the Super Admin and the Admin; the sentence to read out for an
 * order made on the dashboard. The maker and the packer see none of it, and nobody sees it without Forms.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { I18nProvider } from "../i18n/index.tsx";
import { StudioProvider, type StudioEnv } from "./env.tsx";
import { mayPublish, orderOfReview, reviewsShown } from "./screens/Reviews.tsx";
import { StudioApp } from "./StudioApp.tsx";
import { useStudio } from "./store.ts";
import { FakeDoor } from "./testing/fakeDoor.ts";
import type { Row } from "./wire.ts";
import type { RvHold } from "../reviews-module/index.ts";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let host: HTMLElement;
const INITIAL = useStudio.getState();

const REVIEWS = (): Row[] => [
  { id: 3, state: "waiting", stars: 4, title: "Lovely grain", body: "Darker than the photo, which I like.", shown_name: "Bex T.", submitted_at: "2026-08-14T10:20:00Z", about_key: "3", about_name: "Stoneware mug", about_detail: null, subject_key: 111, reply: null, hide_reason: null },
  { id: 2, state: "published", stars: 5, title: null, body: "Exactly as the proof showed.", shown_name: "Sam O.", submitted_at: "2026-08-10T08:00:00Z", about_key: "1", about_name: "Engraved walnut coasters", about_detail: null, subject_key: 121, reply: "Thank you, Sam.", hide_reason: null },
  { id: 1, state: "hidden", stars: 2, title: null, body: "Please take this down.", shown_name: "Iris P.", submitted_at: "2026-08-02T08:00:00Z", about_key: "1", about_name: "Engraved walnut coasters", about_detail: null, subject_key: 132, reply: null, hide_reason: "author-asked" },
];

function doorOf(settings: Record<string, unknown> = { reviews_on: true, reviews_public: true, reviews_public_since: null }, roles = ["owner"]): FakeDoor {
  const door = new FakeDoor({ roles });
  Object.assign(door.data.settings!, settings);
  door.data.reviews = REVIEWS();
  door.data.reviewTotals = [{ id: 1, about_table: "maker_products", about_key: "1", count: 1, sum: 5 }];
  return door;
}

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

async function mount(door: FakeDoor, view: "reviews" | "today" = "reviews"): Promise<void> {
  const env: StudioEnv = { door, draw: async () => null };
  useStudio.setState({ data: await door.load(), view });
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

const page = () => (host.textContent ?? "").replace(/\s+/g, " ");
const button = (label: string, within: ParentNode = host) => [...within.querySelectorAll<HTMLButtonElement>("button")].find((b) => (b.textContent ?? "").trim().startsWith(label));
const click = async (el: HTMLElement | undefined | null) => {
  expect(el, "nothing to click").toBeTruthy();
  await act(async () => el!.click());
  await settle();
};
const cards = () => [...host.querySelectorAll<HTMLElement>(".rv-card")];
const saves = (door: FakeDoor) => door.calls.filter((c) => c.method === "saveReview").map((c) => c.args);

describe("who sees Studio › Reviews", () => {
  it("the owner, while Forms keeps the studio's reviews; never the maker, the packer, or a studio without Forms", async () => {
    const owner = doorOf();
    expect(reviewsShown(owner, await owner.load())).toBe(true);
    for (const roles of [["maker"], ["packer"]]) {
      const door = doorOf(undefined, roles);
      expect(reviewsShown(door, await door.load()), roles[0]).toBe(false);
    }
    const without = new FakeDoor();
    expect(reviewsShown(without, await without.load())).toBe(false);
  });

  it("puts Reviews in the owner's menu, and nowhere else", async () => {
    await mount(doorOf(), "today");
    expect([...host.querySelectorAll("nav button")].some((b) => b.textContent?.includes("Reviews"))).toBe(true);
    act(() => root?.unmount());
    root = null;
    await mount(doorOf(undefined, ["maker"]), "today");
    expect([...host.querySelectorAll("nav button")].some((b) => b.textContent?.includes("Reviews"))).toBe(false);
  });
});

describe("Publish (Q9, LEG-3)", () => {
  it("is offered while the shop shows reviews, for a review sent since they last went on", () => {
    const at = (submitted_at: string): Row => ({ id: 1, submitted_at });
    expect(mayPublish({ id: 1, reviews_public: true, reviews_public_since: null }, at("2026-08-01T00:00:00Z"))).toBe(true);
    expect(mayPublish({ id: 1, reviews_public: true, reviews_public_since: "2026-08-05T00:00:00Z" }, at("2026-08-06T00:00:00Z"))).toBe(true);
    expect(mayPublish({ id: 1, reviews_public: true, reviews_public_since: "2026-08-05T00:00:00Z" }, at("2026-08-04T00:00:00Z"))).toBe(false);
    expect(mayPublish({ id: 1, reviews_public: false, reviews_public_since: null }, at("2026-08-06T00:00:00Z"))).toBe(false);
    expect(mayPublish(null, at("2026-08-06T00:00:00Z"))).toBe(false);
  });

  it("publishes a waiting review, names its order, and counts each tab", async () => {
    const door = doorOf();
    await mount(door);
    expect(host.querySelector("h1")?.textContent).toBe("Reviews");
    expect(cards()).toHaveLength(1);
    expect(page()).toContain("Lovely grain");
    expect(page()).toContain("BR-2287");
    expect(orderOfReview(await door.load(), REVIEWS()[0]!)?.["number"]).toBe("BR-2287");
    expect([...host.querySelectorAll(".rv-count")].map((c) => c.textContent)).toEqual(["1", "1", "1"]);
    await click(button("Publish", cards()[0]));
    expect(saves(door)).toEqual([{ id: 3, values: { state: "published" } }]);
    expect(door.data.reviews?.find((r) => r.id === 3)?.["state"]).toBe("published");
  });

  it("is never offered while the shop shows no reviews, and says the reviews stay with the studio", async () => {
    await mount(doorOf({ reviews_on: true, reviews_public: false, reviews_public_since: null }));
    expect(button("Publish", cards()[0])).toBeUndefined();
    expect(host.querySelector('[role="note"]')).not.toBeNull();
    expect(host.querySelectorAll('[role="note"]').length).toBeGreaterThanOrEqual(2);
  });

  it("keeps a review sent in an earlier 'on' spell private, said so on its card", async () => {
    await mount(doorOf({ reviews_on: true, reviews_public: true, reviews_public_since: "2026-08-20T00:00:00Z" }));
    expect(button("Publish", cards()[0])).toBeUndefined();
    expect(cards()[0]!.querySelector(".lt-note")).not.toBeNull();
  });
});

describe("hiding and replying", () => {
  it("hides only with a reason, the author's own ask among them", async () => {
    const door = doorOf();
    await mount(door);
    await click(button("Hide", cards()[0]));
    const radios = [...host.querySelectorAll<HTMLInputElement>('.rv-hide input[type="radio"]')];
    expect(radios.map((r) => r.value)).toEqual(["abusive", "names-someone", "not-about-us", "looks-fake", "author-asked"]);
    const confirm = host.querySelector<HTMLButtonElement>(".rv-hide .st-btn--accent")!;
    expect(confirm.disabled).toBe(true);
    await click(radios[4]);
    await click(host.querySelector<HTMLButtonElement>(".rv-hide .st-btn--accent"));
    expect(saves(door)).toEqual([{ id: 3, values: { state: "hidden", hide_reason: "author-asked" } }]);
  });

  it("shows why a hidden review is hidden, and offers it again", async () => {
    await mount(doorOf());
    await click(button("Hidden"));
    expect(cards()).toHaveLength(1);
        expect(button("Hide", cards()[0])).toBeUndefined();
    expect(cards()[0]!.textContent).toContain("Hidden · The author asked");
    expect(button("Show it again", cards()[0])).toBeTruthy();
  });

  it("refuses an empty reply, then posts the words trimmed", async () => {
    const door = doorOf();
    await mount(door);
    await click(button("Reply", cards()[0]));
    const area = host.querySelector<HTMLTextAreaElement>("textarea")!;
    await click(host.querySelector<HTMLButtonElement>(".rv-card .st-field .st-btn--accent"));
    expect(area.getAttribute("aria-invalid")).toBe("true");
    expect(saves(door)).toEqual([]);
    const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!;
    await act(async () => {
      setter.call(area, "  Thank you, Bex.  ");
      area.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await click(host.querySelector<HTMLButtonElement>(".rv-card .st-field .st-btn--accent"));
    expect(saves(door)).toEqual([{ id: 3, values: { reply: "Thank you, Bex." } }]);
  });
});

describe("the settings (Q12, LEG-6)", () => {
  it("says the studio doesn't ask yet, and turns asking on", async () => {
    const door = doorOf({ reviews_on: false, reviews_public: true, reviews_public_since: null });
    await mount(door);
    expect(page()).toContain("The studio doesn't ask for reviews yet");
    const on = host.querySelector<HTMLButtonElement>('#rv-settings [role="switch"]')!;
    expect(on.getAttribute("aria-checked")).toBe("false");
    await click(on);
    expect(door.calls.filter((c) => c.method === "saveSettings").map((c) => c.args["values"])).toEqual([{ reviews_on: true }]);
    expect(page()).not.toContain("The studio doesn't ask for reviews yet");
  });

  it("gives the sentence to read out at the counter, with the studio's address", async () => {
    await mount(doorOf({ reviews_on: true, reviews_public: true, reviews_public_since: null, email: "studio@birchrow.example" }));
    expect(page()).toContain("or write to studio@birchrow.example.");
  });
});

describe("how new reviews go out", () => {
  const settings = (more: Record<string, unknown> = {}) => ({ reviews_on: true, reviews_public: true, reviews_public_since: null, ...more });
  const saved = (door: FakeDoor) => door.calls.filter((c) => c.method === "saveSettings").map((c) => c.args["values"]);

  it("offers the three ways, the studio's own checked, and keeps the one chosen as answered", async () => {
    const door = doorOf(settings({ reviews_publish: "hold", reviews_publish_asked: true }));
    await mount(door);
    const radios = [...host.querySelectorAll<HTMLInputElement>('#rv-settings input[name="rv-mode"]')];
    expect(radios.map((r) => [r.value, r.checked])).toEqual([["check", false], ["hold", true], ["open", false]]);
    expect(page()).toContain("A change applies to reviews sent after it.");
    await click(radios[2]);
    expect(saved(door)).toEqual([{ reviews_publish: "open", reviews_publish_asked: true }]);
  });

  it("offers an updated install the change once: either answer puts the note away", async () => {
    const door = doorOf(settings({ reviews_publish: "check", reviews_publish_asked: false }));
    await mount(door);
    expect(page()).toContain("Reviews can now go up at once");
    await click(button("Keep checking each first"));
    expect(saved(door)).toEqual([{ reviews_publish: "check", reviews_publish_asked: true }]);
    expect(page()).not.toContain("Reviews can now go up at once");

    const other = doorOf(settings({ reviews_publish: "check", reviews_publish_asked: false }));
    await act(async () => root?.unmount());
    await mount(other);
    const note = [...host.querySelectorAll<HTMLElement>('[role="note"]')].find((n) => (n.textContent ?? "").includes("Reviews can now go up at once"))!;
    await click(button("Publish at once, hold flagged ones", note));
    expect(saved(other)).toEqual([{ reviews_publish: "hold", reviews_publish_asked: true }]);
  });

  it("shows no note to a new install, which starts publishing at once", async () => {
    await mount(doorOf(settings({ reviews_publish: "hold", reviews_publish_asked: true })));
    expect(page()).not.toContain("Reviews can now go up at once");
  });
});

describe("why a review waits (the engine's filter)", () => {
  const hold = (more: Partial<RvHold>): RvHold => ({ id: "3", reasons: [], private: null, mode: "hold", held: false, ...more });

  it("says the hold itself when the mode held it, and advice otherwise", async () => {
    const held = doorOf();
    held.data.reviewHolds = new Map([["3", hold({ reasons: ["phone", "shouting"], held: true })]]);
    await mount(held);
    expect(cards()[0]!.textContent).toContain("Held for you: the filter found a phone number and shouting.");
    expect(button("Publish", cards()[0])).toBeTruthy();

    await act(async () => root?.unmount());
    const advice = doorOf();
    advice.data.reviewHolds = new Map([["3", hold({ reasons: ["web-address"], mode: "check" })]]);
    await mount(advice);
    expect(cards()[0]!.textContent).toContain("The filter found a web address.");
    expect(cards()[0]!.textContent).not.toContain("Held for you");
  });

  it("never offers Publish for a review Adminium took private, and says why", async () => {
    const door = doorOf();
    door.data.reviewHolds = new Map([["3", hold({ private: "site-off", mode: "check" })]]);
    await mount(door);
    expect(button("Publish", cards()[0])).toBeUndefined();
    expect(cards()[0]!.textContent).toContain("Sent while the shop showed no reviews");
    expect(mayPublish({ id: 1, reviews_public: true }, { id: 3, submitted_at: "2026-08-14T10:20:00Z" }, hold({ private: "site-off" }))).toBe(false);
    // Adminium's note outranks the studio's own stamp: a review it took in public may go up.
    expect(mayPublish({ id: 1, reviews_public: true, reviews_public_since: "2026-08-20T00:00:00Z" }, { id: 3, submitted_at: "2026-08-14T10:20:00Z" }, hold({}))).toBe(true);
  });
});

describe("Delete (the Super Admin and the Admin)", () => {
  it("is not offered to someone Adminium would refuse", async () => {
    await mount(doorOf());
    expect(button("Delete", cards()[0])).toBeUndefined();
  });

  it("asks a reason from the fixed list, says it can't be undone, and deletes for good", async () => {
    const door = doorOf();
    door.data.reviewsDelete = true;
    await mount(door);
    await click(button("Delete", cards()[0]));
    expect(page()).toContain("This can't be undone.");
    const form = host.querySelector<HTMLElement>(".rv-delete")!;
    const radios = [...form.querySelectorAll<HTMLInputElement>('input[type="radio"]')];
    expect(radios.map((r) => r.value)).toEqual(["abusive", "names-someone", "not-about-us", "looks-fake", "author-asked"]);
    await click(button("Delete for good", form));
    expect(form.querySelector('[role="alert"]')?.textContent).toBe("Choose a reason.");
    expect(door.calls.filter((c) => c.method === "deleteReview")).toEqual([]);
    await click(radios[3]);
    await click(button("Delete for good", form));
    expect(door.calls.filter((c) => c.method === "deleteReview").map((c) => c.args)).toEqual([{ id: 3, reason: "looks-fake" }]);
    expect(cards()).toHaveLength(0);
  });

  it("puts the form away on Cancel, deleting nothing", async () => {
    const door = doorOf();
    door.data.reviewsDelete = true;
    await mount(door);
    await click(button("Delete", cards()[0]));
    await click(button("Cancel", host.querySelector<HTMLElement>(".rv-delete")!));
    expect(host.querySelector(".rv-delete")).toBeNull();
    expect(door.calls.filter((c) => c.method === "deleteReview")).toEqual([]);
  });
});
