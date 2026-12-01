/**
 * EDITORIAL: A MAGAZINE ABOUT THE WORK.
 *
 * The look's own drawing of each slot whose layout is not Workshop's: a
 * masthead header, a colophon footer, an edge-to-edge piece card, and the home
 * page as a magazine spread (a full-bleed picture over the headline, a
 * numbered list of what the studio makes, one large piece beside three small,
 * the reasons to order between rules, the story in two columns with a pull
 * quote), and the legal texts as a long read. The announcement is Workshop's
 * markup, restyled by the sheet.
 *
 * Each drawing is given the same props as Workshop's and places the same hosts
 * (the shop's own search, basket, nav, theme switch and Print button). Like
 * Workshop it is the app's own code, so it may read the store for what only
 * the app draws: a piece's painted stand-in while it has no photo, and which
 * page is current.
 *
 * Every class starts `ed-`; the sheet (`editorial.css`) draws them, scoped to
 * the look. Hooks the shop's own print sheet and tests read (`lg-*` on a text
 * page) are kept where they are.
 */
import { ArrowRight } from "lucide-react";
import { useContext, type ComponentType, type ReactNode } from "react";

import { useI18n } from "../../../i18n/index.tsx";
import { Mono, PieceIcon, Tile } from "../../parts.tsx";
import { goView, useShop } from "../../store.ts";
import { rich } from "../../words.tsx";
import { Host, NavHost } from "../../skin/hosts.tsx";
import type { HomeFigure, Rich, RichRun, SlotId, SlotProps } from "../../skin/props.ts";
import { placeOfRoute } from "../../skin/routes.ts";
import { Slot } from "../../skin/slot.tsx";
import { follow, FooterOwn, RouteLink, TextPagePlace } from "../../skin/workshop.tsx";

// ── the masthead and the colophon ───────────────────────────────────────────

function Header({ brand, pages }: SlotProps["header"]) {
  return (
    <header className="ed-header" data-noprint="">
      <div className="ed-header-row">
        <button type="button" className="ed-brand" onClick={() => goView("shop")}>
          {/* The name beside it says who it is, so the picture is not read out twice. */}
          {brand.logo !== null && <img className="ed-brand-logo" src={brand.logo.url} alt="" />}
          <span className="ed-brand-text">
            <span className="ed-brand-name">{brand.name}</span>
            {brand.tagline !== null && <span className="ed-brand-tag">{brand.tagline}</span>}
          </span>
        </button>
        <div className="ed-header-nav">
          <NavHost pages={pages} />
        </div>
        <div className="ed-header-tools">
          <Host id="search" />
          <Host id="theme" />
          <Host id="basket" />
        </div>
      </div>
    </header>
  );
}

function Footer({ brand, line, help, pages, contact, links, t }: SlotProps["footer"]) {
  const view = useShop((s) => s.view);
  const code = useShop((s) => s.productCode);
  return (
    <footer className="ed-footer" data-noprint="">
      <div className="ed-footer-inner">
        <div className="ed-colophon">
          <p className="ed-colophon-name">{brand.name}</p>
          {line !== null && <p className="ed-colophon-line">{line}</p>}
          <FooterOwn contact={contact} links={links} prefix="ed" />
        </div>
        <nav className="ed-footer-nav" aria-label={t.help}>
          <span className="ed-kicker" aria-hidden="true">
            <Mono>01</Mono> · {t.help}
          </span>
          <ul className="ed-footer-links">
            {[...pages, ...help].map((link) => {
              const place = placeOfRoute(link.to);
              return (
                <li key={link.to}>
                  <button type="button" className="ed-footer-link" aria-current={place !== null && view === place.view && (place.view !== "page" || code === place.code) ? "page" : undefined} onClick={() => follow(link.to)}>
                    {link.label}
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>
      </div>
    </footer>
  );
}

// ── the piece card ──────────────────────────────────────────────────────────

function Card({ item, t: words }: SlotProps["product.card"]) {
  const { t } = useI18n();
  const code = placeOfRoute(item.to)?.code ?? null;
  const product = useShop((s) => s.catalogue?.products.find((p) => p.code === code) ?? null);
  const tint = useShop((s) => (product === null ? null : (s.catalogue?.materials.find((m) => String(m.id) === String(product.materialId))?.tint ?? null)));
  return (
    <button type="button" className="ed-card" onClick={() => follow(item.to)}>
      <span className="ed-card-picture">
        {item.picture !== null ? (
          // The card's name says what it is; the picture is not read out again.
          <img src={item.picture.url} alt="" />
        ) : (
          <Tile tint={tint} className="ed-card-tile">
            <span className="ed-card-icon">
              <PieceIcon name={item.icon} size={48} />
            </span>
          </Tile>
        )}
      </span>
      <span className="ed-card-body">
        <span className="ed-card-name">{item.name}</span>
        <span className="ed-card-meta">
          <span className="ed-card-made">{item.made}</span>
          <span aria-hidden="true">·</span>
          <Mono className="ed-card-price">{item.price}</Mono>
        </span>
        <span className="ed-card-foot">
          <span className="ed-card-lead">{rich(t, "shop.home.tile.lead", { days: <Mono>{item.leadDays}</Mono> })}</span>
          {item.yours && <span className="ed-card-yours">{words.yours}</span>}
        </span>
      </span>
    </button>
  );
}

// ── the home page ───────────────────────────────────────────────────────────

function Hero({ title, sub, picture, cta }: SlotProps["home.hero"]) {
  return (
    <section className={picture === null ? "ed-hero ed-hero--plain" : "ed-hero"} aria-labelledby="ed-hero-title">
      {picture !== null && <img className="ed-hero-picture" src={picture.url} alt={picture.alt} />}
      <div className="ed-hero-text">
        <h1 id="ed-hero-title" className="ed-hero-title" dir="auto">
          {title}
        </h1>
        <div className="ed-hero-stand">
          {sub !== null && (
            <p className="ed-hero-sub" dir="auto">
              {sub}
            </p>
          )}
          <RouteLink to={cta.to} className="ed-button ed-button--accent ed-hero-cta">
            {cta.label}
            <ArrowRight size={17} aria-hidden="true" className="sh-flip" />
          </RouteLink>
        </div>
      </div>
    </section>
  );
}

/** A two-digit place in a list, in the shopper's digits' order: 01, 02, … */
const place = (i: number) => String(i + 1).padStart(2, "0");

function Categories({ items, t }: SlotProps["home.categories"]) {
  return (
    <section className="ed-cats" aria-labelledby="ed-cats-title">
      <h2 id="ed-cats-title" className="ed-section-title">
        {t.title}
      </h2>
      <ol className="ed-cats-list">
        {items.map((item, i) => (
          <li key={item.to}>
            <RouteLink to={item.to} className="ed-cat">
              <Mono className="ed-cat-n">{place(i)}</Mono>
              <span className="ed-cat-name">{item.name}</span>
              {item.picture !== null && <img className="ed-cat-picture" src={item.picture.url} alt={item.picture.alt} />}
              <ArrowRight size={18} aria-hidden="true" className="sh-flip ed-cat-arrow" />
            </RouteLink>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Featured({ items, seeAll, t }: SlotProps["home.featured"]) {
  return (
    <section className="ed-featured" aria-labelledby="ed-featured-title">
      <div className="ed-section-head">
        <h2 id="ed-featured-title" className="ed-section-title">
          {t.title}
        </h2>
        <RouteLink to={seeAll.to} className="ed-more">
          {seeAll.label}
          <ArrowRight size={16} aria-hidden="true" className="sh-flip" />
        </RouteLink>
      </div>
      <ul className="ed-featured-grid" aria-labelledby="ed-featured-title">
        {items.map((item) => (
          <li key={item.to}>
            <Slot id="product.card" props={{ item }} />
          </li>
        ))}
      </ul>
    </section>
  );
}

/** A worked-out figure: a count of days in the display face, a date in the shop's mono face, as every date is. */
function FigureWords({ figure }: { figure: HomeFigure }) {
  return (
    <span className={`ed-benefit-figure ed-benefit-figure--${figure.kind}`}>
      {figure.kind === "post-by" ? <Mono className="ed-benefit-value">{figure.value}</Mono> : <span className="ed-benefit-value">{figure.value}</span>}
      {figure.unit !== null && <span className="ed-benefit-unit">{figure.unit}</span>}
    </span>
  );
}

function Benefits({ items, t }: SlotProps["home.benefits"]) {
  return (
    <section className="ed-benefits" aria-label={t.title}>
      {items.map((b) => (
        <div key={b.label} className="ed-benefit">
          {b.figure !== null && <FigureWords figure={b.figure} />}
          <span className="ed-benefit-label">{b.label}</span>
          <span className="ed-benefit-text">{b.text}</span>
        </div>
      ))}
    </section>
  );
}

/** The story's last sentence, which the spread pulls out as its quote. */
export function pullOf(text: Rich): string | null {
  const last = [...text].reverse().find((block): block is { p: RichRun[] } => "p" in block);
  if (last === undefined) return null;
  const words = last.p.map((run) => run.text).join("").trim();
  const sentences = words.split(/(?<=[.!?。؟])\s+/).filter((s) => s !== "");
  return sentences.at(-1) ?? null;
}

function Story({ title, text, more, picture }: SlotProps["home.story"]) {
  const pull = pullOf(text);
  return (
    <section className={picture === null ? "ed-story ed-story--plain" : "ed-story"} aria-labelledby="ed-story-title">
      <div className="ed-story-body">
        <h2 id="ed-story-title" className="ed-section-title" dir="auto">
          {title}
        </h2>
        {/* The pull quote repeats the story's own last line, so a reader hears it once, in the text. */}
        {pull !== null && (
          <p className="ed-pull" aria-hidden="true" dir="auto">
            {pull}
          </p>
        )}
        <div className="ed-story-text">
          {text.map((block, i) =>
            "p" in block ? (
              <p key={i} dir="auto">
                {block.p.map((run) => run.text).join("")}
              </p>
            ) : null,
          )}
        </div>
        <RouteLink to={more.to} className="ed-button ed-button--rule">
          {more.label}
        </RouteLink>
      </div>
      {picture !== null && <img className="ed-story-picture" src={picture.url} alt={picture.alt} />}
    </section>
  );
}

// ── a text page ─────────────────────────────────────────────────────────────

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
    ) : run.strong === true ? (
      <strong key={i}>{run.text}</strong>
    ) : (
      <span key={i}>{run.text}</span>
    ),
  );
}

/** Rich text as the shop's looks draw a legal text: a sub-heading as one, every word a text node. */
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
 * A legal text as a long read: the title and its date over a rule, the list
 * of parts as a numbered contents column, then each part under its number.
 */
function PageText({ title, changed, sections, toc, t }: SlotProps["page.text"]) {
  const { t: words } = useI18n();
  const where = useContext(TextPagePlace);
  const headed = sections.filter((s) => s.heading !== null);
  return (
    <article className="sh-screen lg-page ed-text" aria-labelledby={where.titleId} data-legal-page={where.which ?? undefined}>
      <div className="lg-body ed-text-inner">
        <div className="lg-head ed-text-head">
          <h1 id={where.titleId} className="ed-text-title">
            {title}
          </h1>
          <div className="lg-meta ed-text-meta">
            {changed !== null && <span className="lg-changed">{rich(words, "legal.changed", { date: <Mono className="lg-date">{changed}</Mono> })}</span>}
            <Host id="print" />
          </div>
        </div>
        {toc && (
          <nav className="lg-toc ed-toc" data-noprint="" aria-label={t.toc}>
            <span className="ed-kicker">{t.toc}</span>
            <ol className="ed-toc-list">
              {headed.map((s) => (
                <li key={s.id}>
                  <a
                    className="lg-toc-link ed-toc-link"
                    href={`#${s.id}`}
                    onClick={(e) => {
                      e.preventDefault();
                      goToPart(s.id);
                    }}
                  >
                    <Mono className="ed-toc-n">{s.n}</Mono>
                    {s.heading}
                  </a>
                </li>
              ))}
            </ol>
          </nav>
        )}
        <div className="lg-text ed-text-body">
          {sections.length === 0 ? (
            <p className="lg-empty">{t.notWritten}</p>
          ) : (
            sections.map((s) => (
              <section key={s.id} className="lg-part ed-part" aria-labelledby={s.heading === null ? undefined : s.id}>
                {s.heading !== null && (
                  <h2 id={s.id} tabIndex={-1} className="lg-part-h ed-part-h">
                    <Mono className="lg-part-n ed-part-n">{s.n}</Mono>
                    {s.heading}
                  </h2>
                )}
                <RichText blocks={s.paragraphs} />
              </section>
            ))
          )}
        </div>
        {where.after}
      </div>
    </article>
  );
}

/** The slots Editorial draws itself; the announcement is Workshop's, restyled. */
export const EDITORIAL: { [K in SlotId]?: ComponentType<SlotProps[K]> } = {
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
