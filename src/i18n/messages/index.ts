/**
 * The message registry: the words this app ships, from `translations/`.
 *
 * The screens' words are in the folder Adminium reads (`translations/<part>/<tag>.json`):
 * `staff` (the studio), `customer` (the shop) and `shared` (both), each key in
 * one part only. This module is the only place that knows they are separate:
 * it puts the three parts of a language together, with the legal kit's lines
 * (`../kit.ts`), which is what the runtime looks keys up in, under the words
 * people changed in Adminium.
 *
 * A word is changed in the folder, never here (see "This app's words" in the
 * README); a new key goes into every language's file of its part, and
 * `npm run words` (the kit's `adminium-app words`) files it where its screen is.
 *
 * PARITY IS A TEST, NOT A RUNTIME FALLBACK. `translations-folder.test.ts` reads
 * the folder as Adminium does and fails on a word one language lacks, so an
 * English sentence never lands inside an Arabic page unnoticed.
 */
import customerAr from "../../../translations/customer/ar-EG.json" with { type: "json" };
import customerCs from "../../../translations/customer/cs-CZ.json" with { type: "json" };
import customerDa from "../../../translations/customer/da-DK.json" with { type: "json" };
import customerDe from "../../../translations/customer/de-DE.json" with { type: "json" };
import customerEn from "../../../translations/customer/en-US.json" with { type: "json" };
import customerFr from "../../../translations/customer/fr-FR.json" with { type: "json" };
import customerZhCn from "../../../translations/customer/zh-CN.json" with { type: "json" };
import customerZhTw from "../../../translations/customer/zh-TW.json" with { type: "json" };
import sharedAr from "../../../translations/shared/ar-EG.json" with { type: "json" };
import sharedCs from "../../../translations/shared/cs-CZ.json" with { type: "json" };
import sharedDa from "../../../translations/shared/da-DK.json" with { type: "json" };
import sharedDe from "../../../translations/shared/de-DE.json" with { type: "json" };
import sharedEn from "../../../translations/shared/en-US.json" with { type: "json" };
import sharedFr from "../../../translations/shared/fr-FR.json" with { type: "json" };
import sharedZhCn from "../../../translations/shared/zh-CN.json" with { type: "json" };
import sharedZhTw from "../../../translations/shared/zh-TW.json" with { type: "json" };
import staffAr from "../../../translations/staff/ar-EG.json" with { type: "json" };
import staffCs from "../../../translations/staff/cs-CZ.json" with { type: "json" };
import staffDa from "../../../translations/staff/da-DK.json" with { type: "json" };
import staffDe from "../../../translations/staff/de-DE.json" with { type: "json" };
import staffEn from "../../../translations/staff/en-US.json" with { type: "json" };
import staffFr from "../../../translations/staff/fr-FR.json" with { type: "json" };
import staffZhCn from "../../../translations/staff/zh-CN.json" with { type: "json" };
import staffZhTw from "../../../translations/staff/zh-TW.json" with { type: "json" };

import folderIndex from "../../../translations/index.json" with { type: "json" };
import type { ShippedTag } from "../locales.ts";
import { kitMessages, type KitKey } from "../kit.ts";

type Words = Readonly<Record<string, string>>;

/** One language's words: the shared part, the shop's and the studio's (no key is in two), and the kit's lines. */
const language = (tag: ShippedTag, shared: Words, customer: Words, staff: Words): Record<string, string> => ({ ...shared, ...customer, ...staff, ...kitMessages(tag) });

/** The words of every language the app ships, by tag. A language the server added has none here: it reads English under its changed words. */
export const MESSAGES: Record<ShippedTag, Record<string, string>> = {
  "en-US": language("en-US", sharedEn, customerEn, staffEn),
  "de-DE": language("de-DE", sharedDe, customerDe, staffDe),
  "fr-FR": language("fr-FR", sharedFr, customerFr, staffFr),
  "da-DK": language("da-DK", sharedDa, customerDa, staffDa),
  "cs-CZ": language("cs-CZ", sharedCs, customerCs, staffCs),
  "ar-EG": language("ar-EG", sharedAr, customerAr, staffAr),
  "zh-CN": language("zh-CN", sharedZhCn, customerZhCn, staffZhCn),
  "zh-TW": language("zh-TW", sharedZhTw, customerZhTw, staffZhTw),
};

/**
 * The keys no changed word replaces in a language the app ships (`translations/index.json`'s `locked`). None today:
 * the one sentence Adminium's consent log keeps, the newsletter tick's, is the tick's own wording
 * (`../../manifest/people.ts`), not a word of the folder.
 */
export const LOCKED: ReadonlySet<string> = new Set<string>(folderIndex.locked);

/** Keys are typed off English — the source of truth — so a typo is a compile error. */
export type MessageKey = keyof typeof sharedEn | keyof typeof customerEn | keyof typeof staffEn | KitKey;
