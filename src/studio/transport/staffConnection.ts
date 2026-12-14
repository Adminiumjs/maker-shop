/**
 * The staff config this page's install is served (`surface-config.json`),
 * read with the kit. `null` is a complete answer: an unbound surface and an
 * older Adminium both give it, and it never blocks boot on its own.
 */
import { loadStaffConfig as loadServed, type StaffConfig } from "@adminiumjs/app-kit/staff";

import { setServedWords } from "../../i18n/served.ts";
import { HOSTED, SURFACE_SIDE } from "../../surface.ts";

export { withInstall } from "@adminiumjs/app-kit/staff";
export type { StaffAccess, StaffAddOn, StaffConfig, StaffKit, StaffPayments, TableAction } from "@adminiumjs/app-kit/staff";

/** What the document says beside the config: the words people changed and the server's own languages. */
export function onStaffDocument(doc: Record<string, unknown>): void {
  setServedWords(doc, "staff");
}

export interface StaffConfigOptions {
  /** Whether this is a hosted staff build; the build's own answer when not given. */
  hostedStaff?: boolean;
  /** The base to ask at exactly (a test names it); otherwise the page's own install. */
  base?: string;
  pathname?: string;
  fetchImpl?: typeof fetch;
}

/**
 * The staff config, asked at this install's own mount (`pathname`), so a later
 * install never reads the first one's. A base a caller names is asked as it is.
 */
export async function loadStaffConfig(opts: StaffConfigOptions = {}): Promise<StaffConfig | null> {
  // Outside a hosted staff build there is nothing to ask, and no page to read a path from.
  if (!(opts.hostedStaff ?? (HOSTED && SURFACE_SIDE === "staff"))) return null;
  return loadServed({
    hosted: true,
    base: opts.base ?? import.meta.env.BASE_URL,
    pathname: opts.base !== undefined ? null : (opts.pathname ?? location.pathname),
    ...(opts.fetchImpl === undefined ? {} : { fetch: opts.fetchImpl }),
    onDocument: onStaffDocument,
  });
}
