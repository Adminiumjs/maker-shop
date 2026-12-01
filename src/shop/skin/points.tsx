/**
 * THE SLOT POINTS: the shop's state, turned into each slot's props.
 *
 * This is the one place that reads the store for a slot. A slot is given
 * plain values (words, figures already formatted, route ids, pictures as
 * `{ url, alt }`) and never a product row, a settings row or the store, so
 * what a skin can show is exactly what is built here.
 */
import { useContext, useEffect, useMemo } from "react";

import { useI18n, type TFunction } from "../../i18n/index.tsx";
import { loadExamples, useAfter } from "../after.ts";
import { count, dayShort, money } from "../format.ts";
import { shopCategories } from "../categories.ts";
import type { Catalogue, Material, NavPageRow, PageEntry, Product, Studio, StudioHome } from "../port.ts";
import type { Block, Inline, Section } from "../../legal/markdown.ts";
import { useShop } from "../store.ts";
import { LookContext } from "./hosts.tsx";
import { SkinPagesContext } from "./kit.tsx";
import type { Benefit, CardItem, HomeFigure, Image, Link, Rich, RichBlock, RichRun, Target, TextSection } from "./props.ts";
import { categoryRoute, pageRoute, productRoute, targetOf } from "./routes.ts";
import { Slot, type SlotInput } from "./slot.tsx";

/** The studio's logo as a picture, named by the studio. */
function logoOf(studio: Studio | null, name: string): Image {
  return studio?.logo != null && studio.logo !== "" ? { url: studio.logo, alt: name } : null;
}

/** The studio's name as the shop shows it: its own, or the shop's while it has none. */
function nameOf(studio: Studio | null, t: TFunction): string {
  return studio !== null && studio.name.trim() !== "" ? studio.name : t("shop.brand");
}

/** One piece as a card shows it. */
export function cardItem(product: Product, materials: readonly Material[], from: { currency: string | null; locale: string; t: TFunction }): CardItem {
  const material = materials.find((m) => String(m.id) === String(product.materialId));
  const days = count(product.leadDays, from.locale);
  return {
    name: product.name,
    to: productRoute(product.code),
    made: from.t("shop.home.tile.made", { material: material?.family ?? "", unit: product.unit }),
    price: money(product.price, from.currency, from.locale),
    size: product.sizeText,
    leadDays: days,
    lead: from.t("shop.home.tile.lead", { days }),
    yours: product.takesLettering || product.baseId !== null,
    picture: product.photo === null ? null : { url: product.photo, alt: product.name },
    icon: product.icon ?? "package",
  };
}

/**
 * The owner's pages for the nav and the footer: its live Landing pages in the list's order, then the worn skin's own
 * at any other address (a Landing page wins an address both have).
 */
export function ownerPages(landing: readonly PageEntry[], skin: readonly { address: string; title: string }[]): Link[] {
  const made = new Set(landing.map((p) => p.address));
  return [...landing, ...skin.filter((p) => !made.has(p.address))].map((p) => ({ label: p.title, to: pageRoute(p.address) }));
}

/**
 * The live Landing pages the header (`nav`) or the footer lists, as the owner chose them: the pages they named, in
 * their order and only where they ticked it, then any live page they never named (a new one shows where pages always
 * did). A page they named that is not live is left out. With nothing chosen, every live page, as Adminium lists them.
 */
export function chosenPages(landing: readonly PageEntry[], chosen: readonly NavPageRow[] | undefined, where: "nav" | "footer"): PageEntry[] {
  if (chosen === undefined || chosen.length === 0) return [...landing];
  const live = new Map(landing.map((p) => [p.address, p]));
  const named = new Set(chosen.map((row) => row.address));
  return [...chosen.filter((row) => row[where]).flatMap((row) => live.get(row.address) ?? []), ...landing.filter((p) => !named.has(p.address))];
}

function useOwnerPages(where: "nav" | "footer"): Link[] {
  const landing = useShop((s) => s.landingPages);
  const chosen = useShop((s) => s.catalogue?.studio.navPages);
  const skin = useContext(SkinPagesContext);
  return useMemo(() => ownerPages(chosenPages(landing, chosen, where), skin), [landing, chosen, skin, where]);
}

/** The footer's contact lines (plain, one a line) and the owner's links that check out (`https:`, `mailto:` or a page of the shop's). */
export function footerLines(studio: Studio | null): { contact: string[]; links: { label: string; to: Target }[] } {
  const footer = studio?.footer;
  if (footer === undefined) return { contact: [], links: [] };
  const links = footer.links.flatMap((link) => {
    const to = targetOf(link.url);
    const label = plainLine(link.label, 40);
    return to === null || label === "" ? [] : [{ label, to }];
  });
  return { contact: footer.contact.map((line) => plainLine(line, 120)).filter((line) => line !== ""), links };
}

export function HeaderPoint() {
  const { t } = useI18n();
  const studio = useShop((s) => s.catalogue?.studio ?? null);
  const { theme } = useContext(LookContext);
  const pages = useOwnerPages("nav");
  const name = nameOf(studio, t);
  return <Slot id="header" props={{ brand: { name, logo: logoOf(studio, name), tagline: studio?.tagline ?? t("shop.brand.tag") }, theme, pages }} />;
}

/** The footer's five help pages, in the order they always had. */
const HELP: [Link["to"], Parameters<TFunction>[0]][] = [
  ["postage", "shop.footer.postage"],
  ["care", "shop.footer.care"],
  ["again", "shop.footer.again"],
  ["ask", "shop.footer.ask"],
  ["wrong", "shop.footer.wrong"],
];

export function FooterPoint() {
  const { t } = useI18n();
  const studio = useShop((s) => s.catalogue?.studio ?? null);
  const euOn = studio?.euOn === true;
  const { theme } = useContext(LookContext);
  const pages = useOwnerPages("footer");
  const name = nameOf(studio, t);
  const { contact, links } = footerLines(studio);
  const legal: Link[] = [
    { label: t("legal.band.legalNotice"), to: "legal-notice" },
    { label: t("legal.band.terms"), to: "terms" },
    { label: t("legal.band.privacy"), to: "privacy" },
    ...(euOn ? [{ label: t("legal.band.withdrawal"), to: "withdrawal" } as Link] : []),
    { label: t("legal.band.shipping"), to: "postage" },
    ...(euOn ? [{ label: t("legal.band.cancel"), to: "withdraw" } as Link] : []),
  ];
  return (
    <Slot
      id="footer"
      props={{
        brand: { name, logo: logoOf(studio, name) },
        line: studio === null ? null : t("shop.footer.line", { studio: studio.name, address: studio.address ?? "" }),
        help: HELP.map(([to, key]) => ({ label: t(key), to })),
        pages,
        legal,
        theme,
        contact,
        links,
      }}
    />
  );
}

export function CardPoint({ product }: { product: Product }) {
  const { t, locale } = useI18n();
  const materials = useShop((s) => s.catalogue?.materials ?? []);
  const currency = useShop((s) => s.config.currency);
  return <Slot id="product.card" props={{ item: cardItem(product, materials, { currency, locale, t }) }} />;
}

// ── the announcement and the home page ──────────────────────────────────────

/** The owner's line as one line of plain text: every run of spaces and line breaks one space, 160 characters at most. */
export function plainLine(typed: string | null | undefined, max = 160): string {
  return Array.from((typed ?? "").replace(/\s+/g, " ").trim()).slice(0, max).join("").trim();
}

/** A picture the owner gave the home page, with their words for it; no words, and it is only decoration. */
function pictureOf(url: string | null, alt: string | null): Image {
  return url === null ? null : { url, alt: plainLine(alt) };
}

/** The announcement's props, or null while the owner's line is empty. Its link is drawn only when it checks out. */
export function announcementProps(home: StudioHome | null | undefined, t: TFunction): SlotInput<"announcement"> | null {
  const text = plainLine(home?.announcement);
  if (text === "" || home?.announcementShown === false) return null;
  const to = targetOf(home?.announcementLink);
  const label = plainLine(home?.announcementLinkLabel, 40);
  return { text, link: to === null ? null : { label: label === "" ? t("shop.announce.more") : label, to } };
}

/** On every screen but the checkout, while the owner's line is set. */
export function AnnouncementPoint() {
  const { t } = useI18n();
  const home = useShop((s) => s.catalogue?.studio.home ?? null);
  const view = useShop((s) => s.view);
  const props = announcementProps(home, t);
  if (props === null || view === "checkout") return null;
  return <Slot id="announcement" props={props} />;
}

/** The quickest piece's studio days, as the home page says them; null with no pieces in the shop. */
export function leadFigure(products: readonly Product[], locale: string, t: TFunction): HomeFigure | null {
  if (products.length === 0) return null;
  const days = Math.min(...products.map((p) => p.leadDays));
  return { kind: "lead-days", value: count(days, locale), unit: t("shop.benefits.days", {}, days) };
}

/** The day the quickest piece would be posted by if it were ordered now, as Adminium's dry run dates it; null until it answers. */
export function postByFigure(postBy: unknown, locale: string): HomeFigure | null {
  const value = dayShort(postBy, locale);
  return value === "" ? null : { kind: "post-by", value, unit: null };
}

export function heroProps(studio: Studio, products: readonly Product[], from: { locale: string; t: TFunction }): SlotInput<"home.hero"> {
  const home = studio.home;
  return {
    title: plainLine(home?.heroHeading, 80) || nameOf(studio, from.t),
    sub: plainLine(home?.heroLine, 200) || studio.about || null,
    picture: pictureOf(home?.heroPicture ?? null, home?.heroAlt ?? null),
    cta: { label: from.t("shop.hero.cta"), to: "pieces" },
    figure: leadFigure(products, from.locale, from.t),
  };
}

/** The ids the newest pieces were given last: higher is newer. */
const newness = (product: Product) => (Number.isFinite(Number(product.id)) ? Number(product.id) : 0);

/** The home page's featured pieces: the owner's picks in the shop's order, else the newest; four at most, fewer when the shop has fewer. */
export function featuredPieces(products: readonly Product[]): Product[] {
  const picked = products.filter((p) => p.featured === true);
  const list = picked.length > 0 ? picked : [...products].sort((a, b) => newness(b) - newness(a));
  return list.slice(0, 4);
}

export function benefitsOf(products: readonly Product[], postBy: unknown, from: { locale: string; t: TFunction }): Benefit[] {
  const { t, locale } = from;
  return [
    { label: t("shop.benefits.made.label"), text: t("shop.benefits.made.text"), figure: leadFigure(products, locale, t) },
    { label: t("shop.benefits.post.label"), text: t("shop.benefits.post.text"), figure: postByFigure(postBy, locale) },
    { label: t("shop.benefits.proof.label"), text: t("shop.benefits.proof.text"), figure: null },
  ];
}

/** The owner's story as paragraphs: a blank line between two. */
export function richOf(typed: string | null | undefined): Rich {
  return (typed ?? "")
    .split(/\n\s*\n/)
    .map((p) => p.replace(/\s+/g, " ").trim())
    .filter((p) => p !== "")
    .map((text) => ({ p: [{ text }] }));
}

/** The story's props, or null while the owner has written none. */
export function storyProps(home: StudioHome | null | undefined, t: TFunction): SlotInput<"home.story"> | null {
  const text = richOf(home?.storyText);
  if (text.length === 0) return null;
  return {
    title: plainLine(home?.storyTitle, 60) || t("shop.story.title"),
    text,
    more: { label: t("shop.story.more"), to: "about" },
    picture: pictureOf(home?.storyPicture ?? null, home?.storyAlt ?? null),
  };
}

export function HeroPoint() {
  const { t, locale } = useI18n();
  const studio = useShop((s) => s.catalogue?.studio ?? null);
  const products = useShop((s) => s.catalogue?.products ?? []);
  if (studio === null) return null;
  return <Slot id="home.hero" props={heroProps(studio, products, { locale, t })} />;
}

/** The featured pieces, each drawn by the piece card's slot; no section with no pieces in the shop. */
export function FeaturedPoint() {
  const { t, locale } = useI18n();
  const products = useShop((s) => s.catalogue?.products ?? []);
  const materials = useShop((s) => s.catalogue?.materials ?? []);
  const currency = useShop((s) => s.config.currency);
  const items = featuredPieces(products).map((p) => cardItem(p, materials, { currency, locale, t }));
  if (items.length === 0) return null;
  return <Slot id="home.featured" props={{ items, seeAll: { label: t("shop.featured.seeAll"), to: "pieces" } }} />;
}

export function BenefitsPoint() {
  const { t, locale } = useI18n();
  const products = useShop((s) => s.catalogue?.products ?? []);
  const port = useShop((s) => s.port);
  // The post-by date of the quickest piece comes from the same dry run the postage page shows.
  const quickest = useAfter((s) => s.extras.examples?.[0]?.["post_by"] ?? null);
  useEffect(() => {
    void loadExamples();
  }, [port, products]);
  return <Slot id="home.benefits" props={{ items: benefitsOf(products, quickest, { locale, t }) }} />;
}

export function StoryPoint() {
  const { t } = useI18n();
  const home = useShop((s) => s.catalogue?.studio.home ?? null);
  const props = storyProps(home, t);
  return props === null ? null : <Slot id="home.story" props={props} />;
}

/** The categories section's props: the studio's categories with a piece in the shop, in its order; null with none. */
export function categoriesProps(catalogue: Pick<Catalogue, "categories" | "products">): SlotInput<"home.categories"> | null {
  const items = shopCategories(catalogue).map((c) => ({
    name: c.name,
    to: categoryRoute(c.slug),
    // The name is beside it, so the picture is not read out twice.
    picture: c.picture === null ? null : { url: c.picture, alt: "" },
  }));
  return items.length === 0 ? null : { items };
}

export function CategoriesPoint() {
  const catalogue = useShop((s) => s.catalogue);
  const props = catalogue === null ? null : categoriesProps(catalogue);
  return props === null ? null : <Slot id="home.categories" props={props} />;
}

// ── a text page ─────────────────────────────────────────────────────────────

const runsOf = (parts: readonly Inline[]): RichRun[] => parts.map((part) => (part.kind === "link" ? { text: part.text, to: part.href } : { text: part.text }));

/** A legal text's blocks as rich text: a sub-heading kept as one, in strong words for a look that draws paragraphs only. */
export function richOfBlocks(blocks: readonly Block[]): Rich {
  return blocks.map((block): RichBlock => {
    if (block.kind === "heading") return { p: [{ text: block.text, strong: true }], heading: true };
    if (block.kind === "para") return { p: runsOf(block.text) };
    return block.ordered ? { ol: block.items.map(runsOf) } : { ul: block.items.map(runsOf) };
  });
}

/** A text page's props: its parts as the shop cut them, numbered, and their list from five headed parts on. */
export function textPageProps(title: string, changed: string, sections: readonly Section[], tocFrom: number): SlotInput<"page.text"> {
  const parts: TextSection[] = sections.map((s) => ({ id: s.id, n: s.n === null ? "" : String(s.n), heading: s.heading, paragraphs: richOfBlocks(s.blocks) }));
  return { title, changed: changed === "" ? null : changed, sections: parts, toc: parts.filter((p) => p.heading !== null).length >= tocFrom };
}
