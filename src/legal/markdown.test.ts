/**
 * THE LEGAL TEXTS' SMALL MARKDOWN AND THEIR PUBLISHED VERSIONS.
 *
 * Headings, paragraphs, lists and links, read into blocks a page draws as
 * text (a `<` typed is a `<` drawn); a link goes out only to a web, e-mail or
 * phone address; a text cut into numbered parts at its headings. And the
 * versions: the newest first, when each text last changed, which versions
 * changed it, which drafts differ from what is published. And the shop's
 * catalogue: the newest version's texts and key, or the settings' own where
 * no version can be read. The Markdown is legal-kit's (`parse`), the same in
 * every app; these hold Maker's use of it.
 */
import { describe, expect, it } from "vitest";

import { catalogueFrom } from "../shop/door.ts";
import { inline, parse, sectionsOf, TOC_FROM, written } from "@adminiumjs/legal-kit";
import { changedIn, lastChanged, sameText, unpublished, versionsOf } from "./versions.ts";

describe("the small Markdown", () => {
  it("reads headings, paragraphs with their line breaks, and lists of both kinds", () => {
    expect(parse("# Making\nEvery piece\nis made to order.\n\n## Delivery\n- Tracked\n- Within two days\n\n1. Ask\n2. Wait")).toEqual([
      { kind: "heading", level: 1, text: "Making" },
      { kind: "para", text: [{ kind: "text", text: "Every piece\nis made to order." }] },
      { kind: "heading", level: 2, text: "Delivery" },
      { kind: "list", ordered: false, items: [[{ kind: "text", text: "Tracked" }], [{ kind: "text", text: "Within two days" }]] },
      { kind: "list", ordered: true, items: [[{ kind: "text", text: "Ask" }], [{ kind: "text", text: "Wait" }]] },
    ]);
  });

  it("keeps what is typed as text: no HTML is ever read from it", () => {
    expect(parse("<b>bold</b> & <script>")).toEqual([{ kind: "para", text: [{ kind: "text", text: "<b>bold</b> & <script>" }] }]);
  });

  it("links only to web, e-mail and phone addresses; any other is written out", () => {
    expect(inline("See [the form](https://example.com/f) or [mail](mailto:a@b.c).")).toEqual([
      { kind: "text", text: "See " },
      { kind: "link", text: "the form", href: "https://example.com/f" },
      { kind: "text", text: " or " },
      { kind: "link", text: "mail", href: "mailto:a@b.c" },
      { kind: "text", text: "." },
    ]);
    // Written out as typed (legal-kit's parser, shared by every app): never a link.
    expect(inline("[click](javascript:alert(1))")).toEqual([{ kind: "text", text: "[click](javascript:alert(1))" }]);
  });

  it("cuts a text into numbered parts at its first two levels of heading, what comes first unnumbered", () => {
    const parts = sectionsOf(parse("Intro.\n\n# One\nA.\n\n### Inside\nB.\n\n## Two\nC."), "t");
    expect(parts.map((p) => [p.id, p.n, p.heading, p.blocks.length])).toEqual([
      ["t-0", null, null, 1],
      ["t-1", 1, "One", 3],
      ["t-2", 2, "Two", 1],
    ]);
    expect(TOC_FROM).toBe(5);
    expect([written("  \n"), written(null), written("x")]).toEqual([false, false, true]);
  });
});

const ROWS = [
  { id: 11, version: 1, legal_notice: null, terms: "Old.", privacy: null, withdrawal_info: null, published_at: null },
  { id: 13, version: 3, legal_notice: "Birch Row", terms: "New.\r\n", privacy: "We keep little.", withdrawal_info: null, published_at: "2026-08-05T10:00:00Z", published_by: "Ada" },
  { id: 12, version: 2, legal_notice: "Birch Row", terms: "New.", privacy: null, withdrawal_info: null, published_at: "2026-07-02T10:00:00Z" },
];

describe("the published versions", () => {
  const versions = versionsOf(ROWS);

  it("are read newest first", () => {
    expect(versions.map((v) => v.version)).toEqual([3, 2, 1]);
    expect(versions[0]!.publishedBy).toBe("Ada");
  });

  it("say when each text last changed: the oldest of the unchanged run ending at the newest", () => {
    expect(lastChanged(versions, "terms")?.version).toBe(2);
    expect(lastChanged(versions, "privacy")?.version).toBe(3);
    expect(lastChanged(versions, "withdrawal_info")?.version).toBe(1);
    expect(lastChanged([], "terms")).toBeNull();
    expect(sameText("a\r\n", "a")).toBe(true);
  });

  it("say which versions changed a text, and which drafts differ from the newest", () => {
    expect(versions.filter((v) => changedIn(versions, v, "terms")).map((v) => v.version)).toEqual([2, 1]);
    expect(unpublished({ id: 1, legal_notice: "Birch Row", terms: "New.", privacy: "We keep little.", withdrawal_info: "" }, versions)).toEqual([]);
    expect(unpublished({ id: 1, legal_notice: "Birch Row", terms: "Newer.", privacy: "We keep little.", withdrawal_info: "Write." }, versions)).toEqual(["terms", "withdrawal_info"]);
  });

  it("are what the shop draws: the newest's texts and key; the settings' own where none can be read", () => {
    const settings = [{ id: 1, studio_name: "Birch Row", terms: "A draft.", legal_notice: "Draft notice" }];
    const rows = { products: [], options: [], materials: [], services: [], settings };
    const published = catalogueFrom({ ...rows, legalVersions: ROWS }, () => null).studio;
    expect(published).toMatchObject({ terms: "New.\r\n", privacy: "We keep little.", legalNotice: "Birch Row", legalVersionId: 13, legalVersion: 3 });
    expect(published.legalChanged).toEqual({ legalNotice: "2026-07-02T10:00:00Z", terms: "2026-07-02T10:00:00Z", privacy: "2026-08-05T10:00:00Z", withdrawalInfo: null });
    for (const none of [null, []]) {
      expect(catalogueFrom({ ...rows, legalVersions: none }, () => null).studio).toMatchObject({ terms: "A draft.", legalNotice: "Draft notice", legalVersionId: null });
    }
  });
});
