// @vitest-environment jsdom
/**
 * AN ORDER WITH THE STUDIO'S OWN VAN, as its customer sees it: offered at the
 * checkout for the postcodes it goes to while Deliveries is there, with its
 * likely day; and one block on the order's own page.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { I18nProvider } from "../i18n/index.tsx";
import { orderView } from "./after-view.ts";
import { resetAfter, useAfter } from "./after.ts";
import { catalogueFrom } from "./door.ts";
import type { Catalogue, Row } from "./port.ts";
import { VanLine } from "./screens/VanLine.tsx";
import ShopApp from "./ShopApp.tsx";
import { chooseService, chosenVan, detailValues, formErrors, goView, resetShop, servicesFor, setDetails, useShop } from "./store.ts";
import { fakePort, sampleCatalogue, VAN_SERVICE, type FakePort } from "./testing.ts";

vi.mock("../../vendor/customiser/index.js", () => ({
  CustomiserEditor: () => null,
  designRefusal: () => null,
  heldDesign: () => null,
  hasSavedDesigns: () => false,
  openSavedLink: async () => "unknown",
  readDesigns: async () => [],
  YourDesigns: () => null,
}));
vi.mock("../../vendor/customiser/editor.css", () => ({}));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let port: FakePort;
let root: Root | null = null;
let host: HTMLDivElement;

const withVan = (): Catalogue => {
  const base = sampleCatalogue();
  return { ...base, services: [...base.services, VAN_SERVICE] };
};
const settle = async (times = 4) => {
  for (let i = 0; i < times; i += 1) await act(async () => void (await vi.advanceTimersByTimeAsync(200)));
};

beforeEach(() => {
  vi.useFakeTimers();
  sessionStorage.clear();
  localStorage.clear();
  window.history.replaceState(null, "", "/");
  window.scrollTo = () => {};
  localStorage.setItem("maker-shop-locale", "en-US");
  host = document.createElement("div");
  document.body.append(host);
  port = fakePort(withVan());
  resetShop(port);
  resetAfter(null);
});
afterEach(async () => {
  await act(async () => root?.unmount());
  root = null;
  host.remove();
  vi.useRealTimers();
});

describe("what the catalogue offers", () => {
  const row = (id: number, more: Row = { id }) => ({ code: `c${String(id)}`, name: "n", detail: null, tracked: false, position: id, country: null, ...more, id });
  const rows = (van?: boolean) => ({ products: [], options: [], materials: [], services: [row(1), row(2, { id: 2, own_van: 1, van_area: "BD24" })] as never[], settings: [{ studio_name: "Birch Row", home_country: "GB" }] as never[], ...(van === undefined ? {} : { van }) });

  it("leaves the studio's own van out until Deliveries is there to plan it", () => {
    expect(catalogueFrom(rows(), () => null).services.map((one) => one.id)).toEqual([1]);
    expect(catalogueFrom(rows(false), () => null).services.map((one) => one.id)).toEqual([1]);
    expect(catalogueFrom(rows(true), () => null).services).toMatchObject([{ id: 1 }, { id: 2, ownVan: true, area: "BD24" }]);
  });

  it("offers it only where it goes; a studio with nothing else shows it all the same", () => {
    const catalogue = withVan();
    const ids = (postcode: string) => servicesFor(catalogue, postcode).map((one) => one.id);
    expect(ids("")).toEqual([1, 2]);
    expect(ids("bd24 9aa")).toEqual([1, 2, 5]);
    expect(ids("LS1 1AA")).toEqual([1, 2]);
    expect(servicesFor({ ...catalogue, services: [VAN_SERVICE] }, "LS1 1AA")).toEqual([VAN_SERVICE]);
    expect(servicesFor({ ...catalogue, services: [catalogue.services[0]!, { ...VAN_SERVICE, area: null }] }, "LS1 1AA")).toHaveLength(2);
  });
});

describe("the form", () => {
  const details = { name: "Priya", email: "p@example.com", line1: "1", line2: "", town: "Settle", postcode: "BD24 9AA", phone: "", news: false };
  it("takes a phone number for the driver, and asks for none", () => {
    expect(formErrors(details, false, VAN_SERVICE)).toEqual({});
    expect(formErrors({ ...details, phone: "call me" }, false, VAN_SERVICE).phone).toBe("shop.checkout.err.phoneShape");
    expect(formErrors({ ...details, phone: "call me" }).phone).toBeUndefined();
    expect(detailValues({ ...details, phone: "01729 555 0142" }, false, true)["phone"]).toBe("01729 555 0142");
    expect(detailValues({ ...details, phone: "01729 555 0142" })).not.toHaveProperty("phone");
  });
  it("says so where the van does not come", () => {
    expect(formErrors({ ...details, postcode: "LS1 1AA" }, false, VAN_SERVICE).postcode).toBe("shop.checkout.err.outside");
    expect(formErrors({ ...details, postcode: "" }, false, VAN_SERVICE).postcode).toBe("shop.checkout.err.postcode");
  });
});

describe("the checkout", () => {
  const shown = () => [...document.querySelectorAll(".sh-service-name")].map((el) => el.textContent);
  async function open() {
    root = createRoot(host);
    await act(async () => root!.render(<I18nProvider><ShopApp /></I18nProvider>));
    await settle();
    act(() => useShop.setState({ basket: [{ id: "l1", productId: 1, qty: 1, materialId: null, sizeId: null, finishId: null, lettering: "", design: null, features: [] } as never] }));
    await act(async () => goView("checkout"));
    await settle();
  }

  it("offers the van once the postcode is one it goes to, with its price and likely day, and gives way when it is not", async () => {
    await open();
    expect(shown()).toEqual(["Second class", "Tracked"]);
    await act(async () => setDetails({ postcode: "BD24 9AA" }));
    await settle();
    expect(shown()).toEqual(["Second class", "Tracked", "Our own van"]);
    const van = [...document.querySelectorAll(".sh-service")][2]!;
    expect(van.textContent).toContain("Postcodes: BD24, LA2");
    expect(van.textContent).toContain("Likely Fri 14 Aug");
    expect(van.textContent).toContain("5.00");
    expect(document.querySelector("#sh-ck-phone")).toBeNull();
    expect(document.querySelector(".sh-post-by")?.textContent).toContain("Post by");

    await act(async () => chooseService(5));
    await settle();
    expect(document.querySelector("#sh-ck-phone")).not.toBeNull();
    expect(document.querySelector(".sh-post-by")?.textContent).toBe("Likely with you Fri 14 Aug");

    await act(async () => setDetails({ postcode: "LS1 1AA" }));
    await settle();
    expect(shown()).toEqual(["Second class", "Tracked"]);
    expect(chosenVan()).toBeNull();
    expect(useShop.getState().serviceId).toBe(1);
  });

  it("places it with the van and the driver's number, and confirms the van's day", async () => {
    await open();
    await act(async () => setDetails({ name: "Priya Shah", email: "priya@example.com", line1: "12 Mill Lane", town: "Settle", postcode: "BD24 9AA", phone: "01729 555 0142" }));
    await act(async () => chooseService(5));
    await settle();
    await act(async () => document.querySelector<HTMLButtonElement>("#sh-order-button")!.click());
    await settle();
    expect(port.calls.filter((c) => c.call === "place").at(-1)?.body.values).toMatchObject({ service_id: 5, phone: "01729 555 0142" });
    const rows = document.querySelector(".sh-confirm-rows")!.textContent!;
    expect(rows).toContain("Our own van");
    expect(rows).toContain("Likely with youFri 14 Aug");
    expect(rows).not.toContain("Post by");
  });
});

describe("the van on the customer's own order page", () => {
  const TODAY = "2026-08-19";
  function line(more: Record<string, unknown>, service = "Our own van"): string {
    useShop.setState((s) => ({ config: { ...s.config, timezone: "America/Los_Angeles" } }));
    useAfter.setState((s) => ({ extras: { ...s.extras, today: TODAY } }));
    const order = { id: 1, status: "ready", by_van: true, email: "ana@example.com", van_day: "2026-08-20", ...more } as Row;
    act(() => root?.unmount());
    act(() => {
      root = createRoot(host);
      root.render(<I18nProvider><VanLine order={order} service={service} /></I18nProvider>);
    });
    return host.textContent ?? "";
  }
  const WINDOW = { delivery_day: "2026-08-20", window_from: "2026-08-20T21:00:00.000Z", window_to: "2026-08-20T23:00:00.000Z" };
  const ENDED = { ...WINDOW, status: "posted", delivered_at: "2026-08-20T22:20:00.000Z" };

  it("says who brings it while it is made, with the likely day once there is one", () => {
    expect(line({ status: "making", van_day: null, est_van_day: "2026-08-25" })).toContain("We bring it ourselves, likely Tue 25 Aug.");
    expect(line({ status: "placed", van_day: null, est_van_day: "2026-08-25", pay_mode: 2, pay_hold: 1 })).toContain("We bring it ourselves. You get a mail");
    expect(line({ status: "cancelled" })).toBe("");
  });

  it("then the likely day until the studio has fixed it, and the day with its window", () => {
    expect(line({})).toContain("We are setting the day");
    expect(line({})).toContain("Likely Thu 20 Aug");
    expect(line({ ...WINDOW, delivery_stage: 1 })).toContain("The day is setThu 20 Aug, 14:00–16:00");
    expect(line({ ...WINDOW, delivery_stage: 2 })).toContain("On the van");
    expect(line({ ...WINDOW, status: "posted", delivery_stage: 3 })).toContain("On its way to you");
    expect(line({ ...WINDOW, delivery_stage: 2 })).toContain("in the mail we sent you");
    expect(line({ ...WINDOW, delivery_stage: 2, email: null })).not.toContain("mail");
  });

  it("a stop left over from a round that is over waits for a new day, and names no day gone by", () => {
    const over = line({ ...WINDOW, delivery_stage: 1, delivery_day: "2026-08-18", van_day: "2026-08-18" });
    expect(over).toContain("We are setting the day");
    expect(over).not.toContain("18 Aug");
  });

  it("tells the ends apart: the door, a neighbour, left, only some of it, nobody there, a reason of the studio's own", () => {
    expect(line({ ...ENDED, delivery_stage: 4, delivery_how: 1 })).toContain("Delivered Thu 20 Aug, 15:20Handed over at the door");
    expect(line({ ...ENDED, delivery_stage: 4, delivery_how: 2 })).toContain("A neighbour took it");
    expect(line({ ...ENDED, delivery_stage: 4, delivery_how: 3 })).toContain("Left for you at your address");
    expect(line({ ...ENDED, delivery_stage: 4, delivery_how: 6 })).toContain("Not everything was handed over");
    expect(line({ ...ENDED, delivery_stage: 4, delivery_how: null })).not.toContain("at the door");
    expect(line({ ...ENDED, delivery_stage: 5, delivery_how: 5, again_on: "2026-08-21" })).toContain("We missed you at 15:20We’ll come again on Fri 21 Aug");
    expect(line({ ...ENDED, delivery_stage: 5, delivery_how: null })).toContain("We could not deliver itWe will get back to you.");
  });

  it("a stop taken off is said; one marked posted by hand afterwards is with its customer", () => {
    expect(line({ delivery_stage: 0 })).toContain("We have stopped this delivery");
    expect(line({ status: "posted", delivery_stage: 0, posted_at: "2026-08-20T18:00:00Z" })).toContain("Delivered Thu 20 Aug");
    expect(line({ status: "posted", delivery_stage: null, posted_at: "2026-08-20T18:00:00Z" })).toContain("Delivered Thu 20 Aug");
  });

  it("its last step is being brought, not posted, and it is never late while it waits for the van", () => {
    const read = (order: Row) => orderView({ via: "link", order: { id: 1, by_van: true, service_id: 5, post_by: "2026-08-14", ...order }, lines: [], features: [], proofs: [] }, withVan(), TODAY);
    const last = (order: Row) => read(order).stages.at(-1);
    expect(last({ status: "ready", est_van_day: "2026-08-20" } as never)).toMatchObject({ key: "brought", done: false, at: "2026-08-20", likely: true });
    expect(read({ status: "ready", est_van_day: "2026-08-20" } as never).post).toBe("due");
    expect(read({ status: "making", est_van_day: "2026-08-20" } as never).post).toBe("late");
    expect(last({ status: "ready", est_van_day: "2026-08-18" } as never)).toMatchObject({ done: false, at: null });
    expect(last({ status: "posted", delivery_stage: 3, delivery_day: "2026-08-19" } as never)).toMatchObject({ done: false, at: "2026-08-19" });
    expect(last({ status: "posted", delivery_stage: 5, delivery_day: "2026-08-19" } as never)).toMatchObject({ done: false, at: null });
    expect(last({ status: "posted", delivery_stage: 4, delivered_at: "2026-08-19T10:00:00Z" } as never)).toMatchObject({ done: true, at: "2026-08-19T10:00:00Z", likely: false });
    expect(last({ status: "posted", by_van: false, posted_at: "2026-08-19T10:00:00Z" } as never)).toMatchObject({ key: "posted", done: true });
  });
});
