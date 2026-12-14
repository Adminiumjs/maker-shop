/**
 * The studio's reviews, as Forms & surveys keeps them, read and moved through the owner's own grant: waiting,
 * published, hidden. Publish; hide with a reason from Forms' fixed list (never about stars, and there is no "hide low
 * ratings"); a reply shown under the review as the studio's; and, for the Super Admin and the Admin, Delete for good
 * with a reason from the same list.
 *
 * Above them the studio's own settings: "Ask customers for a review" (on for a new install, off on an updated one until
 * the owner turns it on), "Show reviews on the shop", and how new reviews go out (checked first, published at once
 * with flagged ones held, or published at once). An updated install checks each first, as its customers were told,
 * and the screen offers the change once. While the shop shows no reviews nothing is published, and a review sent then
 * stays with the studio for good. Each waiting review says what Adminium's filter found in it: the hold itself when
 * the mode held it, advice otherwise. Under them, the sentence staff read out before they tick "Told about the
 * review e-mail" on an order made on the dashboard.
 */
import { useRef, useState } from "react";
import { Eye, EyeOff, Info, Mail, MessageSquare, Star } from "lucide-react";

import "./legal-texts.css";

import { useData, useEnv, useRun } from "../env.tsx";
import { useFmt } from "../format.ts";
import { go } from "../store.ts";
import { num, text, type Row } from "../wire.ts";
import type { Person, StudioData, StudioDoor } from "../door.ts";
import { useI18n, useT, type MessageKey } from "../../i18n/index.tsx";
import { keptPrivate, modeOf, RvDeleteButton, RvDeleteForm, RvHeldNote, RvModeChoice, RvModeNote, type RvHold, type RvMode, type RvParts, type RvStaffKey, type RvStaffWords } from "../../reviews-module/index.ts";

/** Forms & surveys' reasons to hide a review: its fixed list (1.0.34 adds the author's own ask). */
export const HIDE_REASONS: Record<string, MessageKey> = {
  abusive: "studio.rv.reason.abusive",
  "names-someone": "studio.rv.reason.namesSomeone",
  "not-about-us": "studio.rv.reason.notAboutUs",
  "looks-fake": "studio.rv.reason.looksFake",
  "author-asked": "studio.rv.reason.authorAsked",
};

/** The module's staff words, by the studio's key: the hide reasons are the screen's own. */
const STAFF_WORDS: Record<RvStaffKey, MessageKey> = {
  "mode.label": "studio.rv.st.mode.label",
  "mode.check": "studio.rv.st.mode.check",
  "mode.checkHint": "studio.rv.st.mode.checkHint",
  "mode.hold": "studio.rv.st.mode.hold",
  "mode.holdHint": "studio.rv.st.mode.holdHint",
  "mode.open": "studio.rv.st.mode.open",
  "mode.openHint": "studio.rv.st.mode.openHint",
  "mode.applies": "studio.rv.st.mode.applies",
  "note.title": "studio.rv.st.note.title",
  "note.body": "studio.rv.st.note.body",
  "note.switch": "studio.rv.st.note.switch",
  "note.keep": "studio.rv.st.note.keep",
  "held.held": "studio.rv.st.held.held",
  "held.advice": "studio.rv.st.held.advice",
  "held.siteOff": "studio.rv.st.held.siteOff",
  "held.notAllowed": "studio.rv.st.held.notAllowed",
  "held.abuse": "studio.rv.st.held.abuse",
  "held.webAddress": "studio.rv.st.held.webAddress",
  "held.phone": "studio.rv.st.held.phone",
  "held.copied": "studio.rv.st.held.copied",
  "held.shouting": "studio.rv.st.held.shouting",
  "held.nameAbuse": "studio.rv.st.held.nameAbuse",
  "delete.open": "studio.rv.st.delete.open",
  "delete.title": "studio.rv.st.delete.title",
  "delete.why": "studio.rv.st.delete.why",
  "delete.cantUndo": "studio.rv.st.delete.cantUndo",
  "delete.err": "studio.rv.st.delete.err",
  "delete.confirm": "studio.rv.st.delete.confirm",
  "delete.cancel": "studio.rv.cancel",
  "reason.abusive": "studio.rv.reason.abusive",
  "reason.namesSomeone": "studio.rv.reason.namesSomeone",
  "reason.notAboutUs": "studio.rv.reason.notAboutUs",
  "reason.looksFake": "studio.rv.reason.looksFake",
  "reason.authorAsked": "studio.rv.reason.authorAsked",
};

/** The studio's own classes for the module's staff parts. */
const PARTS: RvParts = {
  button: "st-btn st-btn--small",
  primary: "st-btn--accent",
  danger: "st-btn--danger",
  note: "lt-note lt-note--plain",
  warn: "lt-note",
  hint: "lt-eu-help",
  title: "rv-card-name",
  strong: "st-label",
  fieldset: "rv-hide",
  check: "rv-hide-reason",
  error: "st-error",
};

/** The mode's radios sit in the settings card as its rows do, with no box of their own. */
const MODE_PARTS: RvParts = { ...PARTS, fieldset: undefined, check: "rv-hide-reason" };

function useSay(): RvStaffWords {
  const t = useT();
  return (key, vars, count) => t(STAFF_WORDS[key], vars as Record<string, string | number> | undefined, count);
}

type Tab = "waiting" | "published" | "hidden";
const TABS: { key: Tab; label: MessageKey }[] = [
  { key: "waiting", label: "studio.rv.waiting" },
  { key: "published", label: "studio.rv.published" },
  { key: "hidden", label: "studio.rv.hidden" },
];

const same = (a: unknown, b: unknown) => a !== null && a !== undefined && String(a) === String(b);
export const reviewState = (review: Row): string => text(review["state"]) ?? "waiting";

/** Whether the Reviews screen shows: Forms keeps the studio's reviews, and this person reads them and may write the settings. */
export function reviewsShown(door: StudioDoor, data: StudioData, who: Person = door.who()): boolean {
  return data.reviews !== undefined && door.saveReview !== undefined && who.can("settings", "update");
}

/**
 * Whether a review may be published: the shop shows reviews, and it was not sent while they were hidden. Adminium
 * marks one sent then (its note says "taken private"). A review from before Adminium kept notes is judged by when the
 * switch last went on (an empty stamp: on since the install); the safe side, a review from an earlier "on" spell
 * loses Publish too.
 */
export function mayPublish(settings: Row | null, review: Row, hold?: RvHold): boolean {
  if (settings === null || settings["reviews_public"] === false) return false;
  if (hold !== undefined) return !keptPrivate(hold);
  const since = text(settings["reviews_public_since"]);
  if (since === null) return true;
  const at = text(review["submitted_at"]);
  return at !== null && Date.parse(at) >= Date.parse(since);
}

/** The order a review came from: the order of the line it is about. */
export function orderOfReview(data: StudioData, review: Row): Row | undefined {
  const line = data.lines.find((l) => same(l.id, review["subject_key"]));
  return line === undefined ? undefined : data.orders.find((o) => same(o.id, line["order_id"]));
}

function Switch({ id, on, label, hint, busy, set }: { id: string; on: boolean; label: string; hint: string; busy: boolean; set: (on: boolean) => void }) {
  return (
    <div className="lt-eu">
      <div className="lt-eu-text">
        <h3 id={`${id}-h`} className="lt-eu-title">
          {label}
        </h3>
        <p className="lt-eu-help" id={`${id}-help`}>
          {hint}
        </p>
      </div>
      <button type="button" role="switch" aria-checked={on} aria-labelledby={`${id}-h`} aria-describedby={`${id}-help`} className="lt-switch" disabled={busy} onClick={() => set(!on)}>
        <span className="lt-switch-knob" />
      </button>
    </div>
  );
}

/** The two switches, how new reviews go out, and the read-out for an order made on the dashboard. */
function SettingsCard({ settings }: { settings: Row }) {
  const t = useT();
  const say = useSay();
  const { busy, run } = useRun();
  const on = settings["reviews_on"] === true;
  const shown = settings["reviews_public"] !== false;
  const save = (values: Record<string, unknown>) =>
    void run(async (door) => {
      await door.saveSettings(settings, values);
      return t("studio.rv.toastSaved");
    });
  return (
    <section className="st-panel st-panel--pad rv-settings" aria-labelledby="rv-settings-h" id="rv-settings">
      <h2 id="rv-settings-h" className="st-panel-title">
        {t("studio.nav.settings")}
      </h2>
      <Switch id="rv-on" on={on} label={t("studio.rv.set.reviewsOn")} hint={t("studio.rv.set.reviewsOnHint")} busy={busy} set={(v) => save({ reviews_on: v })} />
      <Switch id="rv-public" on={shown} label={t("studio.rv.set.reviewsPublic")} hint={t("studio.rv.set.reviewsPublicHint")} busy={busy} set={(v) => save({ reviews_public: v })} />
      <div className="rv-mode">
        {/* Choosing a mode answers the one-time note too. */}
        <RvModeChoice value={modeOf(settings["reviews_publish"])} onChange={(mode: RvMode) => save({ reviews_publish: mode, reviews_publish_asked: true })} say={say} parts={MODE_PARTS} disabled={busy} name="rv-mode" />
      </div>
      <div className="rv-told">
        <h3 className="lt-eu-title">{t("studio.rv.told.title")}</h3>
        <p className="lt-eu-help">{t("studio.rv.told.lead")}</p>
        <p className="lt-eu-help">{t("studio.rv.told.say", { email: text(settings["email"]) ?? text(settings["studio_name"]) ?? "" })}</p>
      </div>
    </section>
  );
}

function ModeNote({ settings }: { settings: Row }) {
  const t = useT();
  const say = useSay();
  const { busy, run } = useRun();
  return (
    <RvModeNote
      say={say}
      parts={PARTS}
      busy={busy}
      onChoose={(mode) =>
        void run(async (door) => {
          await door.saveSettings(settings, { reviews_publish: mode, reviews_publish_asked: true });
          return t("studio.rv.toastSaved");
        })
      }
    />
  );
}

export function ReviewsScreen() {
  const t = useT();
  const data = useData();
  const [tab, setTab] = useState<Tab>("waiting");
  const settings = data.settings;
  const all = data.reviews ?? [];
  const list = all.filter((r) => reviewState(r) === tab);
  return (
    <section className="st-screen rv-screen" aria-labelledby="rv-title">
      <div className="st-head st-head--tight">
        <h1 className="st-h1" id="rv-title">
          {t("studio.rv.title")}
        </h1>
      </div>
      {/* Q12: no seed turns it on, so the screen says where it is turned on, as a setup step. */}
      {settings !== null && settings["reviews_on"] !== true && (
        <p className="lt-note lt-note--plain" role="note">
          <Mail size={15} aria-hidden="true" />
          <span>
            <strong>{t("studio.rv.ask.title")}</strong> {t("studio.rv.ask.body")}
          </span>
        </p>
      )}
      {/* An updated install checks each review first, as before; offered the change once. */}
      {settings !== null && settings["reviews_publish_asked"] !== true && modeOf(settings["reviews_publish"]) === "check" && <ModeNote settings={settings} />}
      {settings !== null && <SettingsCard settings={settings} />}
      {settings !== null && settings["reviews_public"] === false && (
        <p className="lt-note lt-note--plain" role="note">
          <Info size={15} aria-hidden="true" />
          <span>{t("studio.rv.private")}</span>
        </p>
      )}
      <div className="st-filters" role="group" aria-label={t("studio.rv.title")}>
        {TABS.map((b) => (
          <button key={b.key} type="button" className="st-filter" aria-pressed={tab === b.key} onClick={() => setTab(b.key)}>
            {t(b.label)} <span className="rv-count">{all.filter((r) => reviewState(r) === b.key).length}</span>
          </button>
        ))}
      </div>
      {list.length === 0 ? (
        <div className="st-empty">{t("studio.rv.none")}</div>
      ) : (
        <ul className="rv-list">
          {list.map((r) => (
            <li key={String(r.id)}>
              <ReviewCard review={r} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function ReviewCard({ review }: { review: Row }) {
  const t = useT();
  const fmt = useFmt();
  const data = useData();
  const { busy, run } = useRun();
  const [replying, setReplying] = useState(false);
  const [hiding, setHiding] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const say = useSay();
  const { locale } = useI18n();
  const [reason, setReason] = useState<string | null>(null);
  const [draft, setDraft] = useState(text(review["reply"]) ?? "");
  const [error, setError] = useState(false);
  const replyButton = useRef<HTMLButtonElement>(null);
  const stars = num(review["stars"]) ?? 0;
  const totals = (data.reviewTotals ?? []).find((row) => same(row["about_key"], review["about_key"]));
  const count = num(totals?.["count"]) ?? 0;
  const sum = num(totals?.["sum"]) ?? 0;
  const order = orderOfReview(data, review);
  const state = reviewState(review);
  const id = String(review.id);
  const at = text(review["submitted_at"]);
  const hidden = text(review["hide_reason"]);
  const hold = data.reviewHolds?.get(id);
  const publishable = mayPublish(data.settings, review, hold);
  // Sent while the shop showed no reviews: promised to stay with the studio. Adminium's note says so itself.
  const keptPrivate = hold === undefined && data.settings !== null && data.settings["reviews_public"] !== false && !publishable;
  const { door } = useEnv();
  const studio = text(data.settings?.["studio_name"]) ?? "";
  const closeReply = () => {
    setReplying(false);
    setError(false);
    replyButton.current?.focus();
  };
  return (
    <article className="st-panel st-panel--pad rv-card" aria-labelledby={`rv-${id}-h`}>
      <div className="rv-card-top">
        <div>
          <h2 className="rv-card-name" id={`rv-${id}-h`}>
            {text(review["about_name"])}
            {text(review["about_detail"]) !== null && <span className="st-small"> · {text(review["about_detail"])}</span>}
          </h2>
          <div className="st-small">{count === 0 ? t("studio.rv.noAverage") : t("studio.rv.average", { avg: fmt.number(Math.round((sum / count) * 10) / 10, 1) }, count)}</div>
        </div>
        <span className="rv-stars" role="img" aria-label={t("studio.rv.starsAria", undefined, stars)}>
          {[1, 2, 3, 4, 5].map((n) => (
            <Star key={n} size={16} aria-hidden="true" className={n <= stars ? "rv-star--on" : "rv-star--off"} />
          ))}
        </span>
      </div>
      {text(review["title"]) !== null && (
        <p className="rv-card-title" dir="auto">
          {text(review["title"])}
        </p>
      )}
      {text(review["body"]) !== null && (
        <p className="rv-card-body" dir="auto">
          {text(review["body"])}
        </p>
      )}
      <div className="st-small">
        {text(review["shown_name"])}
        {at !== null && <> · {fmt.day(fmt.today(Date.parse(at)))}</>}
        {order !== undefined && (
          <>
            {" · "}
            {t("studio.rv.fromOrder")}{" "}
            <button type="button" className="st-btn st-btn--link" onClick={() => go("order", { orderId: order.id as never })}>
              {text(order["number"])}
            </button>
          </>
        )}
      </div>
      {state === "hidden" && hidden !== null && (
        <p className="lt-note lt-note--plain">
          <EyeOff size={15} aria-hidden="true" />
          <span>{t("studio.rv.hiddenWhy", { reason: t(HIDE_REASONS[hidden] ?? "studio.rv.reason.abusive") })}</span>
        </p>
      )}
      {state === "waiting" && <RvHeldNote hold={hold} say={say} locale={locale} parts={PARTS} />}
      {keptPrivate && state !== "published" && (
        <p className="lt-note lt-note--plain">
          <Info size={15} aria-hidden="true" />
          <span>{t("studio.rv.takenPrivate")}</span>
        </p>
      )}
      {text(review["reply"]) !== null && !replying && (
        <div className="rv-reply">
          <div className="st-label">{t("studio.rv.replyFrom", { studio })}</div>
          <p dir="auto">{text(review["reply"])}</p>
        </div>
      )}
      {replying && (
        <div className="st-field" onKeyDown={(e) => e.key === "Escape" && closeReply()}>
          <label className="st-label" htmlFor={`rv-${id}-reply`}>
            {t("studio.rv.yourReply")}
          </label>
          <textarea
            id={`rv-${id}-reply`}
            className="st-input"
            rows={3}
            autoFocus
            value={draft}
            aria-invalid={error}
            aria-describedby={error ? `rv-${id}-err` : undefined}
            onChange={(e) => setDraft(e.target.value)}
          />
          {error && (
            <span className="st-error" id={`rv-${id}-err`}>
              {t("studio.rv.errReply")}
            </span>
          )}
          <div className="rv-moves">
            <button
              type="button"
              className="st-btn st-btn--accent st-btn--small"
              disabled={busy}
              onClick={() => {
                if (draft.trim() === "") {
                  setError(true);
                  return;
                }
                void run(async (door) => {
                  await door.saveReview!(review, { reply: draft.trim() });
                  closeReply();
                  return t("studio.rv.toastReplied");
                });
              }}
            >
              {t("studio.rv.postReply")}
            </button>
            <button type="button" className="st-btn st-btn--small" onClick={closeReply}>
              {t("studio.rv.cancel")}
            </button>
          </div>
        </div>
      )}
      {hiding && (
        <fieldset className="rv-hide">
          <legend className="st-label">{t("studio.rv.hideWhy")}</legend>
          {Object.entries(HIDE_REASONS).map(([key, word]) => (
            <label key={key} className="rv-hide-reason">
              <input type="radio" name={`rv-${id}-why`} value={key} checked={reason === key} onChange={() => setReason(key)} />
              {t(word)}
            </label>
          ))}
          <p className="st-small">{t("studio.rv.hideNote")}</p>
          <div className="rv-moves">
            <button
              type="button"
              className="st-btn st-btn--accent st-btn--small"
              disabled={busy || reason === null}
              onClick={() =>
                void run(async (door) => {
                  await door.saveReview!(review, { state: "hidden", hide_reason: reason! });
                  setHiding(false);
                  return t("studio.rv.toastHidden");
                })
              }
            >
              {t("studio.rv.hideConfirm")}
            </button>
            <button type="button" className="st-btn st-btn--small" onClick={() => setHiding(false)}>
              {t("studio.rv.cancel")}
            </button>
          </div>
        </fieldset>
      )}
      {deleting && (
        <section className="rv-delete" aria-labelledby={`rv-${id}-del`}>
          <RvDeleteForm
            say={say}
            parts={PARTS}
            busy={busy}
            heading="h3"
            headingId={`rv-${id}-del`}
            onCancel={() => setDeleting(false)}
            onDelete={(why) =>
              void run(async (door) => {
                await door.deleteReview!(review, why);
                setDeleting(false);
                return t("studio.rv.toastDeleted");
              })
            }
          />
        </section>
      )}
      <div className="rv-moves">
        {state !== "published" && publishable && (
          <button type="button" className="st-btn st-btn--accent st-btn--small" disabled={busy} onClick={() => void run(async (door) => (await door.saveReview!(review, { state: "published" }), t("studio.rv.toastPublished")))}>
            <Eye size={15} aria-hidden="true" />
            {state === "hidden" ? t("studio.rv.showAgain") : t("studio.rv.publish")}
          </button>
        )}
        {state !== "hidden" && !hiding && (
          <button type="button" className="st-btn st-btn--small" disabled={busy} onClick={() => setHiding(true)}>
            <EyeOff size={15} aria-hidden="true" />
            {t("studio.rv.hide")}
          </button>
        )}
        {!replying && (
          <button ref={replyButton} type="button" className="st-btn st-btn--small" onClick={() => setReplying(true)}>
            <MessageSquare size={15} aria-hidden="true" />
            {t("studio.rv.reply")}
          </button>
        )}
        {/* For the Super Admin and the Admin only: Adminium refuses anyone else. */}
        {data.reviewsDelete === true && door.deleteReview !== undefined && !deleting && <RvDeleteButton say={say} parts={PARTS} busy={busy} onClick={() => setDeleting(true)} />}
      </div>
    </article>
  );
}
