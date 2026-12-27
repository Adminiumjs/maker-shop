// @vitest-environment jsdom
/**
 * AN ORDER WITH THE STUDIO'S OWN VAN: what its card says of every state Deliveries tells, what each person may do
 * about it, where it stands on Today, Orders and the post run, how the van is set up, and that nothing changes for a
 * studio without Deliveries.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { I18nProvider } from "../i18n/index.tsx";
import type { VanService } from "./door.ts";
import { addOnWords, StudioProvider } from "./env.tsx";
import { kpis, postRun, vanRun, vanToDecide } from "./facts.ts";
import { StudioApp } from "./StudioApp.tsx";
import { useStudio, type StudioState, type View } from "./store.ts";
import { FakeDoor } from "./testing/fakeDoor.ts";
import { THURSDAY } from "./testing/fixture.ts";
import { ApiError } from "./wire.ts";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const INITIAL = useStudio.getState();
let root: Root | null = null;
let host: HTMLElement;

async function settle(): Promise<void> {
  for (let i = 0; i < 6; i += 1) await act(async () => new Promise((resolve) => setTimeout(resolve, 0)));
}
async function mount(door: FakeDoor, view: View = "order", more: Partial<StudioState> = {}): Promise<void> {
  useStudio.setState({ data: await door.load(), view, ...(view === "order" ? { orderId: 14 } : {}), ...more });
  await act(async () => {
    root = createRoot(host);
    root.render(
      <I18nProvider>
        <StudioProvider env={{ door, draw: async () => null }}>
          <StudioApp />
        </StudioProvider>
      </I18nProvider>,
    );
  });
  await settle();
}
const $ = (selector: string) => document.querySelector<HTMLElement>(selector);
const card = () => $("[data-van]")?.textContent ?? "";
const chip = () => $("[data-van] .st-van-chip")?.textContent;
const button = (words: string) => [...document.querySelectorAll<HTMLButtonElement>("button")].find((b) => (b.textContent ?? "").trim() === words);
async function press(words: string): Promise<void> {
  const el = button(words);
  if (el === undefined) throw new Error(`nothing says “${words}”`);
  await act(async () => el.click());
  await settle();
}
async function type(el: Element | null | undefined, value: string): Promise<void> {
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(el, value);
    el!.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

beforeEach(() => {
  localStorage.setItem("maker-shop-locale", "en-US");
  useStudio.setState(INITIAL, true);
  host = document.createElement("div");
  document.body.append(host);
});
afterEach(async () => {
  await act(async () => root?.unmount());
  root = null;
  host.remove();
});

const HEARD = { van_receipt: 7, address_open: 1, address_line1: "3 Mill Lane", postcode: "LA9 4PU" };
/** 14:00–16:00 in Settle on Friday 7 August. */
const WINDOW = { delivery_day: "2026-08-07", window_from: "2026-08-07T13:00:00.000Z", window_to: "2026-08-07T15:00:00.000Z" };

/** BR-2271, ready, as one the van takes, as Deliveries last told it. */
function door(more: Record<string, unknown> = {}, options: { role?: string; addOns?: string[] } = {}): FakeDoor {
  const d = new FakeDoor({ roles: [options.role ?? "owner"], facts: { addOns: options.addOns ?? ["customiser", "deliveries"] } });
  Object.assign(d.data.orders.find((o) => o.id === 14)!, { by_van: true, van_day: "2026-08-07", ...more });
  Object.assign(d.data.services.find((s) => s.id === 1)!, { own_van: true, van_area: "LA, BD" });
  return d;
}

describe("the card on an order with the studio's own van", () => {
  it("still on the bench: all its pieces go together, once they are ready", async () => {
    await mount(door({ status: "making", van_day: null, est_van_day: "2026-08-11", postcode: "LA9 4PU" }));
    expect(chip()).toBeUndefined();
    expect(card()).toContain("for Tue, Aug 11");
    expect(card()).toContain("once all its pieces are ready");
    expect(document.body.textContent).toContain("Ready by Mon, Aug 10");
    expect(document.body.textContent).not.toContain("Post by Mon, Aug 10");
  });

  it("ready: it waits in Deliveries, with the day the van goes in place of the day it is posted", async () => {
    await mount(door({ ...HEARD, delivery_state: "waiting", delivery_stage: 1 }));
    expect(chip()).toBe("Needs a day");
    expect(card()).toContain("Ready. It is waiting in Deliveries for its round.");
    expect(document.body.textContent).not.toContain("Postage is done at the counter");
    expect(document.body.textContent).not.toContain("Post by Mon, Aug 10");
  });

  it("planned: its day and window; and a round that is over without it waits for a new day", async () => {
    await mount(door({ ...HEARD, ...WINDOW, delivery_state: "planned", delivery_stage: 1 }));
    expect(chip()).toBe("Day set");
    expect(card()).toContain("Fri, Aug 7, 14:00–16:00");
    await act(async () => root?.unmount());
    await mount(door({ ...HEARD, ...WINDOW, delivery_day: "2026-08-05", delivery_state: "planned", delivery_stage: 1 }));
    expect(chip()).toBe("Waits for a new day");
    expect(card()).toContain("The round of Wed, Aug 5 is over and it did not go. Set a new day in Deliveries.");
    expect(card()).not.toContain("14:00–16:00");
  });

  it("on the van, then on its way: the order turns to Posted by itself, and the address is held", async () => {
    await mount(door({ ...HEARD, ...WINDOW, delivery_state: "planned", delivery_stage: 2 }));
    expect(chip()).toBe("On the van");
    expect(card()).toContain("The order turns to “Posted” by itself when the driver sets off for this door.");
    await act(async () => root?.unmount());
    await mount(door({ ...HEARD, ...WINDOW, status: "posted", address_open: 0, delivery_state: "on_way", delivery_stage: 3 }));
    expect(chip()).toBe("On its way");
    expect(card()).toContain("It cannot be called back any more.");
    expect(card()).toContain("The address cannot be changed now.");
    expect(button("Correct the address")).toBeUndefined();
  });

  it("somebody who had their details removed: the stop names nobody, the driver is to be told, and no address is put back onto it", async () => {
    const removed = (at: string, more: Record<string, unknown> = {}, options?: { role?: string }): FakeDoor => {
      const d = door({ ...HEARD, last_made_at: "2026-08-05T10:00:00.000Z", delivery_state: "waiting", delivery_stage: 1, ...more }, options);
      const order = d.data.orders.find((o) => o.id === 14)!;
      d.data.customers = [...d.data.customers.filter((c) => c.id !== order["customer_id"]), { id: order["customer_id"] as number, name: null, email: null, forgotten_at: at }];
      return d;
    };
    await mount(removed("2026-08-06T08:00:00.000Z"));
    expect(card()).toContain("the stop in Deliveries names nobody any more");
    expect(button("Correct the address")).toBeUndefined();
    await act(async () => root?.unmount());
    // Delivered: there is no driver to tell.
    await mount(removed("2026-08-06T08:00:00.000Z", { status: "posted", delivery_state: "delivered", delivery_stage: 4, delivery_how: 1, delivery_note: "door" }));
    expect(card()).not.toContain("names nobody");
    await act(async () => root?.unmount());
    // Made ready after the removal: the stop has the order's address.
    await mount(removed("2026-08-04T08:00:00.000Z"));
    expect(card()).not.toContain("names nobody");
    expect(button("Correct the address")).toBeDefined();
    expect(card()).not.toContain("Remove this person’s details");
    await act(async () => root?.unmount());
    // …and once the van is done with it, the owner is asked to remove it there, on the order and on Today.
    const ended = { status: "posted", delivery_state: "delivered", delivery_stage: 4, delivery_how: 1, delivery_note: "door", delivered_at: "2026-08-05T14:20:00.000Z" };
    await mount(removed("2026-08-04T08:00:00.000Z", ended));
    expect(card()).toContain("please use “Remove this person’s details” on the stop there");
    await act(async () => root?.unmount());
    await mount(removed("2026-08-04T08:00:00.000Z", ended), "today");
    expect($("[data-van-note=removed]")?.textContent).toContain("BR-2271");
  });

  it("being checked is neither delivered nor not delivered", async () => {
    await mount(door({ ...HEARD, status: "posted", address_open: 0, delivery_state: "in_doubt", delivery_stage: 3 }));
    expect(chip()).toBe("Being checked");
    expect(card()).toContain("neither delivered nor not delivered");
    expect(card()).not.toContain("You decide");
  });

  it("delivered: with a neighbour, and where the name is", async () => {
    await mount(door({ ...HEARD, status: "posted", delivery_state: "delivered", delivery_stage: 4, delivered_at: "2026-08-06T14:20:00.000Z", delivery_note: "neighbour", delivery_how: 2 }, { role: "packer" }));
    expect(chip()).toBe("Delivered");
    expect(card()).toContain("Handed to a neighbour, 15:20");
    expect(card()).toContain("The name is on the stop in Deliveries.");
  });

  it("delivered in part: how many of how many, and that the rest comes back", async () => {
    await mount(door({ ...HEARD, status: "posted", delivery_state: "delivered", delivery_stage: 4, delivered_at: "2026-08-06T14:20:00.000Z", delivery_note: "3/6", delivery_how: 6 }));
    expect(chip()).toBe("Delivered in part");
    expect(card()).toContain("3 of 6 handed over, 15:20");
    expect(card()).toContain("The rest comes back to the studio with the van.");
    expect(card()).not.toContain("3/6");
  });

  it("not delivered: with a new day there is nothing to do; without one the studio decides, and nothing moved by itself", async () => {
    const failed = { ...HEARD, status: "posted", delivery_state: "failed", delivery_stage: 5, delivered_at: "2026-08-06T14:20:00.000Z", delivery_note: "refused", delivery_how: null };
    await mount(door({ ...failed, again_on: "2026-08-07" }));
    expect(card()).toContain("The van comes again on Fri, Aug 7");
    expect(card()).toContain("Nothing to do here.");
    await act(async () => root?.unmount());
    const d = door({ ...failed, again_on: null });
    await mount(d);
    expect(card()).toContain("Refused at the door, 15:20");
    expect(card()).toContain("You decide:");
    expect(card()).toContain("Or give the money back, above.");
    expect(d.calls).toEqual([]);
    await act(async () => root?.unmount());
    await mount(door({ ...failed, again_on: null }, { role: "packer" }));
    expect(card()).toContain("Money back is for the owner.");
  });

  it("a reason of the studio's own stands in quotes, as it was written", async () => {
    await mount(door({ ...HEARD, status: "posted", delivery_state: "failed", delivery_stage: 5, delivery_note: "Schranke zu" }));
    expect($(".st-van-big")?.textContent).toBe("“Schranke zu”");
  });

  it("taken back while the van is out: it may still be handed over, and then the owner says so", async () => {
    const making = (d: FakeDoor) => {
      Object.assign(d.data.lines.find((l) => l.id === 141)!, { stage: "finishing" });
      return d;
    };
    await mount(making(door({ ...HEARD, status: "making", delivery_state: "planned", delivery_stage: 0 })));
    expect(chip()).toBe("Taken back");
    expect(card()).toContain("Until then it may still be handed over.");
    expect(button("Mark it posted")).toBeUndefined();
    await act(async () => root?.unmount());
    const handed = { ...HEARD, status: "making", delivery_state: "delivered", delivery_stage: 4, delivery_note: "door", delivery_how: 1, in_person: 1 };
    await mount(making(door(handed, { role: "packer" })));
    expect(button("Mark it posted")).toBeUndefined();
    await act(async () => root?.unmount());
    const d = making(door(handed));
    await mount(d);
    expect(card()).toContain("It was handed over before it could be called back.");
    await press("Mark it posted");
    expect(d.calls.map((c) => [c.method, c.args["to"]])).toEqual([
      ["moveLine", "ready"],
      ["moveLine", "posted"],
      ["moveOrder", "posted"],
    ]);
  });

  it("the owner corrects the address, and only what changed is written; nobody else is offered it", async () => {
    const d = door({ ...HEARD, town: "Kendal", delivery_state: "waiting", delivery_stage: 1 });
    await mount(d);
    await press("Correct the address");
    const line1 = () => $("[data-part=address_line1] input");
    await type(line1(), "");
    await press("Save the address");
    expect(d.calls).toEqual([]);
    expect($("[data-part=address_line1] .st-error")?.textContent).toBe("This is needed.");
    await type(line1(), "12 Fir Lane");
    await press("Save the address");
    expect(d.calls).toEqual([{ method: "saveAddress", args: { id: 14, values: { address_line1: "12 Fir Lane" } } }]);
    await act(async () => root?.unmount());
    for (const role of ["maker", "packer"]) {
      await mount(door({ ...HEARD, delivery_stage: 1 }, { role }));
      expect(button("Correct the address"), role).toBeUndefined();
      await act(async () => root?.unmount());
    }
  });

  it("an address the van does not go to is said, and holds nothing", async () => {
    await mount(door({ ...HEARD, postcode: "YO1 7HH", delivery_state: "waiting", delivery_stage: 1 }));
    expect(card()).toContain("This postcode is not one the van goes to.");
  });

});

describe("the lists", () => {
  it("the post run has no order of the van's; the van's part names it, and says nobody has to do anything", async () => {
    const d = door({ ...HEARD, ...WINDOW, delivery_state: "planned", delivery_stage: 1 });
    expect(postRun(d.data, d.facts().addOns)).toEqual([]);
    expect(vanRun(d.data, d.facts().addOns)).toMatchObject({ rows: [{ id: 14 }], onBoard: 0 });
    await mount(d, "post");
    expect($(".st-parcel")).toBeNull();
    expect($(".st-van-row")?.textContent).toContain("BR-2271");
    expect($(".st-van-row")?.textContent).toContain("Fri, Aug 7, 14:00–16:00");
    expect(document.body.textContent).toContain("They turn to “Posted” by themselves.");
  });

  it("one that is on the van already is counted, not listed", () => {
    const d = door({ ...HEARD, delivery_stage: 2 });
    expect(vanRun(d.data, d.facts().addOns)).toEqual({ rows: [], onBoard: 1 });
  });

  it("taken off its round in Deliveries, it goes in the post like any other", async () => {
    const d = door({ ...HEARD, delivery_state: "withdrawn", delivery_stage: 0 });
    expect(postRun(d.data, d.facts().addOns).map((o) => o.id)).toEqual([14]);
    await mount(d);
    expect(card()).toContain("Post it like any other order.");
  });

  it("a delivery nobody has decided about is on Today, until its money went back or a month passed", async () => {
    const failed = { ...HEARD, status: "posted", delivery_state: "failed", delivery_stage: 5, delivered_at: "2026-08-06T14:20:00.000Z", delivery_note: "refused" };
    await mount(door(failed), "today");
    expect($("[data-van-note=decide]")?.textContent).toContain("BR-2271");
    const ids = (more: Record<string, unknown>) => vanToDecide(door({ ...failed, ...more }).data, THURSDAY).map((o) => o.id);
    expect(ids({ paid: "41.95", refunded: "20.00" })).toEqual([14]);
    expect(ids({ paid: "41.95", refunded: "41.95" })).toEqual([]);
    expect(ids({ delivered_at: "2026-07-01T14:20:00.000Z" })).toEqual([]);
    // Handed over only in part: until some money went back, or a month passed.
    const part = { delivery_state: "delivered", delivery_stage: 4, delivery_note: "2/3", delivery_how: 6 };
    expect(ids(part)).toEqual([14]);
    expect(ids({ ...part, paid: "41.95", refunded: "9.00" })).toEqual([]);
    expect(ids({ ...part, delivered_at: "2026-07-01T14:20:00.000Z" })).toEqual([]);
    expect(ids({ ...part, delivery_note: "door", delivery_how: 1 })).toEqual([]);
  });

  it("an order that is ready for the van is not late the day after its post-by", () => {
    const late = (addOns: string[]) => {
      const d = door({ ...HEARD, delivery_stage: 1, post_by: "2026-08-04" }, { addOns });
      Object.assign(d.data.lines.find((l) => l.id === 141)!, { post_by: "2026-08-04" });
      return kpis(d.data, "2026-08-06", "Europe/London", d.facts().addOns).late;
    };
    expect(late(["customiser"]) - late(["customiser", "deliveries"])).toBe(1);
  });
});

describe("without Deliveries", () => {
  it("an order the van was to take is posted like any other, and its card says so", async () => {
    const d = door({ address_open: 1, address_line1: "3 Mill Lane" }, { addOns: ["customiser"] });
    expect(postRun(d.data, d.facts().addOns).map((o) => o.id)).toEqual([14]);
    await mount(d);
    expect(card()).toContain("no van takes it. Post it like any other order.");
    // Deliveries has no stop of it, so its address can still be put right.
    expect(button("Correct the address")).toBeDefined();
  });

  it("an order Deliveries has a stop of keeps its address until Deliveries is back", async () => {
    await mount(door({ ...HEARD, delivery_stage: 1 }, { addOns: ["customiser"] }));
    expect(card()).toContain("The address can be corrected when Deliveries is back.");
    expect(button("Correct the address")).toBeUndefined();
  });

  it("a refusal for an add-on that is switched off, or away, says which part waits", () => {
    const t = ((key: string, vars?: Record<string, string>) => [key, vars?.["name"]].filter(Boolean).join(" ")) as never;
    const said = (params: Record<string, unknown>) => addOnWords(t, new ApiError(409, "REFUSED", "", params));
    expect(said({ reason: "add-on-off" })).toBe("studio.addOn.off");
    expect(said({ reason: "add-on-keeps" })).toBe("studio.addOn.keeps");
    expect(said({ reason: "add-on-holds", name: "Deliveries" })).toBe("studio.addOn.holds Deliveries");
    expect(said({ reason: "add-on-unavailable" })).toBe("studio.addOn.away");
    expect(said({ reason: "limit" })).toBeNull();
  });

  it("no screen says a word of a van", async () => {
    for (const view of ["today", "orders", "post", "order", "settings"] as const) {
      const d = new FakeDoor();
      d.vanDoor = { rows: async () => [], save: async () => {} };
      await mount(d, view);
      expect(document.body.textContent, view).not.toMatch(/\bvan\b/i);
      await act(async () => root?.unmount());
    }
  });
});

describe("setting the van up", () => {
  function setUp(rows: VanService[], role = "owner") {
    const saved: VanService[] = [];
    const d = new FakeDoor({ roles: [role], facts: { addOns: ["customiser", "deliveries"] } });
    d.vanDoor = {
      rows: async () => rows,
      save: async (service) => {
        saved.push(service);
        rows = [...rows.filter((r) => r.id !== service.id), { ...service, id: service.id ?? 9 }];
      },
    };
    return { d, saved };
  }
  const input = (label: string) => [...document.querySelectorAll("label")].find((l) => l.textContent?.startsWith(label))?.querySelector("input");

  it("offers the van: a name, a price and where it goes, and the days it drives", async () => {
    const { d, saved } = setUp([]);
    await mount(d, "settings");
    expect(document.body.textContent).toContain("The van drives on Tuesday, Wednesday, Thursday, Friday, and Saturday.");
    await press("Offer our own van");
    await press("Save the van");
    expect(saved).toEqual([]);
    expect(document.body.textContent).toContain("Write an amount, such as 4.50.");
    await type(input("Price"), "4,50");
    await type(input("Postcodes"), "BD24, LA2");
    await press("Save the van");
    expect(saved).toEqual([{ id: null, name: "Our own van", area: "BD24, LA2", price: "4.50", byWeight: false, offered: true }]);
    expect(button("Add another area")).toBeDefined();
  });

  it("leaves a price by weight where it is kept", async () => {
    const { d, saved } = setUp([{ id: 4, name: "The van", area: "", price: "4.50", byWeight: true, offered: true }]);
    await mount(d, "settings");
    expect(input("Price")?.disabled).toBe(true);
    await press("Save the van");
    expect(saved).toEqual([{ id: 4, name: "The van", area: "", price: null, byWeight: true, offered: true }]);
  });
});
