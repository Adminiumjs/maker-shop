/**
 * POSTER: THE LOOK'S OWN DRAWING OF THE SLOTS WHOSE LAYOUT IS NOT WORKSHOP'S.
 *
 * Loud and modern, screen-printed: 2 px ink outlines, hard offset shadows,
 * sticker badges and colour-block tiles. Each drawing is given exactly the
 * slot's props (`../../skin/props.ts`), the same ones Workshop's is, and
 * places the same hosts where the slot has them (the search, the basket, the
 * nav, the theme switch; a text page's Print). Where Poster only changes the
 * colours or the corners (the announcement), Workshop's drawing is kept and
 * `poster.css` restyles it.
 *
 * Every class starts `po-`; `poster.css` draws them, scoped to the look.
 * Like Workshop, a built-in look is the app's own code, so beyond its props
 * it may read the store for what only it draws: which page is current, and a
 * piece's material colour for its painted stand-in.
 */
import { ArrowRight } from "lucide-react";
import { useContext, type ComponentType, type ReactNode } from "react";

import { useI18n } from "../../../i18n/index.tsx";
import { Mono, PieceIcon, Tile } from "../../parts.tsx";
import { hrefOf } from "../../route.ts";
import { goView, useShop } from "../../store.ts";
import { rich } from "../../words.tsx";
import { Host, NavHost } from "../../skin/hosts.tsx";
import type { HomeFigure, Link, Rich, RichRun, SlotId, SlotProps } from "../../skin/props.ts";
import { placeOfRoute } from "../../skin/routes.ts";
import { Slot } from "../../skin/slot.tsx";
import { follow, FooterOwn, RouteLink, TextPagePlace } from "../../skin/workshop.tsx";

/** Whether a link names the page the shopper is on. */
function useCurrent(to: string): boolean {
  const view = useShop((s) => s.view);
  const code = useShop((s) => s.productCode);
  const place = placeOfRoute(to);
  return place !== null && view === place.view && (place.view !== "page" || code === place.code);
}

/** A link in the footer: an anchor that opens in a new tab and prints, followed by the shop's router on a plain click. */
function FooterLink({ link }: { link: Link }) {
  const current = useCurrent(link.to);
  const place = placeOfRoute(link.to);
  return (
    <a
      className="po-footer-link"
      href={place === null ? undefined : hrefOf(place)}
      aria-current={current ? "page" : undefined}
      onClick={(e) => {
        if (place === null || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
        e.preventDefault();
        follow(link.to);
      }}
    >
      {link.label}
    </a>
  );
}

function Header({ brand, pages }: SlotProps["header"]) {
  return (
    <header className="po-header">
      <div className="po-header-card">
        <button type="button" className="po-brand" onClick={() => goView("shop")}>
          {/* The name beside it says who it is, so the picture is not read out twice. */}
          {brand.logo !== null && <img className="po-brand-logo" src={brand.logo.url} alt="" />}
          <span className="po-brand-text">
            <span className="po-brand-name">{brand.name}</span>
            {brand.tagline !== null && <span className="po-brand-tag">{brand.tagline}</span>}
          </span>
        </button>
        {/* The shop's own nav, as outlined chips, with the owner's pages after its places. */}
        <NavHost pages={pages} />
        <div className="po-header-tools">
          <Host id="search" />
          <Host id="theme" />
          <Host id="basket" />
        </div>
      </div>
    </header>
  );
}

function Footer({ brand, line, help, pages, contact, links, t }: SlotProps["footer"]) {
  return (
    <footer className="po-footer">
      <div className="po-footer-card">
        <div className="po-footer-body">
          {line !== null && (
            <p className="po-footer-line" dir="auto">
              {line}
            </p>
          )}
          <FooterOwn contact={contact} links={links} prefix="po" />
          <nav className="po-footer-col" aria-labelledby="po-footer-help">
            <h2 id="po-footer-help" className="po-footer-h">
              {t.help}
            </h2>
            <ul className="po-footer-list">
              {help.map((link) => (
                <li key={link.to}>
                  <FooterLink link={link} />
                </li>
              ))}
            </ul>
          </nav>
          {/* The owner's own pages, under the studio's name. */}
          {pages.length > 0 && (
            <nav className="po-footer-col" aria-labelledby="po-footer-pages">
              <h2 id="po-footer-pages" className="po-footer-h" dir="auto">
                {brand.name}
              </h2>
              <ul className="po-footer-list">
                {pages.map((link) => (
                  <li key={link.to}>
                    <FooterLink link={link} />
                  </li>
                ))}
              </ul>
            </nav>
          )}
        </div>
        {/* The studio's name as a printed band: said once already, so not read out again. */}
        <p className="po-footer-name" aria-hidden="true" dir="auto">
          {brand.name}
        </p>
      </div>
    </footer>
  );
}

function Card({ item, t: words }: SlotProps["product.card"]) {
  const { t } = useI18n();
  const code = placeOfRoute(item.to)?.code ?? null;
  const product = useShop((s) => s.catalogue?.products.find((p) => p.code === code) ?? null);
  const tint = useShop((s) => (product === null ? null : (s.catalogue?.materials.find((m) => String(m.id) === String(product.materialId))?.tint ?? null)));
  return (
    <button type="button" className="po-card" onClick={() => follow(item.to)}>
      <Tile tint={tint} photo={item.picture?.url ?? null} className="po-card-tile">
        {item.picture === null && (
          <span className="sh-tile-icon">
            <PieceIcon name={item.icon} size={52} />
          </span>
        )}
      </Tile>
      {item.yours && <span className="po-sticker po-card-yours">{words.yours}</span>}
      <span className="po-card-body">
        <span className="po-card-name">{item.name}</span>
        <span className="po-card-figures">
          <Mono className="po-price">{item.price}</Mono>
          {item.size !== null && <Mono className="po-card-size">{item.size}</Mono>}
        </span>
        <span className="po-card-meta">
          <span className="po-card-made">{item.made}</span>
          <span className="po-card-lead">{rich(t, "shop.home.tile.lead", { days: <Mono className="po-card-days">{item.leadDays}</Mono> })}</span>
        </span>
      </span>
    </button>
  );
}

/** A worked-out figure as a round sticker: the figure in the shop's mono face, its words under it. */
function Sticker({ figure }: { figure: HomeFigure }) {
  return (
    <p className={figure.unit === null ? "po-hero-sticker po-hero-sticker--date" : "po-hero-sticker"}>
      <Mono className="po-hero-sticker-value">{figure.value}</Mono>
      {figure.unit !== null && <span className="po-hero-sticker-unit">{figure.unit}</span>}
    </p>
  );
}

function Hero({ title, sub, picture, cta, figure }: SlotProps["home.hero"]) {
  return (
    <section className={picture === null ? "po-hero po-hero--plain" : "po-hero"} aria-labelledby="sh-hero-title">
      <div className="po-hero-text">
        <h1 id="sh-hero-title" className="po-hero-title" dir="auto">
          {title}
        </h1>
        {sub !== null && (
          <p className="po-hero-sub" dir="auto">
            {sub}
          </p>
        )}
        <RouteLink to={cta.to} className="po-button po-button--accent po-button--big">
          {cta.label}
          <ArrowRight size={19} aria-hidden="true" className="sh-flip" />
        </RouteLink>
        {picture === null && figure !== null && <Sticker figure={figure} />}
      </div>
      {picture !== null && (
        <div className="po-hero-figure">
          <img className="po-hero-picture" src={picture.url} alt={picture.alt} />
          {figure !== null && <Sticker figure={figure} />}
        </div>
      )}
    </section>
  );
}

/** A section's heading and its way on, as the home's sections draw them. */
function SectionHead({ id, title, more }: { id: string; title: string; more?: Link }) {
  return (
    <div className="po-section-head">
      <h2 id={id} className="po-section-title" dir="auto">
        {title}
      </h2>
      {more !== undefined && (
        <RouteLink to={more.to} className="po-button po-button--small">
          {more.label}
          <ArrowRight size={16} aria-hidden="true" className="sh-flip" />
        </RouteLink>
      )}
    </div>
  );
}

function Categories({ items, t }: SlotProps["home.categories"]) {
  return (
    <section className="po-section" aria-labelledby="sh-categories-title">
      <SectionHead id="sh-categories-title" title={t.title} />
      <ul className="po-cats">
        {items.map((item, i) => (
          <li key={item.to}>
            {/* Colour blocks in turn: the page's two warm grounds and the tomato. */}
            <RouteLink to={item.to} className={`po-cat po-cat--${String(i % 3)}`}>
              {item.picture !== null ? <img className="po-cat-picture" src={item.picture.url} alt={item.picture.alt} /> : <span className="po-cat-picture" aria-hidden="true" />}
              <span className="po-cat-name">
                <span dir="auto">{item.name}</span>
                <ArrowRight size={22} aria-hidden="true" className="sh-flip po-cat-arrow" />
              </span>
            </RouteLink>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Featured({ items, seeAll, t }: SlotProps["home.featured"]) {
  return (
    <section className="po-section" aria-labelledby="sh-featured-title">
      <SectionHead id="sh-featured-title" title={t.title} more={seeAll} />
      <ul className="po-featured" aria-labelledby="sh-featured-title">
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
    <section className="po-benefits" aria-label={t.title}>
      {items.map((b) => (
        <div key={b.label} className="po-benefit">
          {b.figure !== null && (
            <span className="po-benefit-figure">
              <Mono className="po-benefit-value">{b.figure.value}</Mono>
              {b.figure.unit !== null && <span className="po-benefit-unit">{b.figure.unit}</span>}
            </span>
          )}
          <span className="po-benefit-label">{b.label}</span>
          <span className="po-benefit-text">{b.text}</span>
        </div>
      ))}
    </section>
  );
}

function Story({ title, text, more, picture }: SlotProps["home.story"]) {
  return (
    <section className={picture === null ? "po-story po-story--plain" : "po-story"} aria-labelledby="sh-story-title">
      <div className="po-story-body">
        <h2 id="sh-story-title" className="po-section-title" dir="auto">
          {title}
        </h2>
        {text.map((block, i) =>
          "p" in block ? (
            <p key={i} className="po-story-text" dir="auto">
              {block.p.map((run) => run.text).join("")}
            </p>
          ) : null,
        )}
        <RouteLink to={more.to} className="po-button po-button--on-accent">
          {more.label}
          <ArrowRight size={16} aria-hidden="true" className="sh-flip" />
        </RouteLink>
      </div>
      {picture !== null && <img className="po-story-picture" src={picture.url} alt={picture.alt} />}
    </section>
  );
}

/** Moves to a part of the page and gives its heading the focus, without touching the address. */
function goToPart(id: string): void {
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

/** Rich text as a legal text draws it: a sub-heading as one, every word a text node. */
function RichText({ blocks }: { blocks: Rich }) {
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

/**
 * A text page as a printed sheet: the title in the display face over a
 * tomato rule, the day it changed in mono beside Print, "On this page" as an
 * outlined card, each part's number on a sticker. The same structure and
 * classes as Workshop's (`lg-*`), so the shop's print sheet and its anchors
 * hold; Poster's classes (`po-doc*`) only add the look.
 */
function PageText({ title, changed, sections, toc, t }: SlotProps["page.text"]) {
  const { t: words } = useI18n();
  const place = useContext(TextPagePlace);
  const headed = sections.filter((s) => s.heading !== null);
  return (
    <article className={`sh-screen lg-page lg-doc po-doc${toc ? " lg-doc--toc" : ""}`} aria-labelledby={place.titleId} data-legal-page={place.which ?? undefined}>
      {toc && (
        <nav className="lg-toc po-doc-toc" data-noprint="" aria-label={t.toc}>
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
      <div className="lg-body sa-page po-doc-body">
        <div className="lg-head po-doc-head">
          <h1 id={place.titleId} className="sh-h1 sh-h1--page sa-h1 po-doc-title">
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
                    <Mono className="lg-part-n po-doc-n">{s.n}</Mono>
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

/** Poster's drawings; every other slot is Workshop's. */
export const POSTER: { [K in SlotId]?: ComponentType<SlotProps[K]> } = {
  header: Header,
  footer: Footer,
  "product.card": Card,
  "home.hero": Hero,
  "home.categories": Categories,
  "home.featured": Featured,
  "home.benefits": Benefits,
  "home.story": Story,
  "page.text": PageText,
};
