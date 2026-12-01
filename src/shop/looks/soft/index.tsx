/**
 * SOFT: THE LOOK'S OWN DRAWINGS OF THE SLOTS WHOSE LAYOUT IS NOT WORKSHOP'S.
 *
 * Gentle, rounded and photo-led, for the shop that sells keepsakes and
 * gifts: the studio's name centred in the header in a script face, a hero
 * that is a photograph with the words on a scrim, the categories as circles,
 * cards with a rounded photo inset, the reasons to order on the sage second
 * accent, the story beside a round picture, a footer of three soft columns,
 * and the legal texts on one rounded sheet.
 *
 * Each drawing is given the same props as Workshop's (`../../skin/props.ts`)
 * and places the same hosts (the search, the basket, the nav, the theme
 * switch, the print button), so the shop behaves the same in either look.
 * The legal band is the shop's, after the footer, as in every look.
 *
 * On a phone the header keeps the name at 32 px and the basket beside it;
 * the search, the nav and the theme switch move behind the menu button, in a
 * panel that holds the focus until it is closed.
 */
import { ArrowRight, Menu, X } from "lucide-react";
import { useCallback, useContext, useEffect, useId, useRef, useState, type ComponentType } from "react";

import { useI18n } from "../../../i18n/index.tsx";
import { Mono, PieceIcon, Tile } from "../../parts.tsx";
import { goView, useShop } from "../../store.ts";
import { rich } from "../../words.tsx";
import { Host, NavHost } from "../../skin/hosts.tsx";
import type { HomeFigure, Link, SlotId, SlotProps } from "../../skin/props.ts";
import { placeOfRoute } from "../../skin/routes.ts";
import { Slot } from "../../skin/slot.tsx";
import { follow, FooterOwn, goToPart, RichText, RouteLink, TextPagePlace } from "../../skin/workshop.tsx";

/** Where the header puts the search, the nav and the theme switch behind the menu button (the sheet's own breakpoint). */
const PHONE = "(max-width: 899px)";

/** Everything a keyboard can reach inside a box, in order. */
const REACHABLE = 'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** The phone's menu: the search, the nav and the theme switch, holding the focus until it is closed. */
function MenuPanel({ id, name, pages, onClose }: { id: string; name: string; pages: readonly Link[]; onClose: (back: boolean) => void }) {
  const { t } = useI18n();
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = panel.current;
    box?.querySelector<HTMLElement>("[data-sf-first]")?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose(true);
        return;
      }
      if (e.key !== "Tab" || box === null) return;
      const reach = [...box.querySelectorAll<HTMLElement>(REACHABLE)];
      if (reach.length === 0) return;
      const first = reach[0]!;
      const last = reach[reach.length - 1]!;
      if (e.shiftKey && (document.activeElement === first || !box.contains(document.activeElement))) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (document.activeElement === last || !box.contains(document.activeElement))) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="sf-menu">
      {/* A click beside the panel closes it; the keyboard has the close button and Escape. */}
      <div className="sf-menu-scrim" onClick={() => onClose(true)} />
      <div ref={panel} id={id} className="sf-menu-panel" role="dialog" aria-modal="true" aria-label={t("studio.menu")}>
        <div className="sf-menu-head">
          <span className="sf-menu-name" dir="auto">
            {name}
          </span>
          <button type="button" className="sf-round" aria-label={t("studio.close")} data-sf-first="" onClick={() => onClose(true)}>
            <X size={19} aria-hidden="true" />
          </button>
        </div>
        <Host id="search" />
        <NavHost pages={pages} />
        <div className="sf-menu-theme">
          <Host id="theme" />
        </div>
      </div>
    </div>
  );
}

function Header({ brand, pages }: SlotProps["header"]) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const view = useShop((s) => s.view);
  const code = useShop((s) => s.productCode);
  const close = useCallback((back: boolean) => {
    setOpen(false);
    if (back) button.current?.focus();
  }, []);
  // A place chosen in the menu (a nav item, a search) closes it; the new screen takes the reader.
  useEffect(() => setOpen(false), [view, code]);
  // Wider than a phone, the menu's controls are in the header itself.
  useEffect(() => {
    if (!open || typeof window.matchMedia !== "function") return;
    const phone = window.matchMedia(PHONE);
    const onChange = () => {
      if (!phone.matches) setOpen(false);
    };
    phone.addEventListener?.("change", onChange);
    return () => phone.removeEventListener?.("change", onChange);
  }, [open]);
  return (
    <header className="sf-header">
      <div className="sf-header-row">
        <div className="sf-header-start">
          <button ref={button} type="button" className="sf-round sf-menu-button" aria-label={t("studio.menu")} aria-expanded={open} aria-controls={open ? panelId : undefined} onClick={() => setOpen(true)}>
            <Menu size={20} aria-hidden="true" />
          </button>
          {/* While the menu is open its own search, nav and switch are the ones on the page. */}
          {!open && (
            <div className="sf-header-search">
              <Host id="search" />
            </div>
          )}
        </div>
        <button type="button" className="sf-brand" onClick={() => goView("shop")}>
          {brand.logo !== null && <img className="sf-brand-logo" src={brand.logo.url} alt="" />}
          <span className="sf-brand-name" dir="auto">
            {brand.name}
          </span>
          {brand.tagline !== null && <span className="sf-brand-tag">{brand.tagline}</span>}
        </button>
        <div className="sf-header-end">
          {!open && (
            <div className="sf-header-theme">
              <Host id="theme" />
            </div>
          )}
          <Host id="basket" />
        </div>
      </div>
      {!open && (
        <div className="sf-header-nav">
          <NavHost pages={pages} />
        </div>
      )}
      {open && <MenuPanel id={panelId} name={brand.name} pages={pages} onClose={close} />}
    </header>
  );
}

function Announcement({ text, link, t }: SlotProps["announcement"]) {
  return (
    <div className="sf-announce" role="region" aria-label={t.label}>
      <span dir="auto">{text}</span>
      {link !== null && (
        <RouteLink to={link.to} className="sf-announce-link">
          {link.label}
        </RouteLink>
      )}
    </div>
  );
}

function Hero({ title, sub, picture, cta }: SlotProps["home.hero"]) {
  return (
    <section className={picture === null ? "sf-hero sf-hero--plain" : "sf-hero"} aria-labelledby="sf-hero-title">
      {picture !== null && <img className="sf-hero-picture" src={picture.url} alt={picture.alt} />}
      <div className="sf-hero-words">
        <h1 id="sf-hero-title" className="sf-hero-title" dir="auto">
          {title}
        </h1>
        {sub !== null && (
          <p className="sf-hero-sub" dir="auto">
            {sub}
          </p>
        )}
        <RouteLink to={cta.to} className="sf-pill sf-pill--accent sf-hero-cta">
          {cta.label}
          <ArrowRight size={18} aria-hidden="true" className="sh-flip" />
        </RouteLink>
      </div>
    </section>
  );
}

function Categories({ items, t }: SlotProps["home.categories"]) {
  return (
    <section className="sf-part" aria-labelledby="sf-categories-title">
      <h2 id="sf-categories-title" className="sf-title sf-title--centre">
        {t.title}
      </h2>
      <ul className="sf-circles">
        {items.map((item) => (
          <li key={item.to}>
            <RouteLink to={item.to} className="sf-circle">
              {item.picture !== null ? <img className="sf-circle-picture" src={item.picture.url} alt={item.picture.alt} /> : <span className="sf-circle-picture sf-circle-picture--none" />}
              <span className="sf-circle-name" dir="auto">
                {item.name}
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
    <section className="sf-part" aria-labelledby="sf-featured-title">
      <div className="sf-part-head">
        <h2 id="sf-featured-title" className="sf-title">
          {t.title}
        </h2>
        <RouteLink to={seeAll.to} className="sf-more">
          {seeAll.label}
          <ArrowRight size={16} aria-hidden="true" className="sh-flip" />
        </RouteLink>
      </div>
      <ul className="sf-cards" aria-labelledby="sf-featured-title">
        {items.map((item) => (
          <li key={item.to}>
            <Slot id="product.card" props={{ item }} />
          </li>
        ))}
      </ul>
    </section>
  );
}

/** A worked-out figure in the shop's mono face, with its words after it. */
function Figure({ figure }: { figure: HomeFigure }) {
  return (
    <span className="sf-benefit-figure">
      <Mono className="sf-benefit-value">{figure.value}</Mono>
      {figure.unit !== null && <span className="sf-benefit-unit">{figure.unit}</span>}
    </span>
  );
}

function Benefits({ items, t }: SlotProps["home.benefits"]) {
  return (
    <section className="sf-benefits" aria-label={t.title}>
      {items.map((b) => (
        <div key={b.label} className="sf-benefit">
          {b.figure !== null && <Figure figure={b.figure} />}
          <h3 className="sf-benefit-label">{b.label}</h3>
          <p className="sf-benefit-text">{b.text}</p>
        </div>
      ))}
    </section>
  );
}

function Story({ title, text, more, picture }: SlotProps["home.story"]) {
  return (
    <section className={picture === null ? "sf-story sf-story--plain" : "sf-story"} aria-labelledby="sf-story-title">
      {picture !== null && <img className="sf-story-picture" src={picture.url} alt={picture.alt} />}
      <div className="sf-story-body">
        <h2 id="sf-story-title" className="sf-title" dir="auto">
          {title}
        </h2>
        {text.map((block, i) =>
          "p" in block ? (
            <p key={i} className="sf-story-text" dir="auto">
              {block.p.map((run) => run.text).join("")}
            </p>
          ) : null,
        )}
        <RouteLink to={more.to} className="sf-pill sf-pill--line">
          {more.label}
        </RouteLink>
      </div>
    </section>
  );
}

function Card({ item, t: words }: SlotProps["product.card"]) {
  const { t } = useI18n();
  const code = placeOfRoute(item.to)?.code ?? null;
  // The painted stand-in, while a piece has no photo, is in its material's colour.
  const tint = useShop((s) => {
    const product = s.catalogue?.products.find((p) => p.code === code);
    return product === undefined ? null : (s.catalogue?.materials.find((m) => String(m.id) === String(product.materialId))?.tint ?? null);
  });
  return (
    <button type="button" className="sf-card" onClick={() => follow(item.to)}>
      <Tile tint={tint} photo={item.picture?.url ?? null} className="sf-card-picture">
        {item.picture === null && (
          <span className="sh-tile-icon">
            <PieceIcon name={item.icon} size={48} />
          </span>
        )}
      </Tile>
      <span className="sf-card-body">
        <span className="sf-card-name">{item.name}</span>
        <Mono className="sf-card-price">{item.price}</Mono>
        <span className="sf-card-made">{item.made}</span>
        <span className="sf-card-chips">
          {item.yours && <span className="sf-chip sf-chip--accent">{words.yours}</span>}
          <span className="sf-chip">{rich(t, "shop.home.tile.lead", { days: <Mono>{item.leadDays}</Mono> })}</span>
        </span>
      </span>
    </button>
  );
}

/**
 * One column of the footer's links, the current page marked. Only the help
 * pages are a landmark of their own: in Arabic "Shop" and the header's nav
 * are the same word, and two landmarks may not share a name.
 */
function FooterLinks({ title, links, landmark = false }: { title: string; links: readonly Link[]; landmark?: boolean }) {
  const view = useShop((s) => s.view);
  const code = useShop((s) => s.productCode);
  const id = useId();
  if (links.length === 0) return null;
  const Column = landmark ? "nav" : "div";
  return (
    <Column className="sf-footer-col" aria-labelledby={landmark ? id : undefined}>
      <h2 id={id} className="sf-footer-title">
        {title}
      </h2>
      {links.map((link) => {
        const place = placeOfRoute(link.to);
        const here = place !== null && view === place.view && (place.view !== "page" || code === place.code);
        return (
          <button key={link.to} type="button" className="sf-footer-link" aria-current={here ? "page" : undefined} onClick={() => follow(link.to)}>
            {link.label}
          </button>
        );
      })}
    </Column>
  );
}

/** Three soft columns: the studio's own lines, the shop's places with the owner's pages, and the help pages. The legal links are the band's. */
function Footer({ brand, line, help, pages, contact, links, t: words }: SlotProps["footer"]) {
  const { t } = useI18n();
  const shop: Link[] = [{ label: t("shop.nav.order"), to: "order" }, { label: t("shop.nav.about"), to: "about" }, ...pages];
  return (
    <footer className="sf-footer">
      <div className="sf-footer-row">
        <div className="sf-footer-col">
          <h2 className="sf-footer-title sf-footer-title--studio" dir="auto">
            {brand.name}
          </h2>
          {line !== null && (
            <p className="sf-footer-line" dir="auto">
              {line}
            </p>
          )}
          <FooterOwn contact={contact} links={links} prefix="sf" />
        </div>
        <FooterLinks title={t("shop.nav.shop")} links={shop} />
        <FooterLinks title={words.help} links={help} landmark />
      </div>
    </footer>
  );
}

/** A legal text on one rounded sheet: its title and date, its parts listed as pills from five on, then the text. */
function PageText({ title, changed, sections, toc, t }: SlotProps["page.text"]) {
  const { t: words } = useI18n();
  const place = useContext(TextPagePlace);
  const headed = sections.filter((s) => s.heading !== null);
  return (
    <article className="sh-screen lg-page sf-doc" aria-labelledby={place.titleId} data-legal-page={place.which ?? undefined}>
      <div className="lg-body sa-page sf-doc-sheet">
        <div className="lg-head">
          <h1 id={place.titleId} className="sh-h1 sf-doc-title">
            {title}
          </h1>
          <div className="lg-meta">
            {changed !== null && <span className="lg-changed sf-doc-changed">{rich(words, "legal.changed", { date: <Mono className="lg-date">{changed}</Mono> })}</span>}
            <Host id="print" />
          </div>
        </div>
        {toc && (
          <nav className="sf-doc-toc" data-noprint="" aria-label={t.toc}>
            <span className="sf-doc-toc-title">{t.toc}</span>
            <ul className="sf-doc-toc-list">
              {headed.map((s) => (
                <li key={s.id}>
                  <a
                    className="sf-doc-toc-link"
                    href={`#${s.id}`}
                    onClick={(e) => {
                      e.preventDefault();
                      goToPart(s.id);
                    }}
                  >
                    <Mono className="sf-doc-toc-n">{s.n}</Mono>
                    {s.heading}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        )}
        <div className="lg-text sf-doc-text">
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

export const SOFT: { [K in SlotId]?: ComponentType<SlotProps[K]> } = {
  header: Header,
  footer: Footer,
  "product.card": Card,
  announcement: Announcement,
  "home.hero": Hero,
  "home.categories": Categories,
  "home.featured": Featured,
  "home.benefits": Benefits,
  "home.story": Story,
  "page.text": PageText,
};
