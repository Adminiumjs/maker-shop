/**
 * THE LEGAL TEXTS AS ADMINIUM KEEPS THEM (0.3.86), read by the shop and the
 * studio.
 *
 * From Maker Shop 0.2.13 an install's legal notice, privacy notice, terms and
 * withdrawal information live in Adminium (Studio › Legal texts), numbered and
 * locked per install. The install's own config says so:
 *
 *   `surface-config.json` → "legal": { "scope", "version", "legalVersion": { "orders": "legal_version" } }
 *
 * One customer build serves every install of the app on a server, an install
 * not yet updated among them, so the shop never decides from its own version:
 *   - with `legal` in the config, the shop reads the texts from Adminium's
 *     public legal read (open on every surface) and, where `legalVersion`
 *     names the orders' column, sends the number it showed with the order;
 *   - without it (an install still on 0.2.12), or while Adminium has none
 *     published yet, the shop reads the studio's own versions and settings as
 *     it always did, and names the studio's version on the order only where
 *     the install takes no Adminium version.
 *
 * The texts are a small Markdown, drawn as text (`parse` in legal-kit), never
 * as HTML.
 */
import { LEGAL_TEXTS, type LegalText } from "./versions.ts";

/** What an install's config says of its legal texts (`legal`), or null for an install whose app keeps none with Adminium. */
export interface ServedLegal {
  /** Whose texts these are: the install. */
  scope: string;
  /** The newest published number, null before the first. */
  version: number | null;
  /** Where a create sends the number it showed, by table ref (`surface-config.json`) or by the key's ref (`/public/config`). */
  legalVersion?: Record<string, string>;
}

const REF = /^[a-z][a-z0-9_]{0,62}$/;

/** The config's `legal` entry, checked; null for none, or one the shop cannot read (it then reads its own texts). */
export function servedLegalOf(value: unknown): ServedLegal | null {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return null;
  const { scope, version, legalVersion } = value as Record<string, unknown>;
  if (typeof scope !== "string" || scope === "") return null;
  const number = typeof version === "number" && Number.isInteger(version) && version > 0 ? version : null;
  const columns: Record<string, string> = {};
  if (legalVersion !== null && typeof legalVersion === "object" && !Array.isArray(legalVersion)) {
    for (const [ref, column] of Object.entries(legalVersion as Record<string, unknown>)) if (REF.test(ref) && typeof column === "string" && REF.test(column)) columns[ref] = column;
  }
  return { scope, version: number, ...(Object.keys(columns).length === 0 ? {} : { legalVersion: columns }) };
}

/** One published version, as Adminium's public legal read answers it. */
export interface PublishedSet {
  version: number;
  publishedAt: string | null;
  texts: Partial<Record<LegalText, string>>;
}

/** Adminium's answer read strictly: null where nothing is published (or the answer is not one). */
export function publishedSetOf(body: unknown): PublishedSet | null {
  const data = (body as { data?: unknown } | null)?.data;
  if (data === null || typeof data !== "object") return null;
  const { version, publishedAt, texts } = data as Record<string, unknown>;
  if (typeof version !== "number" || !Number.isInteger(version) || version < 1) return null;
  const out: Partial<Record<LegalText, string>> = {};
  if (texts !== null && typeof texts === "object") {
    for (const kind of LEGAL_TEXTS) {
      const body = (texts as Record<string, { body?: unknown } | undefined>)[kind]?.body;
      if (typeof body === "string" && body.trim() !== "") out[kind] = body;
    }
  }
  return { version, publishedAt: typeof publishedAt === "string" ? publishedAt : null, texts: out };
}

/** How the shop and the studio reach Adminium's public legal read: its address and the key the shop speaks with. */
export interface LegalReader {
  baseUrl: string;
  publishableKey: string;
  fetch?: typeof fetch;
}

/** One version (`number`), or the newest (none given); null where there is none, or it cannot be read. */
export async function readPublished(reader: LegalReader, number?: number): Promise<PublishedSet | null> {
  const base = reader.baseUrl.replace(/\/+$/, "");
  const path = number === undefined ? "/api/v1/public/legal" : `/api/v1/public/legal/versions/${String(number)}`;
  const res = await (reader.fetch ?? fetch)(`${base}${path}`, { headers: { authorization: `Bearer ${reader.publishableKey}`, accept: "application/json" }, cache: "no-store" });
  if (!res.ok) {
    if (res.status === 404) return null;
    throw new Error(`the legal texts answered ${String(res.status)}`);
  }
  return publishedSetOf(await res.json());
}

/** How far back the shop reads to say when each text last changed. */
export const READ_BACK = 12;

/**
 * The install's published versions as the shop's rows (`legal_versions`' shape), newest first: the newest, and the
 * ones before it while one of its texts is still the same (to say when each last changed), at most `READ_BACK`.
 * Empty while nothing is published. Each row's id says it is Adminium's (`adminium:<number>`).
 */
export async function publishedRows(reader: LegalReader): Promise<Record<string, unknown>[]> {
  const newest = await readPublished(reader);
  if (newest === null) return [];
  const rowOf = (set: PublishedSet) => ({ id: `${ADMINIUM_ID}${String(set.version)}`, version: set.version, published_at: set.publishedAt, ...Object.fromEntries(LEGAL_TEXTS.map((kind) => [kind, set.texts[kind] ?? null])) });
  const rows = [rowOf(newest)];
  const same = (a: PublishedSet, kind: LegalText) => (a.texts[kind] ?? "").trim() === (newest.texts[kind] ?? "").trim();
  let open = LEGAL_TEXTS.filter((kind) => (newest.texts[kind] ?? "") !== "");
  for (let n = newest.version - 1; n >= 1 && open.length > 0 && rows.length <= READ_BACK; n -= 1) {
    const older = await readPublished(reader, n).catch(() => null);
    if (older === null) break;
    rows.push(rowOf(older));
    open = open.filter((kind) => same(older, kind));
  }
  return rows;
}

/** The id prefix of a version Adminium keeps, as the shop's rows carry it. */
export const ADMINIUM_ID = "adminium:";

/** Whether a version's id is one Adminium keeps (and not the studio's own `legal_versions` row). */
export const isAdminiumVersion = (id: unknown): boolean => typeof id === "string" && id.startsWith(ADMINIUM_ID);
