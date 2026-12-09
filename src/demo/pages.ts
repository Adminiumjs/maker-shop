/**
 * Birch Row's "Our story", a Landing page its owner made on the dashboard and
 * switched live: what the shop's own read (`_pages/`) would answer for it, with
 * its two pictures the demo carries as the Customiser's sample files (P4's
 * "Our story", in the Landing blocks a page in the shop may hold: no form,
 * and no button to the shop's own catalogue, which a Landing page cannot name).
 * It is in the site page format, as a server with sites serves it (`?v=2`): a
 * one-page site document, its words in the page's one language.
 *
 * DEMO BUILD ONLY — nothing in a real build imports it.
 */
import type { PageEntry, ServedPage } from "../shop/port.ts";
import { assetUrl } from "./files.ts";

/** "Our story", its pictures' addresses filled in for the demo build. */
function story(): ServedPage {
  return {
    v: 2,
    rev: 0,
    defaultLanguage: "en-GB",
    languages: ["en-GB"],
    pages: [
      {
        id: "page",
        title: "page.title",
        description: "page.description",
        sections: [
          {
            id: "hero",
            kind: "section",
            children: [
              {
                id: "hero-3",
                kind: "grid",
                style: { columns: 2, gap: "l", align: "center" },
                phone: { columns: 1 },
                children: [
                  {
                    id: "hero-4",
                    kind: "stack",
                    style: { gap: "m" },
                    children: [
                      { id: "hero-1", kind: "text", as: "heading", level: 1, text: "b.hero.heading" },
                      { id: "hero-2", kind: "text", as: "paragraph", text: "b.hero.text" },
                    ],
                  },
                  {
                    id: "hero-5",
                    kind: "picture",
                    picture: { src: assetUrl("photo:nook"), alt: "b.hero.picture.alt" },
                  },
                ],
              },
            ],
            style: { padding: "xl" },
          },
          {
            id: "start",
            kind: "section",
            children: [{ id: "start-1", kind: "text", as: "heading", level: 2, text: "b.start.text" }],
          },
          {
            id: "start-text",
            kind: "section",
            children: [{ id: "start-text-1", kind: "text", as: "paragraph", text: "b.start-text.text" }],
          },
          {
            id: "sign",
            kind: "section",
            children: [
              {
                id: "sign-1",
                kind: "picture",
                picture: { src: assetUrl("photo:sign-house"), alt: "b.sign.picture.alt" },
              },
            ],
          },
          {
            id: "two",
            kind: "section",
            children: [
              {
                id: "two-1",
                kind: "grid",
                style: { columns: 2, gap: "l" },
                phone: { columns: 1 },
                children: [
                  {
                    id: "two-4",
                    kind: "stack",
                    style: { gap: "s" },
                    children: [
                      { id: "two-2", kind: "text", as: "heading", level: 2, text: "b.two.columns.0.heading" },
                      { id: "two-3", kind: "text", as: "paragraph", text: "b.two.columns.0.text" },
                    ],
                  },
                  {
                    id: "two-7",
                    kind: "stack",
                    style: { gap: "s" },
                    children: [
                      { id: "two-5", kind: "text", as: "heading", level: 2, text: "b.two.columns.1.heading" },
                      { id: "two-6", kind: "text", as: "paragraph", text: "b.two.columns.1.text" },
                    ],
                  },
                ],
              },
            ],
          },
          {
            id: "how",
            kind: "section",
            children: [
              { id: "how-1", kind: "text", as: "heading", level: 2, text: "b.how.title" },
              {
                id: "how-2",
                kind: "grid",
                style: { columns: 3, gap: "l" },
                tablet: { columns: 2 },
                phone: { columns: 1 },
                children: [
                  {
                    id: "how-6",
                    kind: "stack",
                    style: { gap: "s" },
                    children: [
                      { id: "how-3", kind: "icon", icon: "wrench" },
                      { id: "how-4", kind: "text", as: "heading", level: 3, text: "b.how.items.0.heading" },
                      { id: "how-5", kind: "text", as: "paragraph", text: "b.how.items.0.text" },
                    ],
                  },
                  {
                    id: "how-10",
                    kind: "stack",
                    style: { gap: "s" },
                    children: [
                      { id: "how-7", kind: "icon", icon: "mail" },
                      { id: "how-8", kind: "text", as: "heading", level: 3, text: "b.how.items.1.heading" },
                      { id: "how-9", kind: "text", as: "paragraph", text: "b.how.items.1.text" },
                    ],
                  },
                  {
                    id: "how-14",
                    kind: "stack",
                    style: { gap: "s" },
                    children: [
                      { id: "how-11", kind: "icon", icon: "calendar" },
                      { id: "how-12", kind: "text", as: "heading", level: 3, text: "b.how.items.2.heading" },
                      { id: "how-13", kind: "text", as: "paragraph", text: "b.how.items.2.text" },
                    ],
                  },
                ],
              },
            ],
            style: { background: "surface" },
          },
          {
            id: "said",
            kind: "section",
            children: [{ id: "said-1", kind: "quote", text: "b.said.text", who: "b.said.who" }],
          },
          {
            id: "asked",
            kind: "section",
            children: [
              { id: "asked-1", kind: "text", as: "heading", level: 2, text: "b.asked.title" },
              {
                id: "asked-2",
                kind: "disclosure",
                summary: "b.asked.items.0.question",
                children: [{ id: "asked-3", kind: "text", as: "paragraph", text: "b.asked.items.0.answer" }],
              },
              {
                id: "asked-4",
                kind: "disclosure",
                summary: "b.asked.items.1.question",
                children: [{ id: "asked-5", kind: "text", as: "paragraph", text: "b.asked.items.1.answer" }],
              },
              {
                id: "asked-6",
                kind: "disclosure",
                summary: "b.asked.items.2.question",
                children: [{ id: "asked-7", kind: "text", as: "paragraph", text: "b.asked.items.2.answer" }],
              },
            ],
          },
        ],
      },
    ],
    words: {
      "en-GB": {
        "b.hero.heading": "Our story",
        "b.hero.text": "How two people, a laser and a kiln ended up in a yard behind the station.",
        "b.hero.picture.alt": "A book nook from the studio, standing between linen-bound books",
        "b.start.text": "It started with a house sign",
        "b.start-text.text": "Ada cut the first one for her own front door, from a slate offcut a roofer was throwing out. The neighbours asked for theirs, and then their friends did.\n\nNell had a wheel and a kiln in a shed two streets away. A year later we put both in one unit, and Birch Row has made things to order there ever since.",
        "b.sign.picture.alt": "A slate house sign, lettering filled white",
        "b.two.columns.0.heading": "Ada",
        "b.two.columns.0.text": "Joinery first, then the laser. Does the wood, the slate and the acrylic, and every proof you'll get from us.",
        "b.two.columns.1.heading": "Nell",
        "b.two.columns.1.text": "Throws and letters the mugs, runs the kiln and the printers, and packs everything that goes in the post.",
        "b.how.title": "How we work",
        "b.how.items.0.heading": "Made after you order",
        "b.how.items.0.text": "Nothing waits on a shelf. We cut, print and glaze to order.",
        "b.how.items.1.heading": "A picture first",
        "b.how.items.1.text": "For anything with your words on it, you approve a proof before we start.",
        "b.how.items.2.heading": "Studio days",
        "b.how.items.2.text": "We work Tuesday to Saturday and count in those days, so dates are honest.",
        "b.said.text": "The sign has been on the gate for three winters and still looks like the day it came.",
        "b.said.who": "Hana W., Bramley",
        "b.asked.title": "Questions people ask",
        "b.asked.items.0.question": "Can you make something that isn't in the shop?",
        "b.asked.items.0.answer": "Often, yes. Ask us for something and tell us what you have in mind; we reply the same studio day.",
        "b.asked.items.1.question": "Can I visit the studio?",
        "b.asked.items.1.answer": "We're a working unit rather than a shop, but write first and you're welcome on a Saturday morning.",
        "b.asked.items.2.question": "Why does a mug take ten days?",
        "b.asked.items.2.answer": "It's thrown, dried, fired once, glazed and fired again. The kiln sets the pace.",
        "page.title": "Our story",
        "page.description": "How two people, a laser and a kiln ended up in a yard behind the station.",
      },
    },
  };
}

/** The demo's live pages. */
export function demoPageList(): PageEntry[] {
  return [{ address: "our-story", title: "Our story", language: "en-GB" }];
}

/** A live page by its address, as the shop's read answers it; null for any other. */
export function demoPage(address: string): ServedPage | null {
  return address === "our-story" ? story() : null;
}
