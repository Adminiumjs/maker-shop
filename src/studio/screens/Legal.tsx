/**
 * The studio's side of the shop's legal duties (plan 83, B0, after the Online
 * Shop's OS-L; P5 C, CD23, CD24, D10), on Today, for whoever may write
 * the settings (the warnings) or check a cancellation (the card):
 *
 *   - A warning while a page the shop needs is empty: the legal notice
 *     always (CD24), and while neither the EU switch nor the studio's
 *     country says whether it sells in the EU; the terms and the withdrawal information while the EU
 *     parts are on. The texts are written on the Settings page in Adminium.
 *     Orders are never paused.
 *   - "Cancellations to check": every "Cancel a contract" not yet checked, as
 *     the shopper typed it (the whole order, or some items in their words),
 *     when it was received, and "Receipt not delivered" when the outbox says
 *     so. The owner links each to an order (hints: the same number, the same
 *     e-mail, a similar name) and marks it checked. Nothing the shopper typed
 *     is ever written, and no order row is touched.
 *
 * Product research, not legal advice (`workplan/83-research/D-outside.md`).
 */
import { useMemo, useState } from "react";
import { Check, FileX, Link2, TriangleAlert } from "lucide-react";

import "./legal.css";

import { useData, useEnv, useRun } from "../env.tsx";
import { useFmt } from "../format.ts";
import { go } from "../store.ts";
import type { StudioData } from "../door.ts";
import { text, type Row } from "../wire.ts";
import { unpublished, versionsOf, type LegalText } from "../../legal/versions.ts";
import { useT, type MessageKey } from "../../i18n/index.tsx";

/** Whether the shop's EU parts are on, as Adminium works it out (`eu_on`). */
export const euOn = (settings: Row | null): boolean => {
  const v = settings?.["eu_on"];
  return v === 1 || v === "1" || v === true;
};

export type Gap = "country" | "legalNotice" | "terms" | "withdrawal" | "unpublished";

/**
 * What the shop needs that is still empty: whether it sells in the EU (neither the switch nor the studio's country
 * says, so the EU parts stay off), the legal notice always, and the terms and withdrawal text while EU is on. A text
 * is what customers see: the newest published version's, where versions are read (the settings' draft otherwise).
 * Last, drafts that differ from what is published: written, but not shown to anyone yet (only while the studio keeps
 * its texts itself: where Adminium keeps them, its Studio › Legal texts says what an install still needs).
 */
export function legalGaps(settings: Row | null, versionRows?: readonly Row[], adminiumRows?: readonly Row[] | null): Gap[] {
  if (settings === null) return [];
  // Where Adminium keeps the texts, what customers see is its newest version (the studio's own while it has none);
  // the settings' texts are no drafts any more, so nothing is "not published yet" here: Studio › Legal texts says so.
  const kept = adminiumRows !== undefined && adminiumRows !== null;
  const rows = kept && adminiumRows.length > 0 ? adminiumRows : versionRows;
  const versions = rows === undefined ? null : versionsOf(rows);
  const shown = (key: LegalText): string => (versions === null ? (text(settings[key]) ?? "") : (versions[0]?.texts[key] ?? ""));
  const empty = (key: LegalText) => shown(key).trim() === "";
  const eu = euOn(settings);
  const unsaid = (settings["sells_eu"] === null || settings["sells_eu"] === undefined) && (text(settings["home_country"]) ?? "").trim() === "";
  const drafts = !kept && versions !== null && unpublished(settings, versions).length > 0;
  return [
    ...(unsaid ? ["country" as const] : []),
    ...(empty("legal_notice") ? ["legalNotice" as const] : []),
    ...(eu && empty("terms") ? ["terms" as const] : []),
    ...(eu && empty("withdrawal_info") ? ["withdrawal" as const] : []),
    ...(drafts ? ["unpublished" as const] : []),
  ];
}

const GAP_WORDS: Record<Gap, MessageKey> = {
  country: "studio.legal.missing.country",
  legalNotice: "studio.legal.missing.legalNotice",
  terms: "studio.legal.missing.terms",
  withdrawal: "studio.legal.missing.withdrawal",
  unpublished: "studio.lt.unpublishedWarn",
};

/** Whether the person may write the settings (the warnings) or check a cancellation (the card): by permission, never a role's name. */
function useMay(table: "settings" | "withdrawals"): boolean {
  const { door } = useEnv();
  return door.who().can(table, "update");
}

/** One warning for each empty page the shop needs, with where to write it. Never a pause. */
export function LegalWarnings() {
  const t = useT();
  const data = useData();
  const may = useMay("settings");
  if (!may) return null;
  return (
    <>
      {legalGaps(data.settings, data.legalVersions, data.adminiumLegal).map((gap) => (
        <div key={gap} className="lg-st-warn" role="note" data-legal-gap={gap}>
          <TriangleAlert size={16} aria-hidden="true" />
          <span>
            {t(GAP_WORDS[gap])}{" "}
            {gap === "country" ? (
              <span className="lg-st-where">{t("studio.legal.fill")}</span>
            ) : (
              <button type="button" className="lg-st-go" onClick={() => go("legal")}>
                {t("studio.lt.open")}
              </button>
            )}
          </span>
        </div>
      ))}
    </>
  );
}

// ── cancellations to check ─────────────────────────────────────────────────

/** Not checked yet, oldest first: the one waiting longest is on top. */
export function toCheck(data: StudioData): Row[] {
  return (data.withdrawals ?? []).filter((w) => w["checked"] !== true).sort((a, b) => String(a["received_at"] ?? "").localeCompare(String(b["received_at"] ?? "")) || Number(a["id"]) - Number(b["id"]));
}

/** Whether the outbox says the receipt did not go: its message failed, or was skipped (a stopped address, mail off). */
export function receiptFailed(data: StudioData, withdrawal: Row): boolean {
  return (data.receipts ?? []).some((m) => String(m["withdrawal_id"]) === String(withdrawal["id"]) && ["failed", "skipped"].includes(text(m["status"]) ?? ""));
}

const fold = (s: string): string =>
  s
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase();
const digits = (s: string): string => s.replace(/\D/g, "");
const words = (s: string): string[] => fold(s).split(/[^\p{L}\p{N}]+/u).filter((w) => w.length >= 2);

export type Hint = "sameNumber" | "sameEmail" | "similarName";

/** Why an order may be the one a cancellation is about: never a decision, only a hint the owner reads. */
export function hintsFor(withdrawal: Row, order: Row): Hint[] {
  const out: Hint[] = [];
  const typed = text(withdrawal["order_ref"]) ?? "";
  const number = text(order["number"]) ?? "";
  const stripped = (s: string) => fold(s).replace(/[^\p{L}\p{N}]/gu, "");
  if (typed !== "" && number !== "" && (stripped(typed) === stripped(number) || (digits(typed) !== "" && digits(typed) === digits(number)))) out.push("sameNumber");
  const email = (text(withdrawal["email"]) ?? "").trim().toLowerCase();
  if (email !== "" && email === (text(order["email"]) ?? "").trim().toLowerCase()) out.push("sameEmail");
  const mine = new Set(words(text(withdrawal["name"]) ?? ""));
  if (words(text(order["name"]) ?? "").some((w) => mine.has(w))) out.push("similarName");
  return out;
}

const WEIGHT: Record<Hint, number> = { sameNumber: 4, sameEmail: 2, similarName: 1 };

/** The orders a cancellation may be about, likeliest first, then the rest a search finds. */
export function candidates(data: StudioData, withdrawal: Row, query: string): { order: Row; hints: Hint[] }[] {
  const q = fold(query.trim());
  const scored = data.orders.map((order) => ({ order, hints: hintsFor(withdrawal, order) }));
  const found = scored.filter(({ order, hints }) => {
    if (q === "") return hints.length > 0;
    return [order["number"], order["name"], order["email"]].some((v) => fold(text(v) ?? "").includes(q));
  });
  const score = (hints: Hint[]) => hints.reduce((n, h) => n + WEIGHT[h], 0);
  return found.sort((a, b) => score(b.hints) - score(a.hints) || Number(b.order["id"]) - Number(a.order["id"])).slice(0, 12);
}

const HINT_WORDS: Record<Hint, MessageKey> = { sameNumber: "studio.legal.sameNumber", sameEmail: "studio.legal.sameEmail", similarName: "studio.legal.similarName" };

function LinkDialog({ withdrawal, onClose }: { withdrawal: Row; onClose: () => void }) {
  const t = useT();
  const fmt = useFmt();
  const data = useData();
  const { busy, run } = useRun();
  const [query, setQuery] = useState("");
  const list = useMemo(() => candidates(data, withdrawal, query), [data, withdrawal, query]);
  const link = (order: Row) =>
    void run(async (door) => {
      await door.saveWithdrawal(withdrawal, { order_id: order["id"] as never });
      onClose();
      return t("studio.legal.toastLinked", { number: text(order["number"]) ?? "" });
    });
  return (
    <div className="st-scrim" onClick={onClose} onKeyDown={(e) => e.key === "Escape" && onClose()}>
      <div role="dialog" aria-modal="true" aria-labelledby="lg-link-h" aria-describedby="lg-link-sub" className="st-dialog st-pop lg-st-dialog" onClick={(e) => e.stopPropagation()}>
        <h2 id="lg-link-h" className="st-dialog-title">
          {t("studio.legal.pick")}
        </h2>
        <p id="lg-link-sub" className="st-dialog-body">
          {t("studio.legal.pickSub", { typed: text(withdrawal["order_ref"]) ?? "" })}
        </p>
        <div className="st-field">
          <label htmlFor="lg-link-q">{t("studio.legal.search")}</label>
          {/* The dialog opens on its search: the first thing typed narrows the list. */}
          <input id="lg-link-q" className="st-input" type="search" autoFocus value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        {list.length === 0 ? (
          <div className="st-empty">{t("studio.legal.noMatch")}</div>
        ) : (
          <ul className="lg-st-picks" role="list">
            {list.map(({ order, hints }) => (
              <li key={String(order["id"])} className="lg-st-pick">
                <span className="lg-st-num">{text(order["number"])}</span>
                <span className="lg-st-strong">{text(order["name"])}</span>
                <span className="lg-st-muted">{fmt.moment(order["placed_at"])}</span>
                <span className="lg-st-hints">
                  {hints.map((h) => (
                    <span key={h} className="lg-st-hint">
                      {t(HINT_WORDS[h])}
                    </span>
                  ))}
                </span>
                <button type="button" className="st-btn st-btn--small" disabled={busy} aria-label={`${t("studio.legal.choose")} · ${text(order["number"]) ?? ""}`} onClick={() => link(order)}>
                  {t("studio.legal.choose")}
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="st-dialog-foot">
          <button type="button" className="st-btn" onClick={onClose}>
            {t("studio.legal.close")}
          </button>
        </div>
      </div>
    </div>
  );
}

/** "6 Aug · 17:41": when Adminium received it, on the studio's clock. */
function receivedAt(fmt: ReturnType<typeof useFmt>, at: unknown): string {
  return typeof at === "string" && at !== "" ? `${fmt.moment(at)} · ${fmt.time(at)}` : "—";
}

function CancellationRow({ withdrawal, onLink }: { withdrawal: Row; onLink: () => void }) {
  const t = useT();
  const fmt = useFmt();
  const data = useData();
  const { busy, run } = useRun();
  const linkedId = withdrawal["order_id"];
  const linked = linkedId === null || linkedId === undefined ? undefined : data.orders.find((o) => String(o["id"]) === String(linkedId));
  const scope = text(withdrawal["scope"]) === "some" ? t("studio.legal.some", { which: text(withdrawal["which"]) ?? "" }) : t("studio.legal.whole");
  const number = text(withdrawal["number"]) ?? "";
  return (
    <li className="lg-st-wd" data-withdrawal={number}>
      <div className="lg-st-head">
        <span className="lg-st-num">{number}</span>
        <span className="lg-st-muted">{t("studio.legal.received", { when: receivedAt(fmt, withdrawal["received_at"]) })}</span>
        {receiptFailed(data, withdrawal) && <span className="lg-st-bad">{t("studio.legal.receiptFailed")}</span>}
      </div>
      <div className="lg-st-body">
        <span className="lg-st-strong" dir="auto">
          {text(withdrawal["name"])}
        </span>
        <span className="lg-st-muted" dir="ltr">
          {text(withdrawal["email"])}
        </span>
        <span>
          {t("studio.legal.typed")}: <span className="lg-st-num">{text(withdrawal["order_ref"])}</span>
        </span>
        <span dir="auto">{scope}</span>
      </div>
      <div className="lg-st-actions">
        {linked !== undefined && (
          <button type="button" className="st-btn st-btn--link" onClick={() => go("order", { orderId: linked["id"] as never })}>
            {t("studio.legal.linked", { number: text(linked["number"]) ?? "" })}
          </button>
        )}
        <button type="button" className="st-btn st-btn--small" aria-label={`${t("studio.legal.linkTo")} · ${number}`} onClick={onLink}>
          <Link2 size={14} aria-hidden="true" />
          {t("studio.legal.linkTo")}
        </button>
        <button
          type="button"
          className="st-btn st-btn--small st-btn--accent"
          disabled={busy}
          aria-label={`${t("studio.legal.check")} · ${number}`}
          onClick={() =>
            void run(async (door) => {
              await door.saveWithdrawal(withdrawal, { checked: true });
              return t("studio.legal.toastChecked");
            })
          }
        >
          <Check size={14} aria-hidden="true" />
          {t("studio.legal.check")}
        </button>
      </div>
    </li>
  );
}

/** Today's card: shown to the owner while one is waiting, never empty space. */
export function CancellationsCard() {
  const t = useT();
  const data = useData();
  const may = useMay("withdrawals");
  const [linking, setLinking] = useState<Row | null>(null);
  const rows = toCheck(data);
  if (!may || rows.length === 0) return null;
  return (
    <section className="lg-st-card" aria-labelledby="lg-st-card-h">
      <div className="lg-st-card-head">
        <FileX size={16} aria-hidden="true" />
        <h2 id="lg-st-card-h" className="lg-st-card-title">
          {t("studio.legal.cancelTitle")}
        </h2>
        <span className="lg-st-count">{String(rows.length)}</span>
      </div>
      <p className="lg-st-muted lg-st-sub">{t("studio.legal.cancelSub")}</p>
      <ul className="lg-st-list" role="list">
        {rows.map((w) => (
          <CancellationRow key={String(w["id"])} withdrawal={w} onLink={() => setLinking(w)} />
        ))}
      </ul>
      {linking !== null && <LinkDialog withdrawal={linking} onClose={() => setLinking(null)} />}
    </section>
  );
}
