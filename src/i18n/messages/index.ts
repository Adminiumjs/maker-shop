/**
 * The message registry.
 *
 * The app's strings are split across area modules under `../strings/` so they
 * can be authored without one enormous file. This module is the only place that
 * knows they are separate: it flattens them into one bundle per locale, which
 * is what the runtime looks keys up in.
 *
 * Keys must be unique across areas — a later area silently wins a collision —
 * so they are namespaced (`shop.*`, `studio.*`, `bench.*`, `after.*`, `pay.*`).
 *
 * PARITY IS A COMPILE ERROR, NOT A RUNTIME FALLBACK. The `Area<>` type below
 * takes English as the source of truth and requires all seven other locales to
 * carry a string for every one of its keys. A missing translation therefore
 * fails `tsc -b` in this repo rather than rendering an English sentence inside
 * an Arabic page, which is the failure mode nobody notices until a reader
 * complains.
 */
import type { Translated } from "../untranslated.ts";
import { LOCALE_TAGS, type LocaleTag } from "../locales.ts";
import { after } from "../strings/after.ts";
import { bench } from "../strings/bench.ts";
import { chrome } from "../strings/chrome.ts";
import { shop } from "../strings/shop.ts";
import { studio } from "../strings/studio.ts";
import { making } from "../strings/making.ts";
import { pay } from "../strings/pay.ts";
import { ship } from "../strings/ship.ts";
import { legal } from "../strings/legal.ts";
import { look } from "../strings/look.ts";
import { gate } from "../strings/gate.ts";

type Area<EN extends Record<string, string>> = { "en-US": EN } & Record<
  Exclude<LocaleTag, "en-US">,
  Translated<EN>
>;

const AREAS: [
  Area<(typeof chrome)["en-US"]>,
  Area<(typeof bench)["en-US"]>,
  Area<(typeof shop)["en-US"]>,
  Area<(typeof studio)["en-US"]>,
  Area<(typeof making)["en-US"]>,
  Area<(typeof after)["en-US"]>,
  Area<(typeof pay)["en-US"]>,
  Area<(typeof ship)["en-US"]>,
  // B0: the legal duties' words, on the shop and the studio's screens.
  Area<(typeof legal)["en-US"]>,
  // The shop's look as its owner sets it: the studio's Look screen and the shop's preview band.
  Area<(typeof look)["en-US"]>,
  // A customer surface's gate: closed, sign in, not invited.
  Area<(typeof gate)["en-US"]>,
] = [chrome, bench, shop, studio, making, after, pay, ship, legal, look, gate];

export const MESSAGES = Object.fromEntries(
  LOCALE_TAGS.map((t) => [t, Object.assign({}, ...AREAS.map((a) => a[t] ?? {}))]),
) as Record<LocaleTag, Record<string, string>>;

/** Keys are typed off English — the source of truth — so a typo is a compile error. */
export type MessageKey =
  | keyof (typeof chrome)["en-US"]
  | keyof (typeof bench)["en-US"]
  | keyof (typeof shop)["en-US"]
  | keyof (typeof studio)["en-US"]
  | keyof (typeof making)["en-US"]
  | keyof (typeof after)["en-US"]
  | keyof (typeof pay)["en-US"]
  | keyof (typeof ship)["en-US"]
  | keyof (typeof legal)["en-US"]
  | keyof (typeof look)["en-US"]
  | keyof (typeof gate)["en-US"];
