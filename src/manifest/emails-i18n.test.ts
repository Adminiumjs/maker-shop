/**
 * Every e-mail in every language has English's sentences and English's
 * variables, sentence by sentence — a translation may not drop a `{{…}}`
 * the outbox fills, or invent one it does not — and none of it says anything
 * the release vocabulary bans.
 */
import { describe, expect, it } from "vitest";

import { bundleOffences } from "../testing/lexicon.ts";
import { emailWords } from "./emails.ts";
import { LOCALES } from "./labels.ts";

function leaves(value: unknown, path = ""): [string, string][] {
  if (typeof value === "string") return [[path, value]];
  if (Array.isArray(value)) return value.flatMap((v, i) => leaves(v, `${path}[${String(i)}]`));
  if (typeof value === "object" && value !== null) return Object.entries(value).flatMap(([k, v]) => leaves(v, path === "" ? k : `${path}.${k}`));
  return [];
}
/**
 * Every `{{…}}` whole, backup included (`{{practice.address|}}`); a backup in words (B0's
 * `{{practice.withdrawal_info|…}}`) is the language's own, so only its name is compared.
 */
const vars = (text: string) => [...text.matchAll(/\{\{[^{}]+\}\}/g)].map((m) => (/\|.*\p{L}/u.test(m[0]) ? m[0].replace(/\|.*$/, "|…}}") : m[0])).sort();

/** Sentences that are the same word in English and in the language. */
const SAME_AS_ENGLISH: Partial<Record<(typeof LOCALES)[number], string[]>> = {
  "de-DE": ["material"],
  "fr-FR": ["total"],
};

describe.each(LOCALES.filter((t) => t !== "en-US"))("%s", (tag) => {
  const words = emailWords()[tag];
  // English's own words and the legal duties' (B0, `emails-legal.ts`), as the layout reads them.
  const en = new Map(leaves(emailWords()["en-US"]));
  const local = new Map(leaves(words));

  it("has every sentence English has, and no other", () => {
    expect([...local.keys()].sort()).toEqual([...en.keys()].sort());
  });

  it("says every sentence, trimmed and non-empty", () => {
    expect([...local].filter(([, text]) => text.trim() === "" || text !== text.trim()).map(([path]) => path)).toEqual([]);
  });

  it("uses English's variables in each sentence", () => {
    const wrong = [...en].filter(([path, text]) => JSON.stringify(vars(text)) !== JSON.stringify(vars(local.get(path) ?? ""))).map(([path]) => path);
    expect(wrong).toEqual([]);
  });

  it("is not English, but for the named same words", () => {
    const same = [...en].filter(([path, text]) => local.get(path) === text && /\p{L}/u.test(text.replace(/\{\{[^{}]+\}\}/g, ""))).map(([path]) => path);
    expect(same.sort()).toEqual([...(SAME_AS_ENGLISH[tag] ?? [])].sort());
  });

  it("says nothing the release vocabulary bans", () => {
    const hits = [...local].flatMap(([path, text]) => bundleOffences(text).map((o) => `${path} · ${o.token} · ${text}`));
    expect(hits).toEqual([]);
  });

  if (tag === "ar-EG") {
    it("writes no Latin digit outside a variable", () => {
      expect([...local].filter(([, text]) => /[0-9]/.test(text.replace(/\{\{[^{}]+\}\}/g, ""))).map(([path]) => path)).toEqual([]);
    });
  }
});

describe("English", () => {
  it("says nothing the release vocabulary bans", () => {
    expect(leaves(emailWords()["en-US"]).flatMap(([path, text]) => bundleOffences(text).map((o) => `${path} · ${o.token}`))).toEqual([]);
  });
});
