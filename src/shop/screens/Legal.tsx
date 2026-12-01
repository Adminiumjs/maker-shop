/**
 * The shop's legal pages (plan 83, B0, after the Online Shop's OS-L; P4 B and
 * C): the legal notice, the terms of sale, privacy, the withdrawal
 * information with the EU's model withdrawal form after it, and "Cancel a
 * contract" in its two steps and its one done page.
 *
 * Rules screens: the shop draws them itself, never a skin (CD5, O6). The
 * texts are the studio's own, as its newest published version holds them
 * (the settings' drafts where no version can be read); an empty one says it
 * has not been written yet (CD4). The model form is the statutory one
 * (`../../legal/texts.ts`).
 *
 * "Cancel a contract" looks nothing up (D9). Step 1 asks for the name, the
 * order number as typed, the whole order or some items (as typed, never a
 * list of the order's pieces) and an e-mail; step 2 repeats it with
 * "Confirm the cancellation"; Adminium stamps when it was received. Every
 * case gets the same done page, whatever was typed. The human check is
 * invisible (the engine's proof of work, solved before the write is sent);
 * its caps per address and per IP answer "Too many tries", one line on
 * step 2 (CD11).
 *
 * Product research, not legal advice (`workplan/83-research/D-outside.md`).
 */
import { ArrowLeft, Check, CircleAlert, Printer } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";

import "../legal.css";

import { useI18n, type MessageKey, type TFunction } from "../../i18n/index.tsx";
import { parse, sectionsOf, TOC_FROM, written } from "../../legal/markdown.ts";
import { LegalBlocks } from "../../legal/render.tsx";
import { MODEL_FORM } from "../../legal/texts.ts";
import type { Tag } from "../../manifest/labels.ts";
import { freshClientKey } from "../door.ts";
import { isShopError, type Row, type Studio } from "../port.ts";
import { goView, useShop, type ShopView } from "../store.ts";
import { Mono } from "../parts.tsx";
import { rich } from "../words.tsx";

/** Print the page, or only its model form (`legal.css` keeps the rest off the paper). */
export function printPart(part: "page" | "form"): void {
  if (typeof window === "undefined" || typeof window.print !== "function") return;
  document.body.dataset["print"] = part;
  try {
    window.print();
  } catch {
    // a browser that prints nothing (a test's) says nothing
  } finally {
    delete document.body.dataset["print"];
  }
}

function PrintButton({ part = "page", label }: { part?: "page" | "form"; label: string }) {
  return (
    <button type="button" className="sh-button lg-print" data-noprint="" onClick={() => printPart(part)}>
      <Printer size={15} aria-hidden="true" />
      {label}
    </button>
  );
}

type LegalKey = "legalNotice" | "terms" | "privacy" | "withdrawalInfo";

/** "2 October 2026": the day a text last changed, on the studio's clock. */
function useChangedOn(at: string | null | undefined): string {
  const { locale } = useI18n();
  const timezone = useShop((s) => s.config.timezone);
  if (typeof at !== "string" || at === "") return "";
  const moment = new Date(at);
  if (Number.isNaN(moment.getTime())) return "";
  try {
    return new Intl.DateTimeFormat(locale, { timeZone: timezone, day: "numeric", month: "long", year: "numeric" }).format(moment);
  } catch {
    return at.slice(0, 10);
  }
}

/** Moves to a part of the page and gives its heading the focus, without touching the address. */
function goToPart(id: string): void {
  const heading = typeof document === "undefined" ? null : document.getElementById(id);
  if (heading === null) return;
  heading.scrollIntoView?.({ block: "start" });
  heading.focus({ preventScroll: true });
}

/**
 * One of the studio's legal texts as published (P4 B): its title, when it last changed and Print; then its parts,
 * cut at its headings and numbered, with "On this page" listing them from five parts on. The text is the studio's
 * small Markdown (`../../legal/markdown.ts`), drawn as text. "Not written yet" while it is empty (CD4).
 */
function TextPage({ id, title, which, print = true, children }: { id: string; title: MessageKey; which: LegalKey; print?: boolean; children?: ReactNode }) {
  const { t } = useI18n();
  const studio = useStudio();
  const source = studio?.[which] ?? null;
  const changed = useChangedOn(studio?.legalChanged?.[which] ?? null);
  const sections = written(source) ? sectionsOf(parse(source), `${id}-part`) : [];
  const headed = sections.filter((s) => s.heading !== null);
  const toc = headed.length >= TOC_FROM;
  return (
    <article className={`sh-screen lg-page lg-doc${toc ? " lg-doc--toc" : ""}`} aria-labelledby={id} data-legal-page={which}>
      {toc && (
        <nav className="lg-toc" data-noprint="" aria-label={t("legal.toc")}>
          <span className="sh-kicker lg-toc-kicker">{t("legal.toc")}</span>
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
              <Mono className="lg-toc-n">{String(s.n)}</Mono>
              {s.heading}
            </a>
          ))}
        </nav>
      )}
      <div className="lg-body sa-page">
        <div className="lg-head">
          <h1 id={id} className="sh-h1 sh-h1--page sa-h1">
            {t(title)}
          </h1>
          {(changed !== "" || print) && (
            <div className="lg-meta">
              {changed !== "" && <span className="lg-changed">{rich(t, "legal.changed", { date: <Mono className="lg-date">{changed}</Mono> })}</span>}
              {print && <PrintButton label={t("legal.print")} />}
            </div>
          )}
        </div>
        <div className="lg-text">
          {sections.length === 0 ? (
            <p className="lg-empty">{t("legal.notWritten")}</p>
          ) : (
            sections.map((s) => (
              <section key={s.id} className="lg-part" aria-labelledby={s.heading === null ? undefined : s.id}>
                {s.heading !== null && (
                  <h2 id={s.id} tabIndex={-1} className="lg-part-h">
                    <Mono className="lg-part-n">{String(s.n)}</Mono>
                    {s.heading}
                  </h2>
                )}
                <LegalBlocks blocks={s.blocks} />
              </section>
            ))
          )}
        </div>
        {children}
        <div data-noprint="">
          <button type="button" className="sh-link-button" onClick={() => goView("shop")}>
            {t("shop.back.shop")}
          </button>
        </div>
      </div>
    </article>
  );
}

const useStudio = (): Studio | null => useShop((s) => s.catalogue?.studio ?? null);

export function LegalNoticeScreen() {
  return <TextPage id="lg-notice-title" title="legal.page.legalNotice" which="legalNotice" />;
}

export function TermsScreen() {
  return <TextPage id="lg-terms-title" title="legal.band.terms" which="terms" />;
}

export function PrivacyScreen() {
  return <TextPage id="lg-privacy-title" title="legal.band.privacy" which="privacy" />;
}

export function WithdrawalInfoScreen() {
  return (
    <TextPage id="lg-withdrawal-title" title="legal.page.withdrawal" which="withdrawalInfo">
      <ModelFormBlock />
    </TextPage>
  );
}

/** The EU's model withdrawal form, after the studio's own text: its name, address and e-mail fill the first line. */
export function ModelFormBlock() {
  const { t, locale } = useI18n();
  const form = MODEL_FORM[locale as Tag] ?? MODEL_FORM["en-US"];
  const studio = useStudio();
  const trader = [studio?.name ?? null, studio?.address ?? null, studio?.email ?? null].filter((p) => p !== null && p.trim() !== "").join(", ");
  return (
    <section className="sh-card lg-form" data-model-form="" aria-labelledby="lg-form-h">
      <div className="lg-form-head">
        <h2 id="lg-form-h" className="sa-h2">
          {form.title}
        </h2>
        <PrintButton part="form" label={t("legal.printForm")} />
      </div>
      {form.translation !== null && <p className="lg-tag">{form.translation}</p>}
      <p className="sh-small">{form.intro}</p>
      <p className="lg-to">{form.to.replace("{to}", trader)}</p>
      {form.lines.map((line, i) => (
        <div key={i} className="lg-line">
          <span>{line}</span>
          <span className="lg-rule" aria-hidden="true" />
        </div>
      ))}
      <p className="sh-small">{form.note}</p>
    </section>
  );
}

// ── "Cancel a contract" ───────────────────────────────────────────────────

type Scope = "all" | "some";
interface Typed {
  name: string;
  order: string;
  scope: Scope;
  which: string;
  email: string;
}
type FieldName = "name" | "order" | "which" | "email";
type Errors = Partial<Record<FieldName, string>>;

/** The `withdrawals` columns' lengths. */
const MAX = { name: 80, order: 40, which: 200, email: 254 } as const;
const FIELD_ID: Record<FieldName, string> = { name: "wd-name", order: "wd-order", which: "wd-which", email: "wd-email" };
/** The column Adminium names in a refusal, as the form's field. */
const FIELD_OF: Record<string, FieldName | undefined> = { name: "name", order_ref: "order", which: "which", email: "email" };
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/**
 * What Adminium's plain-text rule refuses in what is typed (`plainText` on the columns): no `/ # @ < > = %`, no web
 * address, and no more digits than the column takes (so a receipt to any address never carries a phone number).
 * Said on the field before step 2, rather than as a refusal after it.
 */
const NOT_PLAIN = /[/#@<>=%]|:\/\/|www\./i;
const DIGITS = { name: 0, order: 8, which: 6 } as const;
const digitsIn = (s: string) => (s.match(/\p{Nd}/gu) ?? []).length;
/** One line, as the column keeps it: a new line typed in the box is a space. */
const oneLine = (s: string) => s.replace(/\s+/g, " ").trim();

function plainError(value: string, field: "name" | "order" | "which", t: TFunction): string | undefined {
  if (NOT_PLAIN.test(value)) return t("legal.wd.err.plain");
  if (digitsIn(value) > DIGITS[field]) return t("legal.wd.err.digits");
  return undefined;
}

function errorsOf(v: Typed, t: TFunction): Errors {
  const e: Errors = {};
  if (v.name.trim() === "") e.name = t("legal.wd.err.name");
  else if (plainError(v.name, "name", t) !== undefined) e.name = plainError(v.name, "name", t);
  if (v.order.trim() === "") e.order = t("legal.wd.err.order");
  else if (plainError(v.order, "order", t) !== undefined) e.order = plainError(v.order, "order", t);
  if (v.scope === "some" && v.which.trim() === "") e.which = t("legal.wd.err.which");
  else if (v.scope === "some" && plainError(v.which, "which", t) !== undefined) e.which = plainError(v.which, "which", t);
  if (!EMAIL.test(v.email.trim())) e.email = t("legal.wd.err.email");
  return e;
}

/** "Tuesday 18 August 2026, 07:05": when Adminium received it, on the studio's clock, with its year (a receipt is kept). */
function useReceivedAt(at: unknown): string {
  const { locale } = useI18n();
  const timezone = useShop((s) => s.config.timezone);
  if (typeof at !== "string" || at === "") return "";
  const moment = new Date(at);
  if (Number.isNaN(moment.getTime())) return "";
  try {
    return new Intl.DateTimeFormat(locale, { timeZone: timezone, weekday: "long", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(moment);
  } catch {
    return moment.toISOString();
  }
}

/** What was declared, as typed: the rows step 2 and the done page repeat. */
function Declared({ v, extra = [] }: { v: Typed; extra?: { key: string; label: string; value: string; mono?: boolean }[] }) {
  const { t } = useI18n();
  const rows = [
    ...extra,
    { key: "name", label: t("legal.wd.k.name"), value: v.name.trim() },
    { key: "order", label: t("legal.wd.k.order"), value: v.order.trim(), mono: true },
    { key: "scope", label: t("legal.wd.k.cancelling"), value: v.scope === "some" ? t("legal.wd.someOf", { which: v.which.trim() }) : t("legal.wd.all") },
    { key: "email", label: t("legal.wd.k.receipt"), value: v.email.trim() },
  ];
  return (
    <dl className="lg-facts">
      {rows.map((r) => (
        <div key={r.key} className="lg-fact">
          <dt>{r.label}</dt>
          <dd dir="auto" className={r.mono === true ? "sh-mono" : undefined}>
            {r.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function Problem({ id, children }: { id: string; children: ReactNode }) {
  return (
    <span id={id} className="sh-field-error">
      <CircleAlert size={14} aria-hidden="true" />
      {children}
    </span>
  );
}

/** The language the shopper reads the shop in: the receipt comes in it. */
const language = (): string => document.documentElement.getAttribute("lang") ?? "en-US";

export function WithdrawScreen() {
  const { t } = useI18n();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [v, setV] = useState<Typed>({ name: "", order: "", scope: "all", which: "", email: "" });
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);
  const [refusal, setRefusal] = useState<"tooMany" | "failed" | null>(null);
  const [receipt, setReceipt] = useState<Row | null>(null);
  const key = useRef<string | null>(null);
  const focusNext = useRef<string | null>(null);
  const received = useReceivedAt(receipt?.["received_at"]);

  // Each step starts at its heading, and a wrong field takes the focus.
  useEffect(() => {
    if (focusNext.current === null) return;
    document.getElementById(focusNext.current)?.focus();
    focusNext.current = null;
  });

  /** A change is a new attempt: the next send gets a new retry key. */
  const edit = (field: FieldName | "scope", next: Partial<Typed>) => {
    setV({ ...v, ...next });
    key.current = null;
    if (field !== "scope" && errors[field] !== undefined) setErrors({ ...errors, [field]: undefined });
  };

  const next = () => {
    const found = errorsOf(v, t);
    setErrors(found);
    const first = (["name", "order", "which", "email"] as const).find((k) => found[k] !== undefined);
    if (first !== undefined) {
      focusNext.current = FIELD_ID[first];
      return;
    }
    setRefusal(null);
    setStep(2);
    focusNext.current = "wd-h";
  };

  const confirm = async () => {
    const port = useShop.getState().port;
    if (port === null || busy) return;
    key.current ??= freshClientKey();
    setBusy(true);
    setRefusal(null);
    try {
      const made = await port.after().withdraw({
        name: v.name.trim(),
        order_ref: v.order.trim(),
        scope: v.scope,
        ...(v.scope === "some" ? { which: oneLine(v.which) } : {}),
        email: v.email.trim(),
        language: language(),
        client_key: key.current,
      });
      key.current = null;
      setReceipt(made);
      setStep(3);
      focusNext.current = "wd-h";
    } catch (error) {
      // The rate limit (429), or the caps per address and per IP (`PUBLIC_LIMIT_REACHED`): both are "too many tries".
      const tooMany = isShopError(error) && (error.refused.status === 429 || error.refused.code === "PUBLIC_LIMIT_REACHED");
      // A field Adminium refused (its plain-text rule, a malformed address): back to step 1, said on that field.
      const field = isShopError(error) && !tooMany ? FIELD_OF[error.refused.column ?? ""] : undefined;
      if (field !== undefined) {
        setErrors({ [field]: t(field === "email" ? "legal.wd.err.email" : "legal.wd.err.plain") });
        setStep(1);
        focusNext.current = FIELD_ID[field];
        return;
      }
      setRefusal(tooMany ? "tooMany" : "failed");
    } finally {
      setBusy(false);
    }
  };

  if (step === 3 && receipt !== null) {
    return (
      <section className="sh-screen sa-page sa-page--narrow lg-wd" aria-labelledby="wd-h">
        <div className="sh-card lg-card lg-done" role="status">
          <span className="sa-sent-icon" aria-hidden="true">
            <Check size={24} />
          </span>
          <h1 id="wd-h" className="sh-h1 sh-h1--page" tabIndex={-1}>
            {t("legal.wd.done")}
          </h1>
          <p className="lg-lead">{rich(t, "legal.wd.doneBody", { when: <Mono>{received}</Mono>, email: <strong dir="auto">{v.email.trim()}</strong> })}</p>
          <Declared
            v={v}
            extra={[
              { key: "reference", label: t("legal.wd.k.reference"), value: typeof receipt["number"] === "string" ? receipt["number"] : "", mono: true },
              { key: "received", label: t("legal.wd.k.received"), value: received, mono: true },
            ]}
          />
          <div className="lg-actions" data-noprint="">
            <PrintButton label={t("legal.wd.print")} />
            <button type="button" className="sh-link-button" onClick={() => goView("shop")}>
              {t("shop.back.shop")}
            </button>
          </div>
        </div>
      </section>
    );
  }

  if (step === 2) {
    return (
      <section className="sh-screen sa-page sa-page--narrow lg-wd" aria-labelledby="wd-h">
        <p className="lg-step sh-mono">{t("legal.wd.step2")}</p>
        <h1 id="wd-h" className="sh-h1 sh-h1--page" tabIndex={-1}>
          {t("legal.wd.check")}
        </h1>
        <p className="lg-lead">{t("legal.wd.checkLead")}</p>
        <div className="sh-card lg-card">
          <Declared v={v} />
          {refusal !== null && (
            <div role="alert">
              <Problem id="wd-err">{t(refusal === "tooMany" ? "legal.wd.tooMany" : "after.err.unreachable")}</Problem>
            </div>
          )}
          <div className="lg-actions">
            <button type="button" className="sh-button sh-button--accent lg-go" aria-busy={busy} onClick={() => void confirm()}>
              {busy && <span className="sh-spinner" aria-hidden="true" />}
              {t("legal.wd.confirm")}
            </button>
            <button
              type="button"
              className="sh-button"
              onClick={() => {
                setRefusal(null);
                setStep(1);
                focusNext.current = "wd-h";
              }}
            >
              <ArrowLeft size={15} aria-hidden="true" className="lg-flip" />
              {t("legal.wd.back")}
            </button>
          </div>
        </div>
      </section>
    );
  }

  const input = (name: FieldName) => ({
    id: FIELD_ID[name],
    className: errors[name] === undefined ? "sh-input" : "sh-input sh-input--bad",
    "aria-invalid": errors[name] !== undefined,
    "aria-describedby": errors[name] === undefined ? undefined : `${FIELD_ID[name]}-err`,
  });
  const problem = (name: FieldName) => (errors[name] === undefined ? null : <Problem id={`${FIELD_ID[name]}-err`}>{errors[name]}</Problem>);

  return (
    <section className="sh-screen sa-page sa-page--narrow lg-wd" aria-labelledby="wd-h">
      <p className="lg-step sh-mono">{t("legal.wd.step1")}</p>
      <h1 id="wd-h" className="sh-h1 sh-h1--page" tabIndex={-1}>
        {t("legal.wd.title")}
      </h1>
      <p className="lg-lead">{t("legal.wd.lead")}</p>
      <form
        noValidate
        className="sh-card lg-card"
        aria-labelledby="wd-h"
        onSubmit={(e) => {
          e.preventDefault();
          next();
        }}
      >
        <div className="sh-form-field">
          <label className="sh-form-label" htmlFor={FIELD_ID.name}>
            {t("legal.wd.name")}
          </label>
          <input {...input("name")} autoComplete="name" maxLength={MAX.name} value={v.name} onChange={(e) => edit("name", { name: e.target.value })} />
          {problem("name")}
        </div>
        <div className="sh-form-field lg-short">
          <label className="sh-form-label" htmlFor={FIELD_ID.order}>
            {t("legal.wd.order")}
          </label>
          <input {...input("order")} autoComplete="off" spellCheck={false} maxLength={MAX.order} value={v.order} onChange={(e) => edit("order", { order: e.target.value })} />
          {problem("order")}
        </div>
        <fieldset className="lg-scope">
          <legend className="sh-form-label">{t("legal.wd.what")}</legend>
          {(["all", "some"] as const).map((scope) => (
            <label key={scope} className="lg-choice" data-on={v.scope === scope ? "" : undefined}>
              <input type="radio" name="wd-scope" value={scope} checked={v.scope === scope} onChange={() => edit("scope", { scope })} />
              <span>{t(scope === "all" ? "legal.wd.all" : "legal.wd.some")}</span>
            </label>
          ))}
          {v.scope === "some" && (
            <div className="sh-form-field">
              <label htmlFor={FIELD_ID.which} className="sh-form-label">
                {t("legal.wd.which")}
              </label>
              <textarea
                {...input("which")}
                className={`${input("which").className} sa-textarea`}
                dir="auto"
                rows={2}
                maxLength={MAX.which}
                value={v.which}
                aria-describedby={["wd-which-hint", errors.which === undefined ? null : "wd-which-err"].filter(Boolean).join(" ")}
                onChange={(e) => edit("which", { which: e.target.value })}
              />
              <span id="wd-which-hint" className="sh-hint">
                {t("legal.wd.whichHint")}
              </span>
              {problem("which")}
            </div>
          )}
        </fieldset>
        <div className="sh-form-field">
          <label className="sh-form-label" htmlFor={FIELD_ID.email}>
            {t("legal.wd.email")}
          </label>
          <input {...input("email")} type="email" inputMode="email" autoComplete="email" maxLength={MAX.email} value={v.email} onChange={(e) => edit("email", { email: e.target.value })} />
          {problem("email")}
        </div>
        <button type="submit" className="sh-button sh-button--accent lg-go">
          {t("legal.wd.next")}
        </button>
      </form>
    </section>
  );
}

/** The screens the legal band and "Cancel a contract" open, by view. */
export const LEGAL_SCREENS: Partial<Record<ShopView, () => ReactNode>> = {
  legalNotice: LegalNoticeScreen,
  terms: TermsScreen,
  privacy: PrivacyScreen,
  withdrawalInfo: WithdrawalInfoScreen,
  withdraw: WithdrawScreen,
};
