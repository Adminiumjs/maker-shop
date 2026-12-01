/**
 * Birch Row's "Our story", a Landing page its owner made on the dashboard and
 * switched live: what the shop's own read (`_pages/`) would answer for it, with
 * its two pictures the demo carries as the Customiser's sample files (P4's
 * "Our story", in the Landing blocks a page in the shop may hold: no form,
 * and no button to the shop's own catalogue, which a Landing page cannot name).
 *
 * DEMO BUILD ONLY — nothing in a real build imports it.
 */
import type { PageEntry, ServedPage } from "../shop/port.ts";
import { assetUrl } from "./files.ts";

/** "Our story", its pictures' files filled in with their addresses in the demo build. */
function story(): ServedPage {
  return {
    v: 1,
    title: "Our story",
    description: "How two people, a laser and a kiln ended up in a yard behind the station.",
    language: "en-GB",
    blocks: [
      {
        id: "hero",
        kind: "hero",
        heading: "Our story",
        text: "How two people, a laser and a kiln ended up in a yard behind the station.",
        picture: { file: assetUrl("photo:nook"), alt: "A book nook from the studio, standing between linen-bound books" },
      },
      { id: "start", kind: "heading", text: "It started with a house sign" },
      {
        id: "start-text",
        kind: "text",
        text: "Ada cut the first one for her own front door, from a slate offcut a roofer was throwing out. The neighbours asked for theirs, and then their friends did.\n\nNell had a wheel and a kiln in a shed two streets away. A year later we put both in one unit, and Birch Row has made things to order there ever since.",
      },
      { id: "sign", kind: "picture", picture: { file: assetUrl("photo:sign-house"), alt: "A slate house sign, lettering filled white" } },
      {
        id: "two",
        kind: "columns",
        columns: [
          { heading: "Ada", text: "Joinery first, then the laser. Does the wood, the slate and the acrylic, and every proof you'll get from us." },
          { heading: "Nell", text: "Throws and letters the mugs, runs the kiln and the printers, and packs everything that goes in the post." },
        ],
      },
      {
        id: "how",
        kind: "features",
        title: "How we work",
        items: [
          { icon: "wrench", heading: "Made after you order", text: "Nothing waits on a shelf. We cut, print and glaze to order." },
          { icon: "mail", heading: "A picture first", text: "For anything with your words on it, you approve a proof before we start." },
          { icon: "calendar", heading: "Studio days", text: "We work Tuesday to Saturday and count in those days, so dates are honest." },
        ],
      },
      { id: "said", kind: "quote", text: "The sign has been on the gate for three winters and still looks like the day it came.", who: "Hana W., Bramley" },
      {
        id: "asked",
        kind: "questions",
        title: "Questions people ask",
        items: [
          { question: "Can you make something that isn't in the shop?", answer: "Often, yes. Ask us for something and tell us what you have in mind; we reply the same studio day." },
          { question: "Can I visit the studio?", answer: "We're a working unit rather than a shop, but write first and you're welcome on a Saturday morning." },
          { question: "Why does a mug take ten days?", answer: "It's thrown, dried, fired once, glazed and fired again. The kiln sets the pace." },
        ],
      },
    ],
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
