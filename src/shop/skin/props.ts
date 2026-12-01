/**
 * THE SHOP'S SKIN SLOTS AND THEIR PROPS, AS TYPES.
 *
 * The shop's chrome is cut into slots a look may draw: the announcement, the
 * header, the footer, the piece card and the home page's sections. Each slot is given exactly the props below and nothing
 * else, so a skin sees what the shop chooses to show and never the store
 * behind it. Workshop (`workshop.tsx`) is the built-in drawing of each, from
 * the same props. `public/skin-contract.json` says the same as data, and
 * `contract.test.ts` holds the two together.
 *
 * The legal band is not a slot: the shop draws it after the footer on every
 * screen, whatever the look (`LegalBand.tsx`). The footer is given its links
 * read-only (`legal`), so a skin may repeat them, never replace them.
 *
 * Prop kinds, as the kit names them:
 *   text    plain words, the shop's or the owner's
 *   figure  words drawn in the shop's mono face: a price, a size, a count
 *   bool    yes or no
 *   image   `{ url, alt } | null`, only ever drawn through `src`
 *   route   a route id the shop's router resolves (`shop`, `product:<code>`)
 *   target  an owner-typed link the shop checked: a fixed route id, an
 *           `https:` address or a `mailto:` one
 *   rich    paragraphs of plain runs, drawn by the kit as text
 *   enum    one of a fixed set of words
 * The shop's words for a slot come as `t`, each already in the shopper's
 * language.
 */

/** The fixed routes a slot may link to; `product:<code>` names one piece. */
export const FIXED_ROUTES = [
  "shop",
  "pieces",
  "search",
  "basket",
  "order",
  "again",
  "ask",
  "wrong",
  "postage",
  "care",
  "about",
  "designs",
  "legal-notice",
  "terms",
  "privacy",
  "withdrawal",
  "withdraw",
] as const;
export type FixedRoute = (typeof FIXED_ROUTES)[number];
export type RouteId = FixedRoute | `product:${string}` | `category:${string}` | `page:${string}`;

/** A picture: drawn only through its address, with its words for a reader. */
export interface Picture {
  url: string;
  alt: string;
}
export type Image = Picture | null;

/** Words in the shop's mono face: a price, a size, a count. Already formatted for the shopper's language. */
export type Figure = string;

export interface Link {
  label: string;
  to: RouteId;
}

/** An owner-typed link, checked by the shop: one of its own pages by name, an `https:` address or a `mailto:` one. */
export type Target = FixedRoute | `https:${string}` | `mailto:${string}`;

/**
 * A figure the shop works out for the home page, never typed: the quickest
 * piece's studio days (`lead-days`), or the day it would be posted by if it
 * were ordered now (`post-by`).
 */
export interface HomeFigure {
  kind: "lead-days" | "post-by";
  value: Figure;
  /** The words after it, in the shopper's language ("studio days"); null for a date. */
  unit: string | null;
}

/** One run of rich text: plain words, strong, or a link (a route id, or an address the shop checked). */
export interface RichRun {
  text: string;
  strong?: boolean;
  to?: string;
}
/**
 * One block of rich text, as the kit draws it: a paragraph or a list. A
 * paragraph marked `heading` is a sub-heading in the text: the shop's own
 * looks draw it as one, a skin as a paragraph of strong words.
 */
export type RichBlock = { p: RichRun[]; heading?: true } | { ul: RichRun[][] } | { ol: RichRun[][] };
export type Rich = RichBlock[];

/** One part of a legal text: its number, its heading (none for the words before the first), its words. */
export interface TextSection {
  /** The anchor its heading carries, for the list of parts. */
  id: string;
  n: Figure;
  heading: string | null;
  paragraphs: Rich;
}

/** One of the home page's reasons to order. */
export interface Benefit {
  label: string;
  text: string;
  figure: HomeFigure | null;
}

/** One piece on a card, as every list that draws cards gives it. */
export interface CardItem {
  name: string;
  to: RouteId;
  /** What it is made of and how it is sold ("Walnut · set of 4"). */
  made: string;
  price: Figure;
  /** Its size as the studio typed it ("95 × 95 × 6 mm"); null when it has none. */
  size: Figure | null;
  /** Studio days from the order to the piece being ready. */
  leadDays: Figure;
  /** The same, said in the shopper's language ("ready in 3 studio days"). */
  lead: string;
  /** Whether a shopper may put words or a design on it. */
  yours: boolean;
  picture: Image;
  /** The shop's own icon for the piece, drawn while it has no photo. */
  icon: string;
}

/** A slot's own words, each in the shopper's language. */
type Words<K extends string> = { readonly [k in K]: string };

export interface SlotProps {
  header: {
    brand: { name: string; logo: Image; tagline: string | null };
    theme: "light" | "dark";
    /** The owner's pages, in order: its live Landing pages, then the worn skin's own (`page:<address>`). */
    pages: Link[];
    t: Words<"home">;
  };
  footer: {
    brand: { name: string; logo: Image };
    /** The studio's line, its name and address as the shop says them ("© 2026 Birch Row · Unit 4, …"); null before the shop has loaded. */
    line: string | null;
    help: Link[];
    /** The owner's pages, as the header has them. */
    pages: Link[];
    /** The legal band's links, read-only: a footer may repeat them, the band is drawn after it all the same. */
    legal: Link[];
    theme: "light" | "dark";
    /** The studio's own contact lines, plain text, one a line (contract 1.2). */
    contact: string[];
    /** The studio's own links (its social pages, an e-mail), each checked: words and a target (contract 1.2). */
    links: { label: string; to: Target }[];
    t: Words<"help">;
  };
  "product.card": { item: CardItem; t: Words<"madeToOrder" | "yours"> };
  /** The owner's one line above the header, plain text, and its link when it has a good one. */
  announcement: { text: string; link: { label: string; to: Target } | null; t: Words<"label"> };
  "home.hero": {
    /** The owner's heading, or the studio's name. */
    title: string;
    sub: string | null;
    picture: Image;
    cta: Link;
    figure: HomeFigure | null;
    t: Words<"cta">;
  };
  /** The owner's picks, else the newest pieces, four at most; each drawn by the `product.card` slot. */
  "home.featured": { items: CardItem[]; seeAll: Link; t: Words<"title" | "seeAll"> };
  "home.benefits": { items: Benefit[]; t: Words<"title"> };
  "home.story": { title: string; text: Rich; more: Link; picture: Image; t: Words<"title" | "readMore"> };
  /** The studio's categories with a piece in the shop, in its order: each opens the catalogue on it. */
  "home.categories": { items: { name: string; to: RouteId; picture: Image }[]; t: Words<"title"> };
  /**
   * A text page: the studio's legal texts. Its title, the day it last changed (a date, in the shop's mono face),
   * its numbered parts and whether to list them ("On this page", from five headed parts). The legal pages are
   * rules screens: a skin's drawing never draws there, the chosen built-in look's does. The print button is the
   * shop's own (`print`), and the EU's model form, when the page carries it, is the shop's block after the text.
   */
  "page.text": { title: string; changed: Figure | null; sections: TextSection[]; toc: boolean; t: Words<"toc" | "changed" | "notWritten"> };
}

export type SlotId = keyof SlotProps;

export const SLOT_IDS = ["header", "footer", "product.card", "announcement", "home.hero", "home.categories", "home.featured", "home.benefits", "home.story", "page.text"] as const satisfies readonly SlotId[];

/** The home page's sections, in the order the home draws them. */
export const HOME_SLOTS = ["home.hero", "home.categories", "home.featured", "home.benefits", "home.story"] as const satisfies readonly SlotId[];

/**
 * The shop's own controls a skin may place in a slot but never change: each
 * is drawn by the shop (`hosts.tsx`).
 */
export const HOST_IDS = ["search", "basket", "nav", "theme", "print"] as const;
export type HostId = (typeof HOST_IDS)[number];

/** Which hosts each slot may place, as the contract lists them. */
export const SLOT_HOSTS: Partial<Record<SlotId, readonly HostId[]>> = {
  header: ["search", "basket", "nav", "theme"],
  "page.text": ["print"],
};

/** Screens where only these slots draw (the rules screens); the checkout draws none. */
export const RULES_SLOTS = ["header", "footer"] as const satisfies readonly SlotId[];
