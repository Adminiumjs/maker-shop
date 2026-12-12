// SPDX-License-Identifier: AGPL-3.0-only
/**
 * THIS APP'S WORDS: WHERE THEY WERE, AND WHICH FILES ARE WHICH SIDE'S.
 *
 * `convert.mjs` reads this. The other scripts here are the same in every app;
 * an app that copies them writes its own of this file.
 */
export default {
  /** `|` plural forms, one per plural category of the language. */
  plural: 'pipe',

  /**
   * The plural categories the app's own runtime wrote each language's `|` forms in before the folder (its
   * `PLURAL_ORDER`): a word moves with every category given the form that runtime showed (`pipe.mjs`).
   */
  pluralOrder: {
    'en-US': ['one', 'other'],
    'de-DE': ['one', 'other'],
    'fr-FR': ['one', 'other'],
    'da-DK': ['one', 'other'],
    'cs-CZ': ['one', 'few', 'other'],
    'zh-CN': ['other'],
    'zh-TW': ['other'],
    'ar-EG': ['zero', 'one', 'two', 'few', 'many', 'other'],
  },

  /**
   * The screens' words before the folder: area modules, every language in one (layout `areas`), in the registry's
   * order. `fromKit` are the keys an area took from `@adminiumjs/legal-kit` (the order button, the checkout's fixed
   * lines and the made-to-design line): they are the kit's, read through it (`src/i18n/kit.ts`), so the folder never
   * holds them.
   */
  screens: {
    layout: 'areas',
    dir: 'src/i18n/strings',
    areas: ['chrome', 'bench', 'shop', 'studio', 'making', 'after', 'pay', 'ship', 'legal', 'look', 'gate'],
    fromKit: ['legal.co.payInvoice', 'legal.madeToDesign', 'legal.co.delivers', 'legal.co.pays', 'legal.co.countries', 'legal.co.payOnline', 'legal.co.points', 'legal.co.total', 'legal.orderButton'],
  },

  /**
   * The manifest's labels before the folder: modules keyed by the English label (layout `english-keyed`). `l()` in
   * `labels.ts` took the first module that had a label, whole (`firstWins`): `words-legal.ts`'s "Reference" was never
   * shown, since `words.ts` has it too.
   */
  manifest: {
    layout: 'english-keyed',
    firstWins: true,
    modules: [
      { file: 'src/manifest/words.ts', name: 'WORDS' },
      { file: 'src/manifest/words-legal.ts', name: 'LEGAL_WORDS' },
      { file: 'src/manifest/words-home.ts', name: 'HOME_WORDS' },
      { file: 'src/manifest/words-theme.ts', name: 'THEME_WORDS' },
    ],
  },

  /**
   * The source files a key is looked for in, and those that name nothing (tests, the words' own modules, test kits,
   * and the vendored add-ons, whose words are their own).
   */
  scan: { root: 'src', skip: ['src/i18n', 'src/manifest', 'src/testing', 'src/contract', 'src/add-ons/vendor'] },

  /**
   * The files only one side draws. The shop is the customer side, the studio the staff side, and the demo's two
   * halves follow them; every other file (the add-on host, the legal pages' drawing, the theme, the surface's nav)
   * may be drawn by either, so its words are `shared`.
   */
  sides: {
    customer: ['src/shop/', 'src/demo/shop.ts'],
    staff: ['src/studio/', 'src/demo/studio.ts'],
  },

  /**
   * The review ledger before the folder. This app's is a copy ledger (`reviewed-copy.json`, mode `copy`): a
   * fingerprint per key, which a person updates only after reading a changed word in every language. In the folder
   * each language pins its own words (`status.mjs`).
   */
  status: {
    mode: 'copy',
    from: 'src/i18n/reviewed-copy.json',
    note: 'Every word this app shows, pinned per language: a word added, changed or removed fails src/i18n/reviewedCopy.test.ts until somebody has read it in every language and run it with UPDATE_COPY_LEDGER=1. Read for one question above all: does it tell the reader that something costs money, or that more of the product can be had by paying?',
  },

  /**
   * No key is locked. The one sentence Adminium's consent log keeps, the newsletter tick's at checkout, is not one of
   * the app's words: it is the tick's own wording, versioned with it (`src/manifest/people.ts`, `NEWS_TICK`), so no
   * edit can make what a customer saw differ from what they agreed to. The line under it says how to say no later and
   * is not kept with the yes.
   */
  locked: [],
  sensitive: [],
  accessibleNames: [],
};
