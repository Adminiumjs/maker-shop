/**
 * The published versions of the legal texts, as the shop and the studio read
 * them (`legal_versions`): each row one version of all four texts, numbered
 * without gaps, locked once written. The newest is what customers see; when
 * one text last changed is the oldest version of the run that ends at the
 * newest with that text unchanged. The drafts are the settings' four columns.
 *
 * Shared by the shop's legal pages and the studio's Legal pages.
 */

/** The four texts, by their columns (on `legal_versions` and, as drafts, on the settings). */
export const LEGAL_TEXTS = ["legal_notice", "terms", "privacy", "withdrawal_info"] as const;
export type LegalText = (typeof LEGAL_TEXTS)[number];

type Row = Readonly<Record<string, unknown>>;

export interface LegalVersion {
  id: string | number;
  version: number;
  texts: Record<LegalText, string | null>;
  /** When Adminium stamped it (ISO), and who published it where the reader may see that. */
  publishedAt: string | null;
  publishedBy: string | null;
}

const textOf = (value: unknown): string | null => (value === null || value === undefined || String(value) === "" ? null : String(value));

/** The rows as versions, newest first; a row without a number (none is ever written so) is left out. */
export function versionsOf(rows: readonly Row[] | null | undefined): LegalVersion[] {
  return (rows ?? [])
    .flatMap((row) => {
      const version = Number(row["version"]);
      if (!Number.isFinite(version) || row["version"] === null || row["version"] === undefined) return [];
      const at = row["published_at"];
      return [
        {
          id: row["id"] as string | number,
          version,
          texts: Object.fromEntries(LEGAL_TEXTS.map((key) => [key, textOf(row[key])])) as Record<LegalText, string | null>,
          publishedAt: at instanceof Date ? at.toISOString() : textOf(at),
          publishedBy: textOf(row["published_by"]),
        },
      ];
    })
    .sort((a, b) => b.version - a.version);
}

/** Two texts are the same when they read the same: line endings and trailing space aside, empty is empty. */
export function sameText(a: string | null | undefined, b: string | null | undefined): boolean {
  const norm = (s: string | null | undefined) => (s ?? "").replace(/\r\n?/g, "\n").replace(/\s+$/, "");
  return norm(a) === norm(b);
}

/** The version whose text a page shows for `key` since it last changed: the oldest of the unchanged run ending at the newest. */
export function lastChanged(versions: readonly LegalVersion[], key: LegalText): LegalVersion | null {
  const newest = versions[0];
  if (newest === undefined) return null;
  let since = newest;
  for (const older of versions.slice(1)) {
    if (!sameText(older.texts[key], newest.texts[key])) break;
    since = older;
  }
  return since;
}

/** Whether a version changed `key` from the one before it (the first version: whether it has the text at all). */
export function changedIn(versions: readonly LegalVersion[], version: LegalVersion, key: LegalText): boolean {
  const before = versions.find((v) => v.version < version.version);
  return before === undefined ? (version.texts[key] ?? "").trim() !== "" : !sameText(before.texts[key], version.texts[key]);
}

/** The drafts (the settings' texts) that differ from the newest version: what publishing would change. */
export function unpublished(settings: Row | null | undefined, versions: readonly LegalVersion[]): LegalText[] {
  if (settings === null || settings === undefined) return [];
  const newest = versions[0];
  return LEGAL_TEXTS.filter((key) => !sameText(textOf(settings[key]), newest?.texts[key] ?? null));
}
