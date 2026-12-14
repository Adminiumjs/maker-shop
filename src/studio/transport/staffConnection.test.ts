/**
 * The studio's staff config, through the kit: the wrapper asks only in a
 * hosted staff build, at the base a caller names or at this install's own
 * mount, and hands the served words to the app's reader. The parsing is the
 * kit's, and tested there.
 */
import { configBase, createSessionTransport, INSTALL_HEADER } from "@adminiumjs/app-kit/staff";
import { describe, expect, it, vi } from "vitest";

import { loadStaffConfig, withInstall } from "./staffConnection.ts";

const ok = (doc: unknown) =>
  vi.fn(async () => new Response(JSON.stringify(doc), { status: 200, headers: { "content-type": "application/json" } })) as unknown as typeof fetch;

describe("loadStaffConfig", () => {
  it("is null outside a hosted staff build, and asks nothing", async () => {
    const fetchImpl = ok({});
    expect(await loadStaffConfig({ hostedStaff: false, fetchImpl })).toBeNull();
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("asks at the base a caller names, exactly", async () => {
    const fetchImpl = ok({ connectionId: "con_42", tables: { orders: "maker_orders" } });
    const cfg = await loadStaffConfig({ hostedStaff: true, base: "/apps/maker/staff/", fetchImpl });
    expect(cfg?.connectionId).toBe("con_42");
    expect(String(vi.mocked(fetchImpl).mock.calls[0]![0])).toBe("/apps/maker/staff/surface-config.json");
  });

  it("asks at this install's own mount when the page's path names a later one", async () => {
    const fetchImpl = ok({ connectionId: "db-2" });
    await loadStaffConfig({ hostedStaff: true, pathname: "/apps/maker/kiln/staff/orders", fetchImpl });
    // Under vitest the baked base is `/`, which the kit keeps as it is.
    expect(String(vi.mocked(fetchImpl).mock.calls[0]![0])).toBe(`${configBase(import.meta.env.BASE_URL, "/apps/maker/kiln/staff/orders")}surface-config.json`);
  });
});

describe("one app installed on two databases", () => {
  /** Adminium as two installs answer it: the bare one on db-1, `kiln` on db-2, each with its own add-ons. */
  const served: Record<string, unknown> = {
    "/apps/maker/staff/surface-config.json": { connectionId: "db-1", installId: "inst-1", csrfToken: "tok-1", addOns: { "holiday-calendars": { version: "1.0.0", settings: {} } } },
    "/apps/maker/kiln/staff/surface-config.json": { connectionId: "db-2", installId: "inst-2", csrfToken: "tok-2", addOns: {} },
  };
  const adminium = (calls: { url: string; headers: Record<string, string> }[]) =>
    (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      calls.push({ url, headers: { ...(init?.headers as Record<string, string> | undefined) } });
      const doc = served[url] ?? { data: [] };
      return new Response(JSON.stringify(doc), { status: 200, headers: { "content-type": "application/json" } });
    }) as typeof fetch;

  it("reads the second install's own config, and every call it makes says that install", async () => {
    const calls: { url: string; headers: Record<string, string> }[] = [];
    const base = configBase("/apps/maker/staff/", "/apps/maker/kiln/staff/orders");
    expect(base).toBe("/apps/maker/kiln/staff/");
    const cfg = (await loadStaffConfig({ hostedStaff: true, base, fetchImpl: adminium(calls) }))!;
    expect(cfg.installId).toBe("inst-2");
    expect(cfg.connectionId).toBe("db-2");
    // Its add-ons are its own: the first install's are not listed here.
    expect(cfg.addOns).toEqual({});

    calls.length = 0;
    const t = createSessionTransport({ tableOfRef: {}, connectionId: cfg.connectionId ?? undefined, installId: cfg.installId, staff: { csrfToken: cfg.csrfToken }, fetchImpl: adminium(calls) });
    await t.get("/api/v1/data/db-2/maker_orders");
    await t.mutate("/api/v1/add-ons/holiday-calendars", "PATCH", { attachedTo: "maker", enabled: false });
    // And round the transport: a file's bytes, a panel's code.
    await withInstall(adminium(calls), cfg.installId)("/api/v1/files?filename=a.pdf", { method: "POST", headers: new Headers({ "x-adminium-csrf": "tok-2" }) });
    expect(calls).toHaveLength(3);
    for (const call of calls) expect(call.headers[INSTALL_HEADER]).toBe("inst-2");
    expect(calls[2]!.headers["x-adminium-csrf"]).toBe("tok-2");
  });

  it("the first install's config names the first install", async () => {
    const cfg = (await loadStaffConfig({ hostedStaff: true, base: configBase("/apps/maker/staff/", "/apps/maker/staff/"), fetchImpl: adminium([]) }))!;
    expect(cfg.installId).toBe("inst-1");
    expect(Object.keys(cfg.addOns)).toEqual(["holiday-calendars"]);
  });
});
