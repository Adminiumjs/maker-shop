// @vitest-environment jsdom
/**
 * TWO SHOPS ON ONE HOST NEVER SHARE A BASKET OR A SESSION.
 *
 * Served for one install at `/apps/maker/<name>/customer/`, every name the
 * shop keeps in the browser carries `@<name>`; on the bare mount, a domain of
 * its own and the demo, the names stay as they always were. A scan holds
 * every module to the one list in `browser-keys.ts`.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import { browserKey, instanceOf, KEYS } from "./browser-keys.ts";

const MOUNT = "/apps/maker/customer/";
const at = (path: string) => window.history.replaceState(null, "", path);

afterEach(() => at("/"));

describe("which install a page is for", () => {
  it("names the install on a shared host, and nothing on the bare mount, a domain, the demo or the studio", () => {
    expect(instanceOf("/apps/maker/birch-row/customer/", MOUNT)).toBe("birch-row");
    expect(instanceOf("/apps/maker/birch-row/customer/piece/coast-wal", MOUNT)).toBe("birch-row");
    expect(instanceOf("/apps/maker/birch-row/customer", MOUNT)).toBe("birch-row");
    expect(instanceOf("/apps/maker/customer/", MOUNT)).toBeNull();
    expect(instanceOf("/apps/maker/customer/piece/coast-wal", MOUNT)).toBeNull();
    expect(instanceOf("/", "/")).toBeNull();
    expect(instanceOf("/demo/maker-shop/app/", "/demo/maker-shop/app/")).toBeNull();
    expect(instanceOf("/apps/maker/birch-row/staff/", "/apps/maker/staff/")).toBeNull();
  });

  it("keeps two installs' names apart, and the bare mount's as they were", () => {
    at("/apps/maker/birch-row/customer/");
    const a = browserKey(KEYS.basket);
    at("/apps/maker/kiln-and-co/customer/");
    const b = browserKey(KEYS.basket);
    at("/apps/maker/customer/");
    expect(a).toBe("maker.shop.basket@birch-row");
    expect(b).toBe("maker.shop.basket@kiln-and-co");
    expect(browserKey(KEYS.basket)).toBe("maker.shop.basket");
  });
});

describe("the shop's own code", () => {
  const SRC = join(__dirname);
  const files = (dir: string): string[] =>
    readdirSync(dir).flatMap((name) => {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) return name === "testing" || name === "demo" || name === "studio" ? [] : files(path);
      return /\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
    });

  it("names a browser key only through browser-keys.ts", () => {
    const literal = new RegExp(Object.values(KEYS).map((k) => k.replace(/\./g, "\\.")).join("|"));
    const stray = files(SRC)
      .filter((f) => !f.endsWith("browser-keys.ts") && !f.endsWith("demoBridge.ts"))
      .filter((f) => literal.test(readFileSync(f, "utf8")))
      .map((f) => relative(SRC, f));
    expect(stray).toEqual([]);
  });
});
