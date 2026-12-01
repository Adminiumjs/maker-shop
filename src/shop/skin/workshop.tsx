/**
 * WORKSHOP: THE SHOP'S BUILT-IN DRAWING OF EACH SLOT.
 *
 * Each drawing is given the slot's props (`props.ts`) and draws exactly what
 * the shop drew before the slots were cut: the same elements, classes and
 * words, so the visual run sees no change. A skin package draws the same
 * slots from the same props; where the kit refuses one, Workshop's is drawn.
 *
 * Workshop is the app's own code, so beyond its props it may read the store
 * for what only it draws: which page is current (a link's `aria-current`),
 * and a piece's material colour and icon for its painted stand-in.
 */
import { ArrowRight, TreePine } from "lucide-react";
import { createContext, useContext, type ComponentType, type ReactNode } from "react";

import { useI18n } from "../../i18n/index.tsx";
import { Mono, PieceIcon, Tile } from "../parts.tsx";
import { hrefOf } from "../route.ts";
import { goView, openCatalogue, openProduct, useShop } from "../store.ts";
import { rich } from "../words.tsx";
import { Host, NavHost } from "./hosts.tsx";
import type { HomeFigure, Rich, RichRun, SlotId, SlotProps } from "./props.ts";
import { placeOfRoute } from "./routes.ts";
import { Slot } from "./slot.tsx";

/** Follow a route id with the shop's own router. */
export function follow(to: string): void {
  const place = placeOfRoute(to);
  if (place === null) return;
  if (place.view === "product") openProduct(place.code);
  // The catalogue from a link: on the category it names, or on everything.
  else if (place.view === "pieces") openCatalogue(place.code);
  else if (place.view === "page") goView("page", place.code);
  else goView(place.view);
}

function Header({ brand, pages }: SlotProps["header"]) {
  return (
    <header className="sh-header">
      <div className="sh-header-row">
        <button type="button" className="sh-brand" onClick={() => goView("shop")}>
          {brand.logo !== null ? (
            // The name beside it says who it is, so the picture is not read out twice.
            <img className="sh-brand-logo" src={brand.logo.url} alt="" />
          ) : (
            <span className="sh-brand-mark">
              <TreePine size={18} aria-hidden="true" />
            </span>
          )}
          <span className="sh-brand-text">
            <span className="sh-brand-name">{brand.name}</span>
            {brand.tagline !== null && <span className="sh-brand-tag">{brand.tagline}</span>}
          </span>
        </button>
        <Host id="search" />
        <div className="sh-header-tools">
          <Host id="basket" />
          <Host id="theme" />
        </div>
        {/* The shop's own nav, with the owner's pages after its places. */}
        <NavHost pages={pages} />
      </div>
    </header>
  );
}

/**
 * The studio's own lines in a footer: its contact lines as plain text and its links (each checked by the shop
 * before it is given: a page of the shop's, an `https:` or a `mailto:` address). Nothing while it has neither. A
 * look styles it under its own class, `<prefix>-own`.
 */
export function FooterOwn({ contact = [], links = [], prefix = "sh" }: Pick<SlotProps["footer"], "contact" | "links"> & { prefix?: string }) {
  if (contact.length === 0 && links.length === 0) return null;
  return (
    <div className={`sh-own ${prefix}-own`}>
      {contact.length > 0 && (
        <address className="sh-own-contact">
          {contact.map((line, i) => (
            <span key={i} className="sh-own-line" dir="auto">
              {line}
            </span>
          ))}
        </address>
      )}
      {links.length > 0 && (
        <ul className="sh-own-links">
          {links.map((link, i) => (
            <li key={i}>
              <RouteLink to={link.to} className="sh-own-link">
                {link.label}
              </RouteLink>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Footer({ line, help, pages, contact, links, t }: SlotProps["footer"]) {
  const view = useShop((s) => s.view);
  const code = useShop((s) => s.productCode);
  return (
    <footer className="sh-footer">
      <nav className="sh-footer-links" aria-label={t.help}>
        {[...pages, ...help].map((link) => {
          const place = placeOfRoute(link.to);
          return (
            <button key={link.to} type="button" className="sh-footer-link" aria-current={place !== null && view === place.view && (place.view !== "page" || code === place.code) ? "page" : undefined} onClick={() => follow(link.to)}>
              {link.label}
            </button>
          );
        })}
      </nav>
      <FooterOwn contact={contact} links={links} />
      {line !== null && <span className="sh-footer-line">{line}</span>}
    </footer>
  );
}

function Card({ item, t: words }: SlotProps["product.card"]) {
  const { t } = useI18n();
  const code = placeOfRoute(item.to)?.code ?? null;
  const product = useShop((s) => s.catalogue?.products.find((p) => p.code === code) ?? null);
  const tint = useShop((s) => (product === null ? null : (s.catalogue?.materials.find((m) => String(m.id) === String(product.materialId))?.tint ?? null)));
  return (
    <button type="button" className="sh-piece" onClick={() => follow(item.to)}>
      <Tile tint={tint} photo={item.picture?.url ?? null} className="sh-piece-tile">
        {item.picture === null && (
          <span className="sh-tile-icon">
            <PieceIcon name={item.icon} size={52} />
          </span>
        )}
        {item.size !== null && <Mono className="sh-tile-chip sh-tile-chip--start">{item.size}</Mono>}
        {item.yours && <span className="sh-tile-chip sh-tile-chip--end">{words.yours}</span>}
      </Tile>
      <span className="sh-piece-body">
        <span className="sh-piece-head">
          <span className="sh-piece-name">{item.name}</span>
          <Mono className="sh-piece-price">{item.price}</Mono>
        </span>
        <span className="sh-piece-material">{item.made}</span>
        <span className="sh-piece-chips">
          <span className="sh-pill sh-pill--accent">{words.madeToOrder}</span>
          <span className="sh-pill">{rich(t, "shop.home.tile.lead", { days: <Mono>{item.leadDays}</Mono> })}</span>
        </span>
      </span>
    </button>
  );
}

/**
 * A link to a route id or a checked `https:` address: an anchor a shopper may
 * open in a new tab, followed by the shop's own router on a plain click.
 */
export function RouteLink({ to, className, children }: { to: string; className?: string; children: ReactNode }) {
  if (to.startsWith("https://") || to.startsWith("mailto:")) {
    return (
      <a className={className} href={to} rel="noopener noreferrer">
        {children}
      </a>
    );
  }
  const place = placeOfRoute(to);
  return (
    <a
      className={className}
      href={place === null ? undefined : hrefOf(place)}
      onClick={(e) => {
        if (place === null || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
        e.preventDefault();
        follow(to);
      }}
    >
      {children}
    </a>
  );
}

function Announcement({ text, link, t }: SlotProps["announcement"]) {
  return (
    <div className="sh-announce" role="region" aria-label={t.label}>
      {/* The owner's words keep their own direction, whatever the shopper's language. */}
      <span dir="auto">{text}</span>
      {link !== null && (
        <RouteLink to={link.to} className="sh-announce-link">
          {link.label}
        </RouteLink>
      )}
    </div>
  );
}

/** A worked-out figure in the shop's mono face, with its words after it. */
function FigureWords({ figure, className }: { figure: HomeFigure; className: string }) {
  return (
    <span className={className}>
      <Mono className={`${className}-value`}>{figure.value}</Mono>
      {figure.unit !== null && <span className={`${className}-unit`}>{figure.unit}</span>}
    </span>
  );
}

function Hero({ title, sub, picture, cta }: SlotProps["home.hero"]) {
  return (
    <section className={picture === null ? "sh-hero sh-hero--plain" : "sh-hero"} aria-labelledby="sh-hero-title">
      <div className="sh-hero-text">
        <h1 id="sh-hero-title" className="sh-hero-title" dir="auto">
          {title}
        </h1>
        {sub !== null && (
          <p className="sh-hero-sub" dir="auto">
            {sub}
          </p>
        )}
        <RouteLink to={cta.to} className="sh-button sh-button--accent sh-button--big sh-hero-cta">
          {cta.label}
          <ArrowRight size={16} aria-hidden="true" className="sh-flip" />
        </RouteLink>
      </div>
      {picture !== null && <img className="sh-hero-picture" src={picture.url} alt={picture.alt} />}
    </section>
  );
}

function Featured({ items, seeAll, t }: SlotProps["home.featured"]) {
  return (
    <section className="sh-home-part" aria-labelledby="sh-featured-title">
      <div className="sh-home-head">
        <h2 id="sh-featured-title" className="sh-home-title">
          {t.title}
        </h2>
        <RouteLink to={seeAll.to} className="sh-link sh-home-more">
          {seeAll.label}
          <ArrowRight size={14} aria-hidden="true" className="sh-flip" />
        </RouteLink>
      </div>
      <ul className="sh-grid sh-featured" aria-labelledby="sh-featured-title">
        {items.map((item) => (
          <li key={item.to}>
            <Slot id="product.card" props={{ item }} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function Benefits({ items, t }: SlotProps["home.benefits"]) {
  return (
    <section className="sh-benefits" aria-label={t.title}>
      {items.map((b) => (
        <div key={b.label} className="sh-benefit">
          {b.figure !== null && <FigureWords figure={b.figure} className="sh-benefit-figure" />}
          <span className="sh-benefit-label">{b.label}</span>
          <span className="sh-benefit-text">{b.text}</span>
        </div>
      ))}
    </section>
  );
}

function Story({ title, text, more, picture }: SlotProps["home.story"]) {
  return (
    <section className={picture === null ? "sh-story sh-story--plain" : "sh-story"} aria-labelledby="sh-story-title">
      {picture !== null && <img className="sh-story-picture" src={picture.url} alt={picture.alt} />}
      <div className="sh-story-body">
        <h2 id="sh-story-title" className="sh-home-title" dir="auto">
          {title}
        </h2>
        {text.map((block, i) =>
          "p" in block ? (
            <p key={i} className="sh-story-text" dir="auto">
              {block.p.map((run) => run.text).join("")}
            </p>
          ) : null,
        )}
        <RouteLink to={more.to} className="sh-link sh-home-more">
          {more.label}
          <ArrowRight size={14} aria-hidden="true" className="sh-flip" />
        </RouteLink>
      </div>
    </section>
  );
}

function Categories({ items, t }: SlotProps["home.categories"]) {
  return (
    <section className="sh-home-part" aria-labelledby="sh-categories-title">
      <h2 id="sh-categories-title" className="sh-home-title">
        {t.title}
      </h2>
      <ul className="sh-cats">
        {items.map((item) => (
          <li key={item.to}>
            <RouteLink to={item.to} className="sh-cat">
              {item.picture !== null ? <img className="sh-cat-picture" src={item.picture.url} alt={item.picture.alt} /> : <span className="sh-cat-picture" />}
              <span className="sh-cat-name">
                {item.name}
                <ArrowRight size={15} aria-hidden="true" className="sh-flip sh-cat-arrow" />
              </span>
            </RouteLink>
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * Where a text page sits, which only the shop's own looks read: its heading's
 * id, which legal page it is, and the shop's block after the text (the EU's
 * model form, and the way back to the shop). A skin never draws on the legal
 * pages (rules screens), so nothing the shop must show depends on a skin.
 */
export const TextPagePlace = createContext<{ titleId: string; which: string | null; after: ReactNode }>({ titleId: "lg-text-title", which: null, after: null });

/** Moves to a part of the page and gives its heading the focus, without touching the address. */
export function goToPart(id: string): void {
  const heading = typeof document === "undefined" ? null : document.getElementById(id);
  if (heading === null) return;
  heading.scrollIntoView?.({ block: "start" });
  heading.focus({ preventScroll: true });
}

function Runs({ runs }: { runs: readonly RichRun[] }): ReactNode {
  return runs.map((run, i) =>
    run.to !== undefined ? (
      <a key={i} href={run.to} rel="noopener noreferrer" target={run.to.startsWith("http") ? "_blank" : undefined}>
        {run.text}
      </a>
    ) : (
      <span key={i}>{run.text}</span>
    ),
  );
}

/** Rich text as the shop draws its legal texts: a sub-heading as one, every word a text node. */
export function RichText({ blocks }: { blocks: Rich }) {
  return (
    <>
      {blocks.map((block, i) => {
        if ("p" in block) {
          if (block.heading === true) return <h3 key={i}>{block.p.map((run) => run.text).join("")}</h3>;
          return (
            <p key={i}>
              <Runs runs={block.p} />
            </p>
          );
        }
        const ordered = "ol" in block;
        const items = (ordered ? block.ol : block.ul).map((runs, j) => (
          <li key={j}>
            <Runs runs={runs} />
          </li>
        ));
        return ordered ? <ol key={i}>{items}</ol> : <ul key={i}>{items}</ul>;
      })}
    </>
  );
}

function PageText({ title, changed, sections, toc, t }: SlotProps["page.text"]) {
  const { t: words } = useI18n();
  const place = useContext(TextPagePlace);
  const headed = sections.filter((s) => s.heading !== null);
  return (
    <article className={`sh-screen lg-page lg-doc${toc ? " lg-doc--toc" : ""}`} aria-labelledby={place.titleId} data-legal-page={place.which ?? undefined}>
      {toc && (
        <nav className="lg-toc" data-noprint="" aria-label={t.toc}>
          <span className="sh-kicker lg-toc-kicker">{t.toc}</span>
          {headed.map((s) => (
            <a
              key={s.id}
              className="lg-toc-link"
              href={`#${s.id}`}
              onClick={(e) => {
                e.preventDefault();
                goToPart(s.id);
              }}
            >
              <Mono className="lg-toc-n">{s.n}</Mono>
              {s.heading}
            </a>
          ))}
        </nav>
      )}
      <div className="lg-body sa-page">
        <div className="lg-head">
          <h1 id={place.titleId} className="sh-h1 sh-h1--page sa-h1">
            {title}
          </h1>
          <div className="lg-meta">
            {changed !== null && <span className="lg-changed">{rich(words, "legal.changed", { date: <Mono className="lg-date">{changed}</Mono> })}</span>}
            <Host id="print" />
          </div>
        </div>
        <div className="lg-text">
          {sections.length === 0 ? (
            <p className="lg-empty">{t.notWritten}</p>
          ) : (
            sections.map((s) => (
              <section key={s.id} className="lg-part" aria-labelledby={s.heading === null ? undefined : s.id}>
                {s.heading !== null && (
                  <h2 id={s.id} tabIndex={-1} className="lg-part-h">
                    <Mono className="lg-part-n">{s.n}</Mono>
                    {s.heading}
                  </h2>
                )}
                <RichText blocks={s.paragraphs} />
              </section>
            ))
          )}
        </div>
        {place.after}
      </div>
    </article>
  );
}

export const WORKSHOP: { [K in SlotId]: ComponentType<SlotProps[K]> } = {
  header: Header,
  footer: Footer,
  "product.card": Card,
  announcement: Announcement,
  "home.hero": Hero,
  "home.featured": Featured,
  "home.benefits": Benefits,
  "home.story": Story,
  "home.categories": Categories,
  "page.text": PageText,
};
