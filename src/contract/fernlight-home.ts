/**
 * FERNLIGHT FOR SKIN CONTRACT 1.1: the example skin with the home page's
 * slots, the announcement and a text page drawn, as a studio's own package
 * would add them. Its text page draws on its own pages only: the legal pages
 * are rules screens, where the shop draws its own.
 *
 * `skins/fernlight` stays a 1.0 skin (the kit fits it to 1.1, and the shop
 * draws the new slots in Workshop for it); this is the copy a test makes of
 * it, to prove a 1.1 skin draws the new slots from the props the shop gives.
 * Data and CSS only, as every package is.
 */
type Json = Record<string, unknown>;

/** Each new slot's tree. */
export const HOME_SLOTS: Record<string, Json> = {
  announcement: {
    t: "stack",
    tag: "aside",
    cls: "bar",
    label: "{t.label}",
    on: "accent",
    c: [
      { t: "text", inline: true, text: "{text}" },
      { t: "link", when: "link", cls: "go", to: "{link.to}", text: "{link.label}" },
    ],
  },
  "home.hero": {
    t: "stack",
    tag: "section",
    cls: "hero",
    label: "{title}",
    c: [
      { t: "heading", level: 1, cls: "h", text: "{title}" },
      { t: "text", when: "sub", cls: "sub", text: "{sub}" },
      { t: "text", when: "figure", cls: "fig", text: "{figure.value}" },
      { t: "link", cls: "cta", to: "{cta.to}", text: "{cta.label}" },
      { t: "image", when: "picture", cls: "pic", src: "{picture}" },
    ],
  },
  "home.categories": {
    t: "stack",
    tag: "section",
    cls: "cats",
    label: "{t.title}",
    c: [
      { t: "heading", level: 2, cls: "h", text: "{t.title}" },
      {
        t: "grid",
        cls: "grid",
        each: "items",
        as: "c",
        item: {
          t: "link",
          cls: "cat",
          to: "{c.to}",
          c: [
            { t: "image", when: "c.picture", cls: "pic", src: "{c.picture}" },
            { t: "text", inline: true, cls: "nm", text: "{c.name}" },
          ],
        },
      },
    ],
  },
  "page.text": {
    t: "stack",
    tag: "article",
    cls: "doc",
    label: "{title}",
    c: [
      { t: "heading", level: 1, cls: "h", text: "{title}" },
      { t: "text", when: "changed", cls: "ch", parts: [{ text: "{t.changed} " }, { text: "{changed}", mono: true }] },
      { t: "host", name: "print" },
      { t: "text", when: "!sections", cls: "none", text: "{t.notWritten}" },
      {
        t: "stack",
        cls: "parts",
        each: "sections",
        as: "s",
        item: {
          t: "stack",
          tag: "section",
          cls: "part",
          c: [
            { t: "heading", level: 2, when: "s.heading", id: "{s.id}", cls: "ph", text: "{s.heading}" },
            { t: "text", cls: "pt", text: "{s.paragraphs}" },
          ],
        },
      },
    ],
  },
  "home.featured": {
    t: "stack",
    tag: "section",
    cls: "feat",
    label: "{t.title}",
    c: [
      { t: "heading", level: 2, cls: "h", text: "{t.title}" },
      { t: "grid", cls: "cards", each: "items", item: "@product.card" },
      { t: "link", cls: "all", to: "{seeAll.to}", text: "{seeAll.label}" },
    ],
  },
  "home.benefits": {
    t: "grid",
    tag: "section",
    cls: "ben",
    label: "{t.title}",
    each: "items",
    as: "b",
    item: {
      t: "stack",
      cls: "one",
      c: [
        { t: "text", when: "b.figure", cls: "fig", text: "{b.figure.value}" },
        { t: "heading", level: 3, cls: "lb", text: "{b.label}" },
        { t: "text", cls: "tx", text: "{b.text}" },
      ],
    },
  },
  "home.story": {
    t: "stack",
    tag: "section",
    cls: "story",
    label: "{title}",
    c: [
      { t: "image", when: "picture", cls: "pic", src: "{picture}" },
      { t: "heading", level: 2, cls: "h", text: "{title}" },
      { t: "text", cls: "tx", text: "{text}" },
      { t: "link", cls: "go", to: "{more.to}", text: "{more.label}" },
    ],
  },
};

/** Each new slot's CSS, by the file it ships in. */
export const HOME_CSS: Record<string, { slot: string; css: string }> = {
  "css/announcement.css": {
    slot: "announcement",
    css: ".bar{background-color:var(--accent);color:var(--accent-fg);padding-block:8px;padding-inline:16px;display:flex;justify-content:center;flex-wrap:wrap;gap:12px;font-size:14px}\n.go{color:var(--accent-fg);text-decoration:underline}\n",
  },
  "css/home-hero.css": {
    slot: "home.hero",
    css: ".hero{display:grid;gap:16px;padding-block:24px}\n.h{margin:0;font-family:var(--font-display);font-size:48px;line-height:1.05;color:var(--fg)}\n.sub{margin:0;color:var(--fg-muted)}\n.fig{color:var(--accent)}\n.cta{background-color:var(--accent);color:var(--accent-fg);padding-block:12px;padding-inline:20px;border-radius:999px;justify-self:start}\n.pic{inline-size:100%;border-radius:20px}\n",
  },
  "css/home-categories.css": {
    slot: "home.categories",
    css: ".cats{display:flex;flex-direction:column;gap:16px}\n.h{margin:0;font-family:var(--font-display);font-size:32px;color:var(--fg)}\n.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:12px}\n.cat{display:flex;flex-direction:column;gap:8px;color:var(--fg)}\n.pic{inline-size:100%;border-radius:12px}\n.nm{font-weight:700}\n",
  },
  "css/page-text.css": {
    slot: "page.text",
    css: ".doc{display:flex;flex-direction:column;gap:16px;max-inline-size:760px}\n.h{margin:0;font-family:var(--font-display);font-size:40px;color:var(--fg)}\n.ch{color:var(--fg-muted)}\n.parts{display:flex;flex-direction:column;gap:20px}\n.ph{margin:0;font-size:20px}\n.pt{color:var(--fg)}\n",
  },
  "css/home-featured.css": {
    slot: "home.featured",
    css: ".feat{display:flex;flex-direction:column;gap:16px}\n.h{margin:0;font-family:var(--font-display);font-size:32px;color:var(--fg)}\n.cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:16px}\n.all{color:var(--accent)}\n",
  },
  "css/home-benefits.css": {
    slot: "home.benefits",
    css: ".ben{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px}\n.one{background-color:var(--surface);color:var(--fg);padding:16px;border-radius:16px}\n.fig{font-size:28px;color:var(--accent)}\n.lb{margin:0;font-size:16px}\n.tx{margin:0;color:var(--fg-muted)}\n",
  },
  "css/home-story.css": {
    slot: "home.story",
    css: ".story{display:grid;gap:12px;background-color:var(--surface);color:var(--fg);padding:24px;border-radius:20px}\n.h{margin:0;font-family:var(--font-display);font-size:32px}\n.tx{color:var(--fg-muted)}\n.go{color:var(--accent)}\n.pic{inline-size:100%;border-radius:12px}\n",
  },
};

/** Fernlight's `skin.json`, made a 1.1 skin with the new slots and their CSS. */
export function fernlightHome(skin: Json): Json {
  const styles = { ...(skin["styles"] as Record<string, string>) };
  for (const [file, { slot }] of Object.entries(HOME_CSS)) styles[slot] = file;
  return { ...skin, of: { ...(skin["of"] as Json), contract: "1.1" }, slots: { ...(skin["slots"] as Json), ...HOME_SLOTS }, styles };
}

/** Its package manifest, made a 1.1 skin's, listing the new CSS files. */
export function fernlightHomeManifest(manifest: Json): Json {
  const addOn = manifest["addOn"] as Json;
  const skin = addOn["skin"] as Json;
  return { ...manifest, addOn: { ...addOn, skin: { ...skin, of: { ...(skin["of"] as Json), contract: "1.1" }, assets: [...(skin["assets"] as string[]), ...Object.keys(HOME_CSS)] } } };
}
