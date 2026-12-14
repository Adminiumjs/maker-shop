import { adminiumApp } from "@adminiumjs/app-kit/vite";
import { defineConfig, type UserConfig } from "vite";
import type { InlineConfig } from "vitest/node";
import react from "@vitejs/plugin-react";

import { CARD_MESSAGES, DEMO_CARD } from "./src/demo/card.ts";
import { MESSAGES } from "./src/i18n/messages/index.ts";
import { APP_KEY, APP_LABEL_KEY, SURFACE_NAV } from "./src/surface-nav.ts";

/*
 * Vite's config type plus the block vitest reads out of the same file. Vitest
 * carries its own Vite, so its `test` key is typed here rather than through its
 * augmentation of that copy, which would make `tsc -b` refuse the React plugin
 * (a `PluginOption` from one Vite is not one from the other).
 */
type ViteWithVitest = UserConfig & { test: InlineConfig };

/** The studio's own flags beside the kit's three: the shop's order and design keys (blanked in a hosted build). */
const APP_FLAGS = ["VITE_ADMINIUM_ORDER_KEY", "VITE_ADMINIUM_DESIGN_KEY"];

// https://vite.dev/config/
// `base` defaults to "/" (root deploy). The `build:demo` script overrides it
// with --base=/demo/maker-shop/app/, where the website frames the demo.
const config: ViteWithVitest = {
  plugins: [
    react(),
    /*
     * The kit's plugin. Every build flag is defined, always, so `SURFACE_SIDE`
     * and the rest in `src/surface.ts` fold in every build, and the studio's
     * two keys with them; a hosted build takes no address and no key from the
     * machine that built it (Adminium tells the page those). No dev proxy: the
     * studio and the shop each run on their own. `surface.json` beside a
     * surface build's index, from the same nav the app routes with, and
     * `demo.json` beside the demo build only, for the website's card.
     */
    adminiumApp({
      flags: APP_FLAGS,
      proxy: false,
      emit: {
        surface: { appKey: APP_KEY, appLabelKey: APP_LABEL_KEY, nav: SURFACE_NAV, messages: MESSAGES },
        demo: { ...DEMO_CARD, messages: CARD_MESSAGES },
      },
    }),
  ],
  /*
   * How long a suite may take, here rather than as a flag on the command
   * line, so `npm test` as the README gives it is the run CI makes. The
   * screens' render suites draw whole pages in jsdom and the demo's bundle
   * check builds four bundles, so vitest's 5 s default is not enough; a hung
   * test still fails the run instead of holding it. `src/sources.test.ts`
   * checks the line is still here.
   */
  test: {
    testTimeout: 60_000,
    hookTimeout: 60_000,
  },
  build: {
    rollupOptions: {
      output: {
        /*
         * Two vendor chunks. React barely changes between releases and the icon
         * set is the biggest dependency, so splitting them keeps the app chunk
         * under Rollup's 500 kB warning and lets a browser reuse both across
         * deploys.
         */
        manualChunks(id) {
          if (/node_modules\/(react|react-dom|scheduler)\//.test(id)) return "react";
          if (id.includes("node_modules/lucide-react")) return "icons";
          /*
           * The vendored Customiser's editor in a chunk of its own: it is
           * another repo's code, reviewed there, and `builtOutput.test.ts`
           * tells it from this app's by the chunk's provenance, which a chunk
           * that mixed the two would not have. Its 3D preview (`stage3d.js`)
           * is left to the editor's own `import()`, so it still loads only
           * when a shopper turns the piece round.
           */
          if (id.endsWith("/vendor/customiser/index.js")) return "customiser";
          /*
           * The visit banner's drawn parts (Adminium 0.3.98) in a chunk of
           * their own: the kit loads them only once the server asks or tells
           * the visitor something, so they stay lazy, out of the kit's chunk
           * every page loads.
           */
          if (/node_modules\/@adminiumjs\/skin-kit\/dist\/visits-(?:drawn|css)\.js$/.test(id)) return "kit-visits";
          /*
           * The skin kit in a chunk of its own, for the same reason: it is the
           * engine's published code (its own words name kinds of screen, such
           * as "free"), and the vocabulary sweep tells it from this app's by
           * the chunk's provenance.
           */
          if (id.includes("node_modules/@adminiumjs/skin-kit")) return "skin-kit";
          return undefined;
        },
      },
    },
  },
};

export default defineConfig(config);
