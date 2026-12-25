/**
 * THE STUDIO'S OWN VAN: the card on an order that goes with it, what is ready
 * for it, a delivery that did not work out, and its set-up.
 *
 * What it says is the last Deliveries told the order; this asks Deliveries
 * nothing. NOTHING HERE DECIDES: a delivery that failed leaves the order and
 * the money as they are, and the card says who may do what. A driver's phone
 * may be behind, so "not heard yet" is never written as "not delivered".
 */
import { useEffect, useId, useState, type ReactNode } from "react";
import { CalendarDays, Check, CircleHelp, CloudOff, Inbox, Lock, MapPin, Navigation, PackageCheck, Plus, TriangleAlert, Truck, Undo2, X } from "lucide-react";

import "./van.css";

import { HOW, howOf, isVan, REMOVAL_REACHES_DELIVERIES, roundDay, stageOf, STAGES, vanDay, vanGoesTo } from "../../van.ts";
import { useI18n, useT, type MessageKey } from "../../i18n/index.tsx";
import { markHandedOver } from "../actions.ts";
import type { Person, StudioData, VanDoor, VanService } from "../door.ts";
import { useData, useEnv, useRun } from "../env.tsx";
import { goesWithVan, handedAnyway, handedInPart, isLive, linesOf, serviceOf, vanRun, vanRuns, vanToDecide } from "../facts.ts";
import { useFmt, weekdayName, type Fmt } from "../format.ts";
import { mayKeepVan } from "../roles.ts";
import { go, useStudio } from "../store.ts";
import { Typed } from "../ui.tsx";
import { num, same, text, type Row } from "../wire.ts";
import { close, Modal } from "./Modal.tsx";

type VanChip = "toPlan" | "newDay" | "planned" | "onVan" | "onWay" | "checking" | "delivered" | "part" | "failed" | "takenBack";
type Tone = "plain" | "accent" | "warn" | "pos" | "danger";
const CHIP: Record<VanChip, { word: MessageKey; tone: Tone; icon: ReactNode }> = {
  toPlan: { word: "studio.van.chip.toPlan", tone: "plain", icon: <Inbox size={13} /> },
  newDay: { word: "studio.van.chip.newDay", tone: "warn", icon: <CalendarDays size={13} /> },
  planned: { word: "studio.van.chip.planned", tone: "plain", icon: <CalendarDays size={13} /> },
  onVan: { word: "studio.van.chip.onVan", tone: "accent", icon: <Truck size={13} className="st-van-flip" /> },
  onWay: { word: "studio.van.chip.onWay", tone: "accent", icon: <Navigation size={13} /> },
  checking: { word: "studio.van.chip.checking", tone: "warn", icon: <CircleHelp size={13} /> },
  delivered: { word: "studio.van.chip.delivered", tone: "pos", icon: <Check size={13} /> },
  part: { word: "studio.van.chip.part", tone: "warn", icon: <Check size={13} /> },
  failed: { word: "studio.van.chip.failed", tone: "danger", icon: <X size={13} /> },
  takenBack: { word: "studio.van.chip.takenBack", tone: "plain", icon: <Undo2 size={13} className="st-van-flip" /> },
};

/** Where its stop is; null while Deliveries has said nothing about it. */
export function vanChip(order: Row, today: string): VanChip | null {
  switch (stageOf(order)) {
    case STAGES.stopped:
      return "takenBack";
    case STAGES.waiting:
      // A day that went by without it is no plan any more.
      return text(order["delivery_day"]) === null ? "toPlan" : roundDay(order, today) === null ? "newDay" : "planned";
    case STAGES.onVan:
      return "onVan";
    case STAGES.onWay:
      return text(order["delivery_state"]) === "in_doubt" ? "checking" : "onWay";
    case STAGES.delivered:
      return handedInPart(order) === null ? "delivered" : "part";
    case STAGES.failed:
      return "failed";
    default:
      return null;
  }
}

/** A chip with its mark: the state is said by word and shape, never by colour alone. */
export function VanChipOf({ chip }: { chip: VanChip }) {
  const t = useT();
  const { word, tone, icon } = CHIP[chip];
  return (
    <span className="st-van-chip" data-tone={tone}>
      <span aria-hidden="true">{icon}</span>
      {t(word)}
    </span>
  );
}

/** The day an order that is ready goes with the van, in place of the day it is posted. */
export function VanDayChip({ order }: { order: Row }) {
  const t = useT();
  const fmt = useFmt();
  const day = roundDay(order, fmt.today(useEnv().door.now())) ?? vanDay(order);
  return (
    <span className="st-van-chip" data-tone="plain">
      <Truck size={12} aria-hidden="true" className="st-van-flip" />
      {day === null ? t("studio.van.title") : <bdi>{fmt.day(day)}</bdi>}
    </span>
  );
}

const comma = (locale: string): string => (locale.startsWith("ar") ? "، " : locale.startsWith("zh") ? "，" : ", ");

/** "Thu 11 Mar, 14:00–16:00", or the day alone while the round has no times. */
function whenOf(fmt: Fmt, order: Row, locale: string): string {
  const day = text(order["delivery_day"]);
  const [from, to] = [text(order["window_from"]), text(order["window_to"])];
  return [day === null ? "" : fmt.day(day.slice(0, 10)), from === null || to === null ? "" : `${fmt.time(from)}–${fmt.time(to)}`].filter(Boolean).join(comma(locale));
}

const REASON: Record<string, MessageKey> = {
  nobody_there: "studio.van.reason.nobody",
  wrong_address: "studio.van.reason.address",
  refused: "studio.van.reason.refused",
  damaged: "studio.van.reason.damaged",
  no_access: "studio.van.reason.access",
  out_of_time: "studio.van.reason.time",
  called_back: "studio.van.reason.calledBack",
};
const DONE: Record<number, MessageKey> = { [HOW.door]: "studio.van.how.door", [HOW.neighbour]: "studio.van.how.neighbour", [HOW.left]: "studio.van.how.left", [HOW.counter]: "studio.van.how.counter" };

/** How it ended, with its time: "Nobody there, 15:20". A studio's own words stand in quotes, as it wrote them. */
function Ended({ order }: { order: Row }) {
  const t = useT();
  const fmt = useFmt();
  const { locale } = useI18n();
  const note = text(order["delivery_note"]);
  const done = stageOf(order) === STAGES.delivered;
  const part = handedInPart(order);
  const key = done ? DONE[howOf(order) ?? 0] : note === null ? undefined : REASON[note];
  const at = text(order["delivered_at"]);
  return (
    <p className="st-van-big">
      {part !== null ? t("studio.van.part", { some: fmt.number(Number(part.some)), all: fmt.number(Number(part.all)) }) : key !== undefined ? t(key) : note === null ? t(done ? "studio.van.chip.delivered" : "studio.van.chip.failed") : <bdi>“{note}”</bdi>}
      {at !== null && (
        <>
          {comma(locale)}
          <bdi>{fmt.time(at)}</bdi>
        </>
      )}
    </p>
  );
}

const customerOf = (data: StudioData, order: Row): Row | undefined => data.customers.find((c) => same(c.id, order["customer_id"]));

/** Someone who had their details removed in the studio, whose stop still names them: Deliveries is told by hand until it hears of it itself. */
export function removedStillInVan(data: StudioData, order: Row): boolean {
  return !REMOVAL_REACHES_DELIVERIES && num(order["van_receipt"]) !== null && text(customerOf(data, order)?.["forgotten_at"]) !== null;
}

/** The orders of people who had their details removed in the last 30 days: what Today reminds the owner of. */
export function removedLately(data: StudioData, now: number): Row[] {
  return data.orders.filter((o) => {
    if (!removedStillInVan(data, o)) return false;
    const at = Date.parse(String(customerOf(data, o)?.["forgotten_at"]));
    return !Number.isNaN(at) && now - at <= 30 * 86_400_000;
  });
}

/** Whether this person may put a van order's address right now: the owner, while the driver is not at the door. */
export const mayCorrectAddress = (order: Row, who: Person, addOns: readonly string[]): boolean =>
  isVan(order) && vanRuns(addOns) && mayKeepVan(who) && num(order["address_open"]) === 1 && ["placed", "making", "ready", "posted"].includes(String(order["status"])) && text(order["address_line1"]) !== null;

/** The card on an order that goes with the studio's own van. */
export function VanCard({ order }: { order: Row }) {
  const t = useT();
  const fmt = useFmt();
  const { locale } = useI18n();
  const data = useData();
  const { door } = useEnv();
  const { busy, run } = useRun();
  const id = useId();
  const who = door.who();
  const owner = mayKeepVan(who);
  const s = String(order["status"]);
  if (!isVan(order)) return null;
  const addOns = door.facts().addOns;
  const on = vanRuns(addOns);
  const today = fmt.today(door.now());
  const chip = vanChip(order, today);
  // Cancelled before the van heard of it, or posted by hand without it: there is nothing to say.
  if (chip === null && (s === "cancelled" || s === "posted")) return null;

  const posted = t("studio.stage.posted");
  const when = whenOf(fmt, order, locale);
  const again = text(order["again_on"]);
  const likely = vanDay(order);
  const big = (words: ReactNode) => <p className="st-van-big">{words}</p>;
  const say = (key: MessageKey, vars?: Record<string, string>) => <p className="st-van-say">{t(key, vars)}</p>;
  const mark = (icon: ReactNode, lead: MessageKey, rest: MessageKey) => (
    <div className="st-van-mark" role="note">
      <span aria-hidden="true">{icon}</span>
      <p>
        <strong>{t(lead)}</strong> {t(rest)}
      </p>
    </div>
  );
  const forDay = likely !== null && big(t("studio.van.for", { day: fmt.day(likely) }));

  let body: ReactNode;
  if (!on) {
    body =
      chip === null ? (
        say("studio.van.off")
      ) : (
        <>
          {when !== "" && big(when)}
          {mark(<CloudOff size={16} />, "studio.van.gone", "studio.van.goneNote")}
        </>
      );
  } else if (chip === null) {
    body = (
      <>
        {forDay}
        {say(s === "ready" ? "studio.van.handing" : "studio.van.notYet")}
      </>
    );
  } else {
    switch (chip) {
      case "toPlan":
        body = (
          <>
            {forDay}
            {say("studio.van.toPlan")}
            {say("studio.van.backNote")}
          </>
        );
        break;
      case "newDay":
        body = (
          <>
            {big(t("studio.van.newDay"))}
            {say("studio.van.newDayNote", { day: fmt.day(text(order["delivery_day"])?.slice(0, 10) ?? null) })}
          </>
        );
        break;
      case "planned":
        body = (
          <>
            {big(when)}
            {say("studio.van.noLabel")}
            {say("studio.van.backNote")}
          </>
        );
        break;
      case "onVan":
        body = (
          <>
            {when !== "" && big(when)}
            {say(s === "ready" ? "studio.van.turns" : "studio.van.said", { status: posted })}
            {s === "ready" && say("studio.van.backNote")}
          </>
        );
        break;
      case "onWay":
        body = (
          <>
            {when !== "" && big(when)}
            {say("studio.van.said", { status: posted })}
          </>
        );
        break;
      case "checking":
        body = (
          <>
            {when !== "" && big(when)}
            {say("studio.van.checking")}
          </>
        );
        break;
      case "delivered":
      case "part":
        body = (
          <>
            <Ended order={order} />
            {when !== "" && say("studio.van.plannedFor", { when })}
            {howOf(order) === HOW.neighbour && say("studio.van.whichNeighbour")}
            {howOf(order) === HOW.left && say("studio.van.photo")}
            {chip === "part" && say("studio.van.partNote")}
            {(s === "making" || s === "cancelled") && say("studio.van.deliveredAnyway")}
            {handedAnyway(order) && owner && (
              <div className="st-actions">
                <button
                  type="button"
                  className="st-btn st-btn--accent"
                  disabled={busy}
                  onClick={() =>
                    void run(async (d, fresh) => {
                      await markHandedOver(d, fresh, order);
                      return t("studio.van.markedHanded", { ref: text(order["number"]) ?? "" });
                    })
                  }
                >
                  <PackageCheck size={15} aria-hidden="true" />
                  {t("studio.van.markHanded")}
                </button>
              </div>
            )}
          </>
        );
        break;
      case "failed":
        body = (
          <>
            <Ended order={order} />
            {again !== null ? (
              <>
                <p className="st-van-next">{t("studio.van.again", { day: fmt.day(again.slice(0, 10)) })}</p>
                {say("studio.van.nothing")}
              </>
            ) : (
              <>
                {say("studio.van.comesBack")}
                <p className="st-van-next">{t("studio.van.decide")}</p>
                {say("studio.van.sendAgain")}
                {say(owner ? "studio.van.orMoney" : "studio.van.ownerMoney")}
              </>
            )}
          </>
        );
        break;
      default: {
        // A piece went back to the bench, or it was taken off in Deliveries. Until its round knows, the van may still hand it over.
        const known = ["withdrawn", "cancelled"].includes(text(order["delivery_state"]) ?? "");
        const at = text(order["delivered_at"]);
        body = (
          <>
            {big(at === null || !known ? t("studio.van.chip.takenBack") : t("studio.van.takenBackAt", { time: fmt.time(at) }))}
            {!known && mark(<Truck size={16} className="st-van-flip" />, "studio.van.told", "studio.van.toldNote")}
            {["placed", "making"].includes(s) && say("studio.van.readyAgain")}
            {s === "ready" && say("studio.van.takenOff")}
          </>
        );
      }
    }
  }
  const outside = on && ["placed", "making", "ready"].includes(s) && text(order["postcode"]) !== null && !vanGoesTo(serviceOf(data, order)?.["van_area"], order["postcode"]);
  // Given at checkout, if they liked, for the driver alone.
  const phone = ["placed", "making", "ready", "posted"].includes(s) ? text(order["phone"]) : null;
  return (
    <section className="st-panel st-panel--pad st-van" aria-labelledby={id} data-van={chip ?? "none"}>
      <div className="st-van-head">
        <h2 className="st-panel-title" id={id}>
          {t("studio.van.title")}
        </h2>
        {chip !== null && <VanChipOf chip={chip} />}
      </div>
      {body}
      {phone !== null && (
        <p className="st-van-say">
          {t("studio.ship.field.phone")}: <span className="st-mono" dir="ltr">{phone}</span>
        </p>
      )}
      {outside && mark(<TriangleAlert size={16} />, "studio.van.outside", "studio.van.outsideNote")}
      {on && owner && chip === "onWay" && mark(<Lock size={16} />, "studio.van.locked", "studio.van.lockedNote")}
      {mayCorrectAddress(order, who, addOns) && (
        <button type="button" className="st-linkbtn st-van-link" onClick={() => useStudio.setState({ overlay: { kind: "address", orderId: order.id } })}>
          <MapPin size={14} aria-hidden="true" />
          {t("studio.van.address")}
        </button>
      )}
      {owner && removedStillInVan(data, order) && <p className="st-van-say">{t("studio.van.removed")}</p>}
    </section>
  );
}

// ── the run ─────────────────────────────────────────────────────────────────

/** How many of the van's orders the post screen lists before "Show all". */
const ROWS = 5;

/** What is ready for the van, beside the post office run: no label to print, no number to type. */
export function VanRun() {
  const t = useT();
  const fmt = useFmt();
  const { locale } = useI18n();
  const data = useData();
  const { door } = useEnv();
  const [all, setAll] = useState(false);
  const { rows, onBoard } = vanRun(data, door.facts().addOns);
  if (rows.length === 0 && onBoard === 0) return null;
  const today = fmt.today(door.now());
  return (
    <section className="st-panel st-panel--pad st-van" aria-labelledby="st-van-run">
      <div className="st-van-head">
        <h2 className="st-panel-title" id="st-van-run">
          {t("studio.van.goes")}
        </h2>
        <span className="st-mono st-cell-strong">{fmt.number(rows.length)}</span>
      </div>
      {rows.length > 0 && (
        <ul className="st-van-rows">
          {(all ? rows : rows.slice(0, ROWS)).map((order) => {
            const chip = vanChip(order, today);
            const likely = vanDay(order);
            const when = chip === "planned" ? whenOf(fmt, order, locale) : likely === null ? "" : t("studio.van.for", { day: fmt.day(likely) });
            const pieces = linesOf(data, order).filter(isLive);
            return (
              <li key={String(order.id)}>
                <button type="button" className="st-van-row" onClick={() => go("order", { orderId: order.id })}>
                  <span className="st-mono st-cell-strong">{text(order["number"])}</span>
                  <span className="st-van-row-words">
                    <span className="st-cell-strong">
                      <Typed>{text(order["name"])}</Typed>
                    </span>
                    <span className="st-small">{pieces.map((l) => `${text(l["product_name"]) ?? ""} ×${fmt.number(num(l["qty"]) ?? 0)}`).join(comma(locale))}</span>
                    {when !== "" && <span className="st-small">{when}</span>}
                  </span>
                  {chip !== null && <VanChipOf chip={chip} />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {rows.length > ROWS && !all && (
        <button type="button" className="st-linkbtn st-van-link" onClick={() => setAll(true)}>
          {t("studio.van.showAll", { count: rows.length })}
        </button>
      )}
      <p className="st-van-say">{t("studio.van.byThemselves", { status: t("studio.stage.posted") })}</p>
      {onBoard > 0 && <p className="st-van-say">{t("studio.van.onBoard", { count: onBoard }, onBoard)}</p>}
    </section>
  );
}

// ── today ───────────────────────────────────────────────────────────────────

/** On Today: the deliveries that did not work out and wait for a word, and (the owner's) people whose details Deliveries still has. */
export function VanNotes() {
  const t = useT();
  const data = useData();
  const { door } = useEnv();
  const waiting = vanToDecide(data, door.now());
  const removed = mayKeepVan(door.who()) ? removedLately(data, door.now()) : [];
  const links = (orders: Row[]) =>
    orders.map((order) => (
      <button key={String(order.id)} type="button" className="lg-st-go st-van-ref" onClick={() => go("order", { orderId: order.id })}>
        {text(order["number"])}
      </button>
    ));
  return (
    <>
      {waiting.length > 0 && (
        <div className="lg-st-warn" role="note" data-van-note="decide">
          <Truck size={16} aria-hidden="true" className="st-van-flip" />
          <span>
            {t("studio.van.tile")} {links(waiting)}
          </span>
        </div>
      )}
      {removed.length > 0 && (
        <div className="lg-st-warn" role="note" data-van-note="removed">
          <TriangleAlert size={16} aria-hidden="true" />
          <span>
            {t("studio.van.removed")} {links(removed)}
          </span>
        </div>
      )}
    </>
  );
}

// ── the address ─────────────────────────────────────────────────────────────

/** The parts of an address that may be put right while an order is with the van; the price stays as bought. */
const ADDRESS_PARTS = [
  { column: "name", label: "studio.address.name", needed: true, max: 80 },
  { column: "address_line1", label: "studio.address.line1", needed: true, max: 120 },
  { column: "address_line2", label: "studio.address.line2", needed: false, max: 120 },
  { column: "postcode", label: "studio.address.postcode", needed: true, max: 16 },
  { column: "town", label: "studio.address.town", needed: true, max: 80 },
  { column: "phone", label: "studio.address.phone", needed: false, max: 32 },
] as const satisfies readonly { column: string; label: MessageKey; needed: boolean; max: number }[];
/** The same shape Adminium holds a phone column to. */
const PHONE = /^\+?\(?[0-9][0-9\s().-]{4,}$/;

export function AddressDialog({ orderId }: { orderId: Row["id"] }) {
  const t = useT();
  const data = useData();
  const { busy, run } = useRun();
  const id = useId();
  const order = data.orders.find((o) => same(o.id, orderId));
  const [typed, setTyped] = useState<Record<string, string>>(() => Object.fromEntries(ADDRESS_PARTS.map((p) => [p.column, text(order?.[p.column]) ?? ""])));
  const [tried, setTried] = useState(false);
  if (order === undefined) return null;
  const said = (column: string) => (typed[column] ?? "").trim();
  const wrong = (p: (typeof ADDRESS_PARTS)[number]): MessageKey | null =>
    p.needed && said(p.column) === "" ? "studio.address.missing" : p.column === "phone" && said("phone") !== "" && !PHONE.test(said("phone")) ? "studio.ship.customerPhoneBad" : null;
  const outside = said("postcode") !== "" && !vanGoesTo(serviceOf(data, order)?.["van_area"], said("postcode"));
  const save = () => {
    setTried(true);
    if (ADDRESS_PARTS.some((p) => wrong(p) !== null)) return;
    const values: Record<string, string | null> = {};
    for (const { column } of ADDRESS_PARTS) {
      if (said(column) !== (text(order[column]) ?? "")) values[column] = said(column) === "" ? null : said(column);
    }
    if (Object.keys(values).length === 0) return close();
    void run(async (door) => {
      await door.saveAddress(order, values);
      close();
      return t("studio.address.saved");
    });
  };
  return (
    <Modal labelledBy={`${id}-title`}>
      <h2 className="st-dialog-title" id={`${id}-title`}>
        {t("studio.address.title", { ref: text(order["number"]) ?? "" })}
      </h2>
      <p className="st-dialog-body">{t("studio.address.note")}</p>
      <div className="st-van-fields">
        {ADDRESS_PARTS.map((p) => {
          const bad = tried ? wrong(p) : null;
          const field = `${id}-${p.column}`;
          return (
            <label key={p.column} className="st-field" data-part={p.column}>
              <span className="st-label">{t(p.label)}</span>
              <input
                className="st-input"
                dir={p.column === "phone" ? "ltr" : "auto"}
                type={p.column === "phone" ? "tel" : "text"}
                autoComplete="off"
                maxLength={p.max}
                value={typed[p.column] ?? ""}
                aria-invalid={bad !== null}
                aria-describedby={bad === null ? undefined : `${field}-err`}
                onChange={(e) => setTyped({ ...typed, [p.column]: e.target.value })}
              />
              {bad !== null && (
                <span className="st-error" id={`${field}-err`}>
                  {t(bad)}
                </span>
              )}
            </label>
          );
        })}
      </div>
      {outside && <p className="st-van-say">{t("studio.van.outside")}</p>}
      <div className="st-dialog-foot">
        <button type="button" className="st-btn st-btn--dark" disabled={busy} onClick={save}>
          {t("studio.address.save")}
        </button>
        <button type="button" className="st-btn" onClick={close}>
          {t("studio.cancel")}
        </button>
      </div>
    </Modal>
  );
}

// ── the set-up ──────────────────────────────────────────────────────────────

/** The van's part of Settings: for the owner, while Deliveries is here, or while a delivery of the van's is left from when it was. */
export function vanSetUpShown(door: { who(): Person; facts(): { addOns: string[] }; van(): VanDoor | null }, services: readonly Row[]): boolean {
  return mayKeepVan(door.who()) && door.who().can("postage_services", "update") && door.van() !== null && (vanRuns(door.facts().addOns) || services.some((s) => s["own_van"] === true));
}

const NEW_ROW: VanService = { id: null, name: "", area: "", price: null, byWeight: false, offered: true };
const PRICE = /^\d{1,7}(?:\.\d{1,2})?$/;

/** The van's deliveries: what the checkout calls each, where it goes, what it costs, and the days it drives. */
export function VanPanel() {
  const t = useT();
  const { locale } = useI18n();
  const { door } = useEnv();
  const data = useData();
  const [rows, setRows] = useState<VanService[] | null>(null);
  const [adding, setAdding] = useState(false);
  const [failed, setFailed] = useState(false);
  const [round, setRound] = useState(0);
  const van = door.van();
  const shown = vanSetUpShown(door, data.services);
  useEffect(() => {
    if (!shown || van === null) return;
    let live = true;
    void van.rows().then(
      (read) => {
        if (!live) return;
        setRows(read);
        setFailed(false);
      },
      () => live && setFailed(true),
    );
    return () => {
      live = false;
    };
    // Read when the panel opens and after each save.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shown, round]);
  if (!shown || van === null) return null;
  const facts = door.facts();
  const on = vanRuns(facts.addOns);
  const week = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
  const days = new Intl.ListFormat(locale, { type: "conjunction" }).format(week.flatMap((day, i) => (facts.vanDays.includes(day) ? [weekdayName(i, locale)] : [])));
  const saved = () => {
    setAdding(false);
    setRound((n) => n + 1);
  };
  return (
    <section className="st-panel st-panel--pad st-settings st-van" aria-labelledby="st-van-setup">
      <h2 className="st-panel-title" id="st-van-setup">
        {t("studio.van.title")}
      </h2>
      <p className="st-small">{t(on ? "studio.van.setUp" : "studio.van.setUpOff")}</p>
      <p className="st-small">
        {t("studio.van.days", { days })} {t("studio.van.daysWhere")}
      </p>
      {failed && <p className="st-error">{t("studio.van.notRead")}</p>}
      {rows?.map((row) => <VanServiceForm key={`${String(row.id)}-${String(round)}`} service={row} van={van} onSaved={saved} />)}
      {adding && <VanServiceForm service={{ ...NEW_ROW, name: t("studio.van.newName") }} van={van} onSaved={saved} />}
      {rows !== null && !adding && on && (
        <div className="st-actions">
          <button type="button" className="st-btn" onClick={() => setAdding(true)}>
            <Plus size={15} aria-hidden="true" />
            {t(rows.length === 0 ? "studio.van.add" : "studio.van.addAnother")}
          </button>
        </div>
      )}
    </section>
  );
}

function VanServiceForm({ service, van, onSaved }: { service: VanService; van: VanDoor; onSaved: () => void }) {
  const t = useT();
  const { door } = useEnv();
  const { busy, run } = useRun();
  const id = useId();
  const [name, setName] = useState(service.name);
  const [area, setArea] = useState(service.area);
  const [price, setPrice] = useState(service.price ?? "");
  const [offered, setOffered] = useState(service.offered);
  const [tried, setTried] = useState(false);
  const amount = price.trim().replace(",", ".");
  const noName = name.trim() === "";
  const badPrice = !service.byWeight && !PRICE.test(amount);
  const save = () => {
    setTried(true);
    if (noName || badPrice) return;
    void run(async () => {
      await van.save({ ...service, name: name.trim(), area, price: service.byWeight ? null : amount, offered });
      return t("studio.settings.saved");
    }).then((went) => {
      if (went) onSaved();
    });
  };
  return (
    <div className="st-van-service" role="group" aria-label={service.name}>
      <div className="st-van-fields">
        <label className="st-field">
          <span className="st-label">{t("studio.van.field.name")}</span>
          <input className="st-input" dir="auto" maxLength={80} value={name} aria-invalid={tried && noName} aria-describedby={tried && noName ? `${id}-name` : undefined} onChange={(e) => setName(e.target.value)} />
          {tried && noName && (
            <span className="st-error" id={`${id}-name`}>
              {t("studio.address.missing")}
            </span>
          )}
        </label>
        <label className="st-field">
          <span className="st-label">{t("studio.van.field.price", { currency: door.facts().currency })}</span>
          <input className="st-input st-input--mono" dir="ltr" inputMode="decimal" disabled={service.byWeight} value={service.byWeight ? "" : price} aria-invalid={tried && badPrice} aria-describedby={`${id}-price`} onChange={(e) => setPrice(e.target.value)} />
          <span className={tried && badPrice ? "st-error" : "st-small"} id={`${id}-price`}>
            {service.byWeight ? t("studio.van.byWeight") : tried && badPrice ? t("studio.van.badPrice") : ""}
          </span>
        </label>
      </div>
      <label className="st-field">
        <span className="st-label">{t("studio.van.field.area")}</span>
        <input className="st-input st-input--mono" dir="auto" maxLength={400} value={area} aria-describedby={`${id}-area`} onChange={(e) => setArea(e.target.value)} />
        <span className="st-small" id={`${id}-area`}>
          {t("studio.van.field.areaLine")}
        </span>
      </label>
      <button type="button" role="switch" aria-checked={offered} className="st-switch" onClick={() => setOffered(!offered)}>
        <span className="st-switch-track">
          <span className="st-switch-knob" />
        </span>
        <span className="st-switch-text">
          <span className="st-switch-label">{t("studio.van.offer")}</span>
        </span>
      </button>
      <div className="st-actions">
        <button type="button" className="st-btn st-btn--accent" disabled={busy} onClick={save}>
          {t("studio.van.save")}
        </button>
      </div>
    </div>
  );
}

/** Whether an order's place in the lists is the van's day and not the day it is posted: it is ready, and the van takes it. */
export const waitsForVan = (order: Row | undefined, addOns: readonly string[]): boolean => order !== undefined && order["status"] === "ready" && goesWithVan(order, addOns);
