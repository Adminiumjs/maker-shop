/**
 * One block on "Your order": where the studio's own van is with it. Before the order is made it says who brings it;
 * from then on, what Deliveries last said of its stop. The delivery's own page is in the mail Deliveries sent.
 */
import { CalendarDays, Check, Navigation, Truck, Undo2, X } from "lucide-react";
import type { ReactNode } from "react";

import { useI18n } from "../../i18n/index.tsx";
import { HOW, howOf, roundDay, STAGES, stageOf, vanDay, vanState, type VanState } from "../../van.ts";
import { dayIn, useAfter } from "../after.ts";
import { dayShort, timeIn } from "../format.ts";
import { Mono } from "../parts.tsx";
import type { Row } from "../port.ts";
import { useShop } from "../store.ts";
import { rich } from "../words.tsx";

const PLAIN_DAY = /^\d{4}-\d{2}-\d{2}$/;

export function VanLine({ order, service }: { order: Row; service: string }) {
  const { t, locale } = useI18n();
  const zone = useShop((s) => s.config.timezone);
  // Until the page knows today, no day counts as gone by.
  const now = useAfter((s) => s.extras.today) ?? "";
  const day = (value: unknown) => {
    if (value === null || value === undefined || value === "") return "";
    const at = String(value);
    return dayShort(PLAIN_DAY.test(at) ? at : dayIn(new Date(at), zone), locale);
  };
  const time = (value: unknown) => timeIn(value, zone, locale);
  if (String(order["status"] ?? "") === "cancelled") return null;

  const from = time(order["window_from"]);
  const to = time(order["window_to"]);
  const window = from === "" || to === "" ? "" : `${from}–${to}`;
  const dayOf = roundDay(order, now);
  const when = [day(dayOf), window].filter(Boolean).join(", ");
  const comes =
    dayOf === null ? null : dayOf === now ? (window === "" ? t("van.today") : rich(t, "van.todayAt", { window: <Mono>{window}</Mono> })) : rich(t, "van.setFor", { when: <Mono>{when}</Mono> });
  const at = <Mono>{time(order["delivered_at"])}</Mono>;
  const how = howOf(order);
  const likely = vanDay(order);

  // Marked posted by hand with nothing (or a stop taken back) heard: it is with its customer, and nobody noted how.
  const byHand = order["status"] === "posted" && [null, STAGES.stopped].includes(stageOf(order) as never);
  const state: VanState | "made" | "hand" = byHand ? "hand" : (vanState(order, now) ?? "made");
  let icon: ReactNode;
  let head: ReactNode;
  let sub: ReactNode = null;
  switch (state) {
    case "made":
      icon = <Truck size={18} className="sh-flip" />;
      head = service === "" ? t("van.label") : service;
      sub = likely === null ? t("van.brings") : rich(t, "van.brings.likely", { day: <Mono>{day(likely)}</Mono> });
      break;
    case "waits":
      icon = <CalendarDays size={18} />;
      head = t("van.waits");
      // The likely day goes by with the round that did not happen: said only while it is still to come.
      sub = likely === null || likely < now ? t("van.waits.sub") : rich(t, "van.waits.likely", { day: <Mono>{day(likely)}</Mono> });
      break;
    case "set":
      icon = <CalendarDays size={18} />;
      head = t("van.set");
      sub = <Mono>{when}</Mono>;
      break;
    case "van":
      icon = <Truck size={18} className="sh-flip" />;
      head = t("van.onVan");
      sub = comes;
      break;
    case "way":
      icon = <Navigation size={18} />;
      head = t("van.onWay");
      sub = comes;
      break;
    case "delivered":
      icon = <Check size={18} />;
      head = rich(t, "van.delivered", { time: <Mono>{[day(order["delivered_at"]), time(order["delivered_at"])].filter(Boolean).join(", ")}</Mono> });
      sub =
        how === HOW.part
          ? t("van.part")
          : how === HOW.neighbour
            ? t("van.neighbour")
            : how === HOW.left
              ? t("van.left")
              : how === HOW.counter
                ? t("van.counter")
                : how === HOW.door
                  ? t("van.door")
                  : null;
      break;
    case "hand":
      icon = <Check size={18} />;
      head = rich(t, "van.handed", { day: <Mono>{day(order["posted_at"])}</Mono> });
      break;
    case "failed": {
      const again = order["again_on"] === null || order["again_on"] === undefined || String(order["again_on"]).slice(0, 10) < now ? null : order["again_on"];
      icon = <X size={18} />;
      head = how === HOW.nobody ? rich(t, "van.missed", { time: at }) : t("van.failed");
      sub = again === null ? t("van.failed.sub") : rich(t, "van.again", { day: <Mono>{day(again)}</Mono> });
      break;
    }
    default:
      icon = <Undo2 size={18} className="sh-flip" />;
      head = t("van.stopped");
      sub = t("van.stopped.sub");
  }
  return (
    <section aria-label={t("van.label")} className="sa-ship sa-van">
      <span className="sa-van-icon" aria-hidden="true">
        {icon}
      </span>
      <div className="sa-col">
        {state !== "made" && <span className="sa-faint">{t("van.label")}</span>}
        <span className="sa-strong">{head}</span>
        {sub !== null && <span className="sa-subtle">{sub}</span>}
        {["set", "van", "way"].includes(state) && order["email"] != null && order["email"] !== "" && <span className="sa-faint">{t("van.inMail")}</span>}
      </div>
    </section>
  );
}
