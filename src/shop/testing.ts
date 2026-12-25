/**
 * A stand-in for Adminium behind the shop's door, for the screens' tests: a
 * few of Birch Row's pieces, and a dry run that answers each line's figures
 * the way the manifest's rules work them out. It is not Adminium: the
 * contract test (`src/contract/`) places the order on a real one.
 *
 * Tests only; nothing that ships imports it.
 */
import type { CustomiserApi } from "../../vendor/customiser/index.js";
import { demoReviewSource } from "../demo/reviews.ts";
import type { RvOpen, RvSent } from "../reviews-module/index.ts";
import { fakeAfter, type FakeAfter } from "./after-testing.ts";
import { ShopError, type Catalogue, type Figures, type Id, type Option, type OrderBody, type PayOffer, type Placed, type Product, type Refused, type Row, type ShopConfig, type ServedPage, type ShopPages, type ShopPayments, type ShopPort, type ShopReviews, type StudioHome } from "./port.ts";

const product = (p: Partial<Product> & Pick<Product, "id" | "code" | "name" | "unit" | "price" | "leadDays">): Product => ({
  categoryId: null,
  materialId: null,
  sizeText: null,
  finishLabel: null,
  madeFrom: null,
  finishedWith: null,
  care: null,
  icon: null,
  photo: null,
  takesLettering: false,
  letteringLimit: null,
  letteringPrompt: null,
  letteringHint: null,
  baseId: null,
  ...p,
});

const option = (o: Partial<Option> & Pick<Option, "id" | "productId" | "kind" | "code" | "name">): Option => ({ price: "0", materialId: null, swatch: null, featureCode: null, minQty: null, percentOff: null, ...o });

const breaks = (productId: Id, from: number, steps: [number, number][]): Option[] =>
  steps.map(([qty, off], i) => option({ id: from + i, productId, kind: "break", code: `from-${qty}`, name: `${qty} or more`, minQty: qty, percentOff: `${off}.00` }));

/** A page's title and language as `_pages/index.json` names them, from either format. */
function listed(page: ServedPage): { title: string; language: string } {
  if (page.v === 1) return { title: page.title, language: page.language ?? "" };
  return { title: page.words[page.defaultLanguage]?.["page.title"] ?? "", language: page.defaultLanguage };
}

/**
 * A live Landing page as the shop's read serves it on a server with sites (the site format): "Our story", a hero with
 * a picture, a heading, some words and a button to another page.
 */
export function samplePage(title = "Our story", link = "visiting"): ServedPage {
  return {
    v: 2,
    rev: 0,
    defaultLanguage: "en-GB",
    languages: ["en-GB"],
    pages: [
      {
        id: "page",
        title: "page.title",
        description: "page.description",
        sections: [
          {
            id: "hero",
            kind: "section",
            children: [
              {
                id: "hero-grid",
                kind: "grid",
                style: { columns: 2, gap: "l", align: "center" },
                phone: { columns: 1 },
                children: [
                  {
                    id: "hero-words",
                    kind: "stack",
                    style: { gap: "m" },
                    children: [
                      { id: "hero-heading", kind: "text", as: "heading", level: 1, text: "hero.heading" },
                      { id: "hero-text", kind: "text", as: "paragraph", text: "hero.text" },
                    ],
                  },
                  { id: "hero-picture", kind: "picture", picture: { src: "/p-pictures/nook.jpg", alt: "hero.alt" } },
                ],
              },
            ],
          },
          { id: "h", kind: "section", children: [{ id: "h-1", kind: "text", as: "heading", level: 2, text: "h.text" }] },
          { id: "t", kind: "section", children: [{ id: "t-1", kind: "text", as: "paragraph", text: "t.text" }] },
          { id: "b", kind: "section", children: [{ id: "b-1", kind: "button", label: "b.label", link: { kind: "page", page: link } }] },
        ],
      },
    ],
    words: {
      "en-GB": {
        "page.title": title,
        "page.description": "How two people, a laser and a kiln ended up in a yard behind the station.",
        "hero.heading": title,
        "hero.text": "How it started.",
        "hero.alt": "A book nook",
        "h.text": "It started with a house sign",
        "t.text": "Ada cut the first one.\n\nNell had a wheel and a kiln.",
        "b.label": "Visiting",
      },
    },
  };
}

/** The same page as a server without sites (or an Adminium before 0.3.96) serves it: version 1. */
export function samplePageV1(title = "Our story", link = "visiting"): ServedPage {
  return {
    v: 1,
    title,
    description: "How two people, a laser and a kiln ended up in a yard behind the station.",
    language: "en-GB",
    blocks: [
      { id: "hero", kind: "hero", heading: title, text: "How it started.", picture: { file: "/p-pictures/nook.jpg", alt: "A book nook" } },
      { id: "h", kind: "heading", text: "It started with a house sign" },
      { id: "t", kind: "text", text: "Ada cut the first one.\n\nNell had a wheel and a kiln." },
      { id: "b", kind: "button", label: "Visiting", link: { kind: "page", key: link } },
    ],
  };
}

/** Birch Row's home page with every section on and every word written, and its announcement with a link. */
export function sampleHome(): StudioHome {
  return {
    sections: true,
    announcement: "Order by 17:00 and we start it the same studio day.",
    announcementLink: "postage",
    announcementLinkLabel: "Postage and the calendar",
    heroHeading: "Made after you order it",
    heroLine: "Two of us, a laser, two small printers and a kiln, in a yard behind the station.",
    heroPicture: null,
    heroAlt: null,
    storyTitle: "The studio",
    storyText: "Birch Row is Ada and Nell.\n\nWe work Tuesday to Saturday.",
    storyPicture: null,
    storyAlt: null,
  };
}

export function sampleCatalogue(): Catalogue {
  return {
    products: [
      product({ id: 1, code: "coast-wal", name: "Engraved walnut coasters", categoryId: 1, unit: "set of 4", price: "34.00", leadDays: 3, materialId: 1, sizeText: "95 × 95 × 6 mm", madeFrom: "American black walnut, 6 mm, cut and engraved on the laser.", finishedWith: "Sanded, then two coats of Danish oil.", care: "Wipe with a damp cloth.", icon: "disc", takesLettering: true, letteringLimit: 24, baseId: 101 }),
      product({ id: 2, code: "coast-ply", name: "Birch ply coasters", categoryId: 1, unit: "set of 4", price: "24.00", leadDays: 3, materialId: 2, sizeText: "95 × 95 × 3 mm", icon: "disc", takesLettering: true, letteringLimit: 24, letteringPrompt: "One line, up to 24 characters", letteringHint: "Tell us the name and the date." }),
      product({ id: 3, code: "sign-house", name: "Slate house sign", categoryId: 2, unit: "each", price: "48.00", leadDays: 5, materialId: 3, sizeText: "300 × 200 mm", icon: "house" }),
    ],
    // The studio's order: mugs first, with nothing filed under them yet, so the filter leaves them out.
    categories: [
      { id: 3, name: "Mugs", slug: "mugs", picture: null },
      { id: 1, name: "Coasters", slug: "coasters", picture: null },
      { id: 2, name: "Signs", slug: "signs", picture: null },
    ],
    options: [
      option({ id: 10, productId: 1, kind: "material", code: "walnut", name: "Walnut", materialId: 1 }),
      option({ id: 11, productId: 1, kind: "material", code: "ply", name: "Birch ply", price: "-10.00", materialId: 2 }),
      option({ id: 12, productId: 1, kind: "size", code: "s95", name: "95 mm square" }),
      option({ id: 13, productId: 1, kind: "size", code: "s110", name: "110 mm square", price: "6.00" }),
      option({ id: 14, productId: 1, kind: "finish", code: "oil", name: "Danish oil", swatch: "#6b4423" }),
      option({ id: 15, productId: 1, kind: "finish", code: "wax", name: "Beeswax", swatch: "#a3763f" }),
      ...breaks(1, 16, [
        [1, 0],
        [4, 8],
        [8, 14],
        [12, 18],
      ]),
      option({ id: 20, productId: 1, kind: "feature", code: "logo", name: "Your own logo", price: "1.50", featureCode: "logo" }),
      option({ id: 30, productId: 2, kind: "material", code: "ply", name: "Birch ply", materialId: 2 }),
      option({ id: 31, productId: 2, kind: "size", code: "s95", name: "95 mm square" }),
      option({ id: 32, productId: 2, kind: "finish", code: "bare", name: "Left bare", swatch: "#e0c69e" }),
      ...breaks(2, 33, [
        [1, 0],
        [4, 8],
      ]),
      option({ id: 40, productId: 3, kind: "material", code: "slate", name: "Slate", materialId: 3 }),
      option({ id: 41, productId: 3, kind: "size", code: "s300", name: "300 × 200 mm" }),
      ...breaks(3, 42, [[1, 0]]),
    ],
    materials: [
      { id: 1, code: "wal6", name: "Walnut, 6 mm", family: "Walnut", tint: "#6b4423" },
      { id: 2, code: "ply3", name: "Birch ply, 3 mm", family: "Birch ply", tint: "#c2a175" },
      { id: 3, code: "slate5", name: "Slate, 5 mm", family: "Slate", tint: "#3d4348" },
    ],
    abroad: [],
    services: [
      { id: 1, code: "second", name: "Second class", detail: "2–3 days once it's posted", tracked: false },
      { id: 2, code: "tracked", name: "Tracked", detail: "Next day once it's posted, with a tracking number", tracked: true },
    ],
    studio: { name: "Birch Row", address: "Unit 4, Station Yard, Settle BD24 9AA", about: "Two of us, a laser, two printers and a kiln.", takingOrders: true },
  };
}

/** The studio's own van, going to two postcodes: a third way beside the post. */
export const VAN_SERVICE = { id: 5, code: "van", name: "Our own van", detail: null, tracked: false, ownVan: true, area: "BD24, LA2" } as const;

const POSTAGE: Record<string, number> = { "1": 3.95, "2": 7.5, "5": 5, "9": 18.5 };
const cents = (n: number) => Math.round(n * 100);
const fixed = (c: number) => (c / 100).toFixed(2);

export interface FakeCall {
  call: "quote" | "place";
  body: OrderBody;
  clientKey?: string;
  expect?: string;
}

export interface FakePort extends ShopPort {
  calls: FakeCall[];
  /** Raise a product's price by this much (the price the next dry run says). */
  raise: (productId: Id, by: number) => void;
  /** Refuse the next call with this refusal. */
  refuseNext: (refused: Partial<Refused> & { code: string }) => void;
  /** Hold the next answers until let go. */
  hold: () => () => void;
  customiserApi: CustomiserApi;
  /** The after-order door's stand-in. */
  afterFake: FakeAfter;
  /** What Adminium says of payments; set before the shop loads. Off unless a test turns it on. */
  offer: PayOffer;
  /** The pay links asked for ("Pay now"), by the session and the order. */
  starts: { via: "link" | "mine"; orderId: Id }[];
  /** Refuse the next "Pay now" with this code (paid meanwhile, payments off). */
  refuseStart: (code: string, status?: number) => void;
  /** The owner's live Landing pages Adminium serves this install, by address; null (no pages add-on) unless a test sets them. */
  served: Record<string, ServedPage> | null;
  /** Answer a payment's own state (Adminium 0.3.61); none while it is null. */
  paymentState: "none" | "open" | "confirming" | "paid" | "failed" | "expired" | undefined;
  /** The screens told to Adminium for the Visitors tab, by their route names, in order. */
  screens: string[];
  /** The pieces whose one row was read (a look at each), by id, in order. */
  looks: string[];
  /** Forms' reviews as it keeps them (every state); null (no Forms) unless a test sets them. */
  reviewRows: Row[] | null;
  /** The review mail's links Adminium answers, by token. */
  reviewLinks: Record<string, RvOpen>;
  /** The reviews sent through a link, in order. */
  reviewsSent: { token: string; review: RvSent }[];
  /** What the engine says of a review sent through a link: published, waiting, or nothing (an older one). */
  reviewTaken: "published" | "waiting" | null;
}

/** A few of Forms' reviews of Birch Row's pieces as the fake keeps them: two published, one waiting. */
export function sampleReviews(): Row[] {
  const review = (id: number, about: number, name: string, stars: number, at: string, body: string, more: Row = { id }): Row => ({ id, state: "published", stars, title: null, body, shown_name: name, submitted_at: at, about_table: "maker_products", about_key: String(about), about_name: "", about_detail: null, reply: null, ...more });
  return [
    review(1, 1, "Hana W.", 5, "2026-07-28T09:00:00Z", "The grain on each coaster is different and the engraving is crisp.", { id: 1, title: "Better than the photo", reply: "Thank you, Hana." }),
    review(2, 1, "Sam O.", 4, "2026-08-02T09:00:00Z", "Lovely, though one was a shade darker."),
    review(3, 3, "Bex T.", 5, "2026-08-04T09:00:00Z", "Easy to read from the road.", { id: 3, state: "waiting" }),
  ];
}

export function fakePort(catalogue: Catalogue = sampleCatalogue()): FakePort {
  const calls: FakeCall[] = [];
  const bump = new Map<string, number>();
  let refusal: Refused | null = null;
  let held: Promise<void> | null = null;
  let number = 2291;

  const figures = (body: OrderBody): Figures => {
    const lines = body.children.order_lines.map(({ values, children }) => {
      const p = catalogue.products.find((one) => String(one.id) === String(values.product_id))!;
      const delta = (id: Id | undefined) => (id === undefined ? 0 : Number(catalogue.options.find((o) => String(o.id) === String(id))?.price ?? 0));
      const base = cents(Number(p.price) + (bump.get(String(p.id)) ?? 0) + delta(values.material_id) + delta(values.size_id));
      const band = catalogue.options.filter((o) => String(o.productId) === String(p.id) && o.kind === "break" && (o.minQty ?? 1) <= values.qty).sort((a, b) => (b.minQty ?? 0) - (a.minQty ?? 0))[0];
      const off = Number(band?.percentOff ?? 0);
      const each = Math.round((base * (100 - off)) / 100);
      const pieces = values.qty * (p.unit === "set of 4" ? 4 : 1);
      const features = (children?.order_line_features ?? []).reduce((sum, f) => sum + cents(delta(f.values.option_id)), 0);
      return {
        product_id: p.id,
        product_name: p.name,
        qty: values.qty,
        lettering: values.lettering ?? null,
        design_id: values.design_code === undefined ? null : 900,
        base_each: fixed(base),
        percent_off: off.toFixed(2),
        each: fixed(each),
        features_total: fixed(features * pieces),
        line_total: fixed(each * values.qty + features * pieces),
        lead_days: p.leadDays,
        post_by: p.leadDays >= 5 ? "2026-08-13" : "2026-08-11",
      };
    });
    const pieces = lines.reduce((sum, l) => sum + cents(Number(l.line_total)), 0);
    const postage = cents(POSTAGE[String(body.values["service_id"] ?? "1")] ?? 3.95);
    const postBy = lines.map((l) => l.post_by).sort().pop() ?? null;
    return { order: { service_id: body.values["service_id"] ?? 1, pieces_total: fixed(pieces), postage: fixed(postage), total: fixed(pieces + postage), post_by: postBy, ...(catalogue.services.some((one) => one.ownVan === true && String(one.id) === String(body.values["service_id"])) ? { by_van: true, est_van_day: "2026-08-14" } : {}) }, lines };
  };

  const answer = async <T>(run: () => T): Promise<T> => {
    if (held !== null) await held;
    if (refusal !== null) {
      const r = refusal;
      refusal = null;
      throw new ShopError(r, r.code);
    }
    return run();
  };

  const api = {} as CustomiserApi;
  const afterFake = fakeAfter();
  let startRefusal: { code: string; status: number } | null = null;
  const port = {
    offer: { online: false, test: false } as PayOffer,
    starts: [] as { via: "link" | "mine"; orderId: Id }[],
    paymentState: undefined as FakePort["paymentState"],
    served: null as Record<string, ServedPage> | null,
    pages: (): ShopPages | null =>
      port.served === null
        ? null
        : {
            list: async () => Object.entries(port.served!).map(([address, p]) => ({ address, ...listed(p) })),
            page: async (address: string) => structuredClone(port.served![address] ?? null),
          },
    refuseStart: (code: string, status = 409) => {
      startRefusal = { code, status };
    },
    payments: (): ShopPayments => ({
      available: async () => ({ ...port.offer }),
      start: async (via: "link" | "mine", orderId: Id) => {
        port.starts.push({ via, orderId });
        if (startRefusal !== null) {
          const r = startRefusal;
          startRefusal = null;
          throw new ShopError({ code: r.code, status: r.status, column: null, child: null, index: null, reason: null, changed: null, raw: null }, r.code);
        }
        return `pay-link:${String(orderId)}`;
      },
      ...(port.paymentState === undefined ? {} : { state: async () => port.paymentState! }),
    }),
    calls,
    screens: [] as string[],
    looks: [] as string[],
    seen: (screen: string) => port.screens.push(screen),
    looked: (productId: Id) => port.looks.push(String(productId)),
    customiserApi: api,
    afterFake,
    after: () => afterFake,
    raise: (productId, by) => bump.set(String(productId), (bump.get(String(productId)) ?? 0) + by),
    refuseNext: (r) => {
      refusal = { status: 400, column: null, child: null, index: null, reason: null, changed: null, raw: { code: r.code, params: {} }, ...r };
    },
    hold: () => {
      let release = () => {};
      held = new Promise<void>((resolve) => {
        release = () => {
          held = null;
          resolve();
        };
      });
      return release;
    },
    config: async (): Promise<ShopConfig> => ({ timezone: "Europe/London", currency: "GBP" }),
    catalogue: async () => catalogue,
    quote: (body) => {
      calls.push({ call: "quote", body });
      return answer(() => figures(body));
    },
    place: (body, clientKey, expect) => {
      calls.push({ call: "place", body, clientKey, expect });
      return answer((): Placed => {
        const made = figures(body);
        if (made.order["total"] !== expect) {
          throw new ShopError({ code: "PUBLIC_PRICE_CHANGED", status: 409, column: null, child: null, index: null, reason: null, changed: made, raw: null }, "changed");
        }
        // Adminium places it through the entry open now: asking to be paid online while payments are on.
        const online = port.offer.online;
        const order: Row = { ...made.order, id: number, number: `BR-${number}`, status: "placed", pay_online: online, paid: "0.00", pay_due: made.order["total"] };
        number += 1;
        return { order, lines: made.lines, replayed: false, link: { token: "LINKCODE0000000A" }, payUrl: online ? `pay-link:${String(order["id"])}` : null };
      });
    },
    customiser: () => api,
    reviewRows: null as Row[] | null,
    reviewLinks: {} as Record<string, RvOpen>,
    reviewsSent: [] as { token: string; review: RvSent }[],
    reviewTaken: "waiting" as "published" | "waiting" | null,
    reviews: () => {
      if (port.reviewRows === null) return null;
      reviewDoor ??= {
        source: (() => {
          const source = demoReviewSource(() => port.reviewRows ?? []);
          return () => source;
        })(),
        readLink: async (token: string) => {
          const open = port.reviewLinks[token];
          if (open === undefined) throw new ShopError({ code: "PUBLIC_REVIEW_LINK_INVALID", status: 404, column: null, child: null, index: null, reason: null, changed: null, raw: null }, "gone");
          return structuredClone(open);
        },
        sendLink: async (token: string, review: RvSent) => {
          port.reviewsSent.push({ token, review });
          const open = port.reviewLinks[token];
          if (open !== undefined) port.reviewLinks[token] = { ...open, open: false, reviewedAt: "2026-08-06T15:40:00.000Z" };
          return { state: port.reviewTaken };
        },
      };
      return reviewDoor;
    },
  } as FakePort;
  let reviewDoor: ShopReviews | null = null;
  return port;
}
