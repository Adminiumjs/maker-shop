/**
 * The studio's Look screen (comp P5 A1–A4): what customers see of the shop,
 * set by its owner, every part empty by default so the look decides.
 *
 *   - The look (Workshop, Soft, Editorial, Poster), each thumbnail drawn with
 *     the owner's own colours and corners.
 *   - The colours: the accent, a second accent, the page background and the
 *     surface, each a light value and an optional dark one. Hex values only:
 *     one that is not can't be saved. A colour that would make text hard to
 *     read is shown as a nearby one that reads, and the screen says so
 *     ("Shown as #… so text stays readable"), worked out by the same theme
 *     layer the shop draws with.
 *   - The faces for headings and for text, from the chosen look's own list
 *     (a script face is never offered for text), and the corners.
 *   - The home page: on or off, its sections in order (moved with buttons,
 *     from the keyboard too), each shown or not, and its words.
 *   - The announcement: on or off, its line, its link.
 *   - The footer: contact lines, and links to the studio's social pages.
 *   - The owner's live Landing pages in the nav and the footer, in order.
 *
 * Nothing reaches customers until "Make it live". Preview opens the shop in a
 * new tab with the unsaved values, marked "Preview: not live"
 * (`theme/preview.ts` says how the values travel and why no shopper sees
 * them). Never CSS, HTML or script: every value is a colour, a choice from a
 * list, plain words or a checked link. The dashboard's Settings page edits the
 * same columns, as a plain form.
 *
 * For whoever may write the settings.
 */
import { mix } from "@adminiumjs/skin-kit";
import { createPreviewHost, type PreviewHost } from "@adminiumjs/skin-kit/preview";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, CircleAlert, CircleCheck, Contrast, ExternalLink, Info, Package, Pencil, Plus, Trash2 } from "lucide-react";

import "./look.css";

import { useData, useEnv, useRun } from "../env.tsx";
import type { Person } from "../door.ts";
import { changedParts, draftOf, hasProblems, MAX_CONTACT, MAX_LINKS, NETWORKS, ownerOf, previewOf, problemsOf, saveOf, strictHex, withLook, type LookDraft } from "../look.ts";
import { useT, type MessageKey } from "../../i18n/index.tsx";
import { rich } from "../../shop/words.tsx";
import { COLOURS, resolveTheme, type Colour, type ResolvedTheme } from "../../theme/hold.ts";
import type { HomeSection } from "../../theme/layout.ts";
import { FACES, LOOK_IDS, LOOK_THEMES, SHAPES, type FaceId, type LookId, type Theme } from "../../theme/looks.ts";
import { LOOK_PREVIEW } from "../../theme/preview.ts";
import { newClientKey } from "@adminiumjs/public-client";

/** Whether the person may set the shop's look: whoever may write the settings, by permission, never a role's name. */
export function lookShown(who: Person): boolean {
  return who.can("settings", "update");
}

const LOOK_NAME: Record<LookId, MessageKey> = { workshop: "look.skin.workshop", soft: "look.skin.soft", editorial: "look.skin.editorial", poster: "look.skin.poster" };
const LOOK_NOTE: Record<LookId, MessageKey> = { workshop: "look.skin.workshop.note", soft: "look.skin.soft.note", editorial: "look.skin.editorial.note", poster: "look.skin.poster.note" };
const COLOUR_NAME: Record<Colour, MessageKey> = { accent: "look.colour.accent", accent2: "look.colour.accent2", bg: "look.colour.bg", surface: "look.colour.surface" };
const COLOUR_HELP: Record<Colour, MessageKey> = { accent: "look.colour.accent.help", accent2: "look.colour.accent2.help", bg: "look.colour.bg.help", surface: "look.colour.surface.help" };
/** Each colour's token, and the token of the words drawn on it. */
const COLOUR_TOKEN: Record<Colour, [string, string]> = { accent: ["--accent", "--accent-fg"], accent2: ["--accent-2", "--accent-2-fg"], bg: ["--bg", "--fg"], surface: ["--surface", "--fg"] };
const SECTION_NAME: Record<HomeSection, MessageKey> = { hero: "look.section.hero", categories: "look.section.categories", featured: "look.section.featured", benefits: "look.section.benefits", story: "look.section.story" };
const SHAPE_NAME: Record<(typeof SHAPES)[number], MessageKey> = { square: "look.shape.square", soft: "look.shape.soft", round: "look.shape.round" };
const DEVICE_FACE: Partial<Record<FaceId, MessageKey>> = { system: "look.face.system", serif: "look.face.serif", rounded: "look.face.rounded" };

const Mono = ({ children }: { children: ReactNode }) => <span className="lk-mono">{children}</span>;

function useFaceName(): (face: FaceId) => string {
  const t = useT();
  return (face) => {
    const key = DEVICE_FACE[face];
    return key === undefined ? (FACES[face].name ?? face) : t(key);
  };
}

/** A switch, named by the heading or words it sits beside. */
function Switch({ on, labelledBy, onChange, disabled }: { on: boolean; labelledBy: string; onChange: (on: boolean) => void; disabled?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-labelledby={labelledBy} className="lk-switch" disabled={disabled} onClick={() => onChange(!on)}>
      <span className="lk-switch-knob" />
    </button>
  );
}

/** One look as a thumbnail, in the owner's colours and corners: drawn as SVG paint, never as a style. */
function Thumb({ look, draft, name, onPick }: { look: LookId; draft: LookDraft; name: string; onPick: () => void }) {
  const t = useT();
  const resolved = useMemo(() => resolveTheme(look, ownerOf({ ...draft, look })), [look, draft]);
  const tk = resolved.tokens.light;
  const faces = LOOK_THEMES[look].faces;
  const heading = FACES[resolved.faces.heading ?? faces.heading[0]!].stack;
  const radius = Math.min(10, parseInt(resolved.common["--radius-card"] ?? LOOK_THEMES[look].radius, 10) / 2);
  const line = mix(tk["--fg"], tk["--surface"], 16);
  const weight = LOOK_THEMES[look].headingWeight;
  const checked = draft.look === look;
  return (
    <label className="lk-thumb" data-checked={checked || undefined}>
      <input type="radio" name="lk-look" className="lk-radio" checked={checked} onChange={onPick} />
      <svg className="lk-thumb-pic" viewBox="0 0 160 96" aria-hidden="true" focusable="false">
        <rect width="160" height="96" fill={tk["--bg"]} />
        <text x="8" y="15" fill={tk["--fg"]} fontFamily={heading} fontWeight={weight} fontSize="9">
          {name}
        </text>
        <rect x="136" y="9" width="16" height="3" fill={tk["--fg"]} opacity="0.5" />
        <rect x="8" y="22" width="144" height="30" rx={radius} fill={tk["--accent"]} />
        <text x="14" y="40" fill={tk["--accent-fg"]} fontFamily={heading} fontWeight={weight} fontSize="9">
          {t("look.skin.sample")}
        </text>
        <rect x="8.5" y="58.5" width="45" height="30" rx={radius} fill={tk["--surface"]} stroke={line} />
        <rect x="57.5" y="58.5" width="45" height="30" rx={radius} fill={tk["--surface"]} stroke={line} />
        <rect x="106" y="58" width="46" height="31" rx={radius} fill={tk["--accent-2"]} />
      </svg>
      <span className="lk-thumb-name">{t(LOOK_NAME[look])}</span>
      <span className="lk-thumb-note">{t(LOOK_NOTE[look])}</span>
    </label>
  );
}

/** The colour as shown, with the words drawn on it: SVG paint, never a style. */
function Swatch({ fill, text }: { fill: string | null; text: string }) {
  return (
    <svg className="lk-swatch" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <rect x="0.5" y="0.5" width="23" height="23" rx="5.5" fill={fill ?? "none"} className="lk-swatch-box" />
      {fill !== null && (
        <text x="12" y="15.5" textAnchor="middle" fill={text} fontSize="9.5" fontWeight="800">
          Aa
        </text>
      )}
    </svg>
  );
}

/** One colour in one theme: its field, its swatch with words on it, and what the shop does with it. */
function ColourField({ colour, theme, value, resolved, onChange }: { colour: Colour; theme: Theme; value: string; resolved: ResolvedTheme; onChange: (v: string) => void }) {
  const t = useT();
  const id = `lk-c-${colour}-${theme}`;
  const typed = value.trim();
  const hex = strictHex(typed);
  const invalid = typed !== "" && hex === null;
  const [token, on] = COLOUR_TOKEN[colour];
  const tokens = resolved.tokens[theme] as Record<string, string>;
  const shown = tokens[token]!;
  const msg: { tone: "danger" | "warn" | "plain"; body: ReactNode } | null = invalid
    ? { tone: "danger", body: t("look.colour.invalid") }
    : hex !== null && shown !== hex
      ? { tone: "warn", body: rich(t, "look.colour.shownAs", { hex: <Mono>{shown}</Mono> }) }
      : typed === "" && theme === "dark"
        ? { tone: "plain", body: rich(t, "look.colour.darkUses", { hex: <Mono>{shown}</Mono> }) }
        : null;
  const Icon = msg?.tone === "danger" ? CircleAlert : msg?.tone === "warn" ? Contrast : Info;
  return (
    <div className="lk-cfield">
      <label className="st-label" htmlFor={id}>
        {t(theme === "light" ? "look.colour.light" : "look.colour.dark")}
      </label>
      <span className="lk-cbox" data-invalid={invalid || undefined}>
        <Swatch fill={invalid ? null : shown} text={tokens[on]!} />
        <input
          id={id}
          className="lk-cinput"
          value={value}
          spellCheck={false}
          autoComplete="off"
          placeholder={theme === "dark" ? t("look.colour.sameAsLight") : "#rrggbb"}
          aria-invalid={invalid}
          aria-describedby={msg === null ? undefined : `${id}-msg`}
          onChange={(e) => onChange(e.target.value)}
        />
      </span>
      {msg !== null && (
        <span id={`${id}-msg`} className={`lk-cmsg lk-cmsg--${msg.tone}`}>
          <Icon size={13} aria-hidden="true" />
          <span>{msg.body}</span>
        </span>
      )}
    </div>
  );
}

/** Up and down for one row of an ordered list, from the keyboard too: the button keeps the focus as its row moves. */
function MoveButtons({ name, first, last, onMove, idBase }: { name: string; first: boolean; last: boolean; onMove: (by: -1 | 1) => void; idBase: string }) {
  const t = useT();
  return (
    <>
      <button type="button" id={`${idBase}-up`} className="lk-iconbtn" disabled={first} aria-label={t("look.moveUp", { name })} onClick={() => onMove(-1)}>
        <ArrowUp size={14} aria-hidden="true" />
      </button>
      <button type="button" id={`${idBase}-down`} className="lk-iconbtn" disabled={last} aria-label={t("look.moveDown", { name })} onClick={() => onMove(1)}>
        <ArrowDown size={14} aria-hidden="true" />
      </button>
    </>
  );
}

function moved<T>(list: readonly T[], i: number, by: -1 | 1): T[] {
  const j = i + by;
  if (j < 0 || j >= list.length) return [...list];
  const out = [...list];
  [out[i], out[j]] = [out[j]!, out[i]!];
  return out;
}

/** After a move, the focus follows the button that was pressed to the row's new place (or its other button at an end). */
function useFocusAfterMove(): (id: string, fallback: string) => void {
  const pending = useRef<[string, string] | null>(null);
  useEffect(() => {
    if (pending.current === null) return;
    const [id, fallback] = pending.current;
    pending.current = null;
    const el = document.getElementById(id) as HTMLButtonElement | null;
    (el !== null && !el.disabled ? el : document.getElementById(fallback))?.focus();
  });
  return (id, fallback) => {
    pending.current = [id, fallback];
  };
}

function Text({ id, label, value, onChange, max, wide, area, disabled }: { id: string; label: string; value: string; onChange: (v: string) => void; max: number; wide?: boolean; area?: boolean; disabled?: boolean }) {
  return (
    <div className={`st-field${wide === true ? " lk-wide" : ""}`}>
      <label className="st-label" htmlFor={id}>
        {label}
      </label>
      {area === true ? (
        <textarea id={id} className="st-input" rows={4} dir="auto" maxLength={max} value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <input id={id} className="st-input" dir="auto" maxLength={max} value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)} />
      )}
    </div>
  );
}

export function LookScreen() {
  const t = useT();
  const faceName = useFaceName();
  const data = useData();
  const { door } = useEnv();
  const { busy, run } = useRun();
  const focusAfter = useFocusAfterMove();
  const settings = data.settings;

  const [landing, setLanding] = useState<{ address: string; title: string }[]>([]);
  useEffect(() => {
    let on = true;
    void door.landingPages?.().then((pages) => {
      if (on) setLanding(pages);
    });
    return () => {
      on = false;
    };
  }, [door]);

  // The install's own skin package, worn over the look (or chosen for every shop by the server's admin), and Studio ›
  // Skins where it is chosen, for someone who may open it (discovery only: the server guards the page).
  const [pkg, setPkg] = useState<{ name: string; server: boolean } | null>(null);
  const [skinsAt, setSkinsAt] = useState<string | null>(null);
  useEffect(() => {
    let on = true;
    void door.skinPackage?.().then((got) => on && setPkg(got));
    void door.studioSkinsAddress?.().then((at) => on && setSkinsAt(at));
    return () => {
      on = false;
    };
  }, [door]);

  const saved = useMemo(() => (settings === null ? null : draftOf(settings, data, landing)), [settings, data, landing]);
  const savedKey = JSON.stringify(saved);
  const [state, setState] = useState<{ base: LookDraft; draft: LookDraft } | null>(saved === null ? null : { base: saved, draft: saved });
  // A fresh read: the draft follows it while nothing is unsaved, and keeps the owner's changes otherwise.
  useEffect(() => {
    if (saved === null) return;
    setState((prev) => (prev === null || changedParts(prev.draft, prev.base).length === 0 ? { base: saved, draft: saved } : { base: saved, draft: prev.draft }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [savedKey]);

  const draft = state?.draft ?? null;
  const base = state?.base ?? null;
  const live = useRef<{ draft: LookDraft | null; base: LookDraft | null }>({ draft, base });
  live.current = { draft, base };

  const makeLive = async (): Promise<boolean> => {
    const { draft: d, base: b } = live.current;
    if (settings === null || d === null || b === null || hasProblems(problemsOf(d))) return false;
    const { values, lists } = saveOf(d, b);
    return run(async (door) => {
      if (door.saveLook !== undefined) await door.saveLook(settings, values, lists);
      else await door.saveSettings(settings, values);
      return t("look.saved");
    });
  };

  // ── the preview tabs this screen opened ──
  // Each Preview link carries a one-time number in its fragment; a tab is answered only when it says a number this
  // screen gave out, from the shop's origin (the kit's handshake). The next link gets a fresh number.
  const shopAt = door.shopAddress?.() ?? null;
  const shopOrigin = shopAt === null ? null : new URL(shopAt, window.location.href).origin;
  const host = useRef<PreviewHost | null>(null);
  const [nonce, setNonce] = useState<string | null>(null);
  useEffect(() => {
    if (shopOrigin === null) return;
    const made = createPreviewHost(LOOK_PREVIEW, {
      shopOrigin,
      values: () => (live.current.draft === null ? null : previewOf(live.current.draft)),
      makeLive: () => makeLive(),
      newNonce: newClientKey,
    });
    host.current = made;
    setNonce(made.issue());
    return () => {
      made.stop();
      host.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shopOrigin]);
  // An open preview follows the owner's changes.
  useEffect(() => {
    if (draft !== null) host.current?.push();
  }, [draft]);

  if (settings === null || draft === null || base === null) return null;

  const set = (patch: Partial<LookDraft>) => setState((prev) => (prev === null ? prev : { ...prev, draft: { ...prev.draft, ...patch } }));
  const changed = changedParts(draft, base);
  const problems = problemsOf(draft);
  const cantSave = hasProblems(problems);
  const resolved = resolveTheme(draft.look, ownerOf(draft));
  const studioName = (typeof settings["studio_name"] === "string" && settings["studio_name"].trim() !== "" ? settings["studio_name"] : null) ?? t("look.skin.name");

  const badNames = [...new Set(problems.colours.map((p) => t(COLOUR_NAME[p.colour])))];
  if (problems.links.length > 0) badNames.push(t("look.footer.links"));
  if (problems.annLink) badNames.push(t("look.ann.link"));
  const barLine = cantSave ? t("look.bar.problems", { what: badNames.join(", ") }) : changed.length > 0 ? t("look.bar.changes", {}, changed.length) : t("look.bar.live");
  const BarIcon = cantSave ? CircleAlert : changed.length > 0 ? Pencil : CircleCheck;
  const faceOptions = (use: "heading" | "text") => LOOK_THEMES[draft.look].faces[use];
  const sampleFace = (use: "heading" | "text") => {
    const own = LOOK_THEMES[draft.look].faces[use][0]!;
    return (use === "heading" ? resolved.faces.heading : resolved.faces.text) ?? own;
  };

  return (
    <section className="st-screen lk" aria-labelledby="lk-title">
      <div className="st-head st-head--tight">
        <h1 className="st-h1" id="lk-title">
          {t("look.title")}
        </h1>
      </div>
      <p className="lk-lead">{t("look.lead")}</p>

      <div className="lk-bar" data-tone={cantSave ? "danger" : changed.length > 0 ? "accent" : "pos"}>
        <span className="lk-bar-line" id="lk-bar-line" role="status">
          <BarIcon size={16} aria-hidden="true" className="lk-bar-icon" />
          <span>{barLine}</span>
        </span>
        {shopAt !== null &&
          (changed.length === 0 ? (
            <button type="button" className="st-btn" disabled>
              <ExternalLink size={14} aria-hidden="true" />
              {t("look.preview")}
            </button>
          ) : (
            // A link, not `noopener`: the tab asks this window, its opener, for the values.
            <a
              className="st-btn"
              href={`${shopAt}#look-preview=${nonce ?? ""}`}
              target="_blank"
              rel="opener"
              onClick={() => {
                // A fresh number for the next tab, once this one is on its way (the link must open with this one).
                setTimeout(() => setNonce(host.current?.issue() ?? null), 0);
              }}
            >
              <ExternalLink size={14} aria-hidden="true" />
              {t("look.preview")}
            </a>
          ))}
        <button type="button" className="st-btn st-btn--accent" disabled={busy || changed.length === 0 || cantSave} aria-describedby="lk-bar-line" onClick={() => void makeLive()}>
          {t("look.makeLive")}
        </button>
      </div>

      {/* ── the look ── */}
      <section className="st-panel lk-panel" aria-labelledby="lk-skin-h">
        <div>
          <h2 id="lk-skin-h" className="lk-h2">
            {t("look.skin.title")}
          </h2>
          <p className="lk-help">{t("look.skin.help")}</p>
        </div>
        {pkg !== null && (
          <p className="lk-package" id="lk-package" data-set={pkg.server ? "server" : "shop"}>
            <Package size={15} aria-hidden="true" />
            <span>{t(pkg.server ? "look.package.server" : "look.package", { skin: t(LOOK_NAME[base.look]), name: pkg.name })}</span>
            {skinsAt !== null && (
              <a className="st-btn st-btn--small st-btn--accent" href={skinsAt} target="_blank" rel="noopener">
                {t("look.package.open")}
              </a>
            )}
          </p>
        )}
        <div role="radiogroup" aria-labelledby="lk-skin-h" className="lk-thumbs">
          {LOOK_IDS.map((look) => (
            <Thumb key={look} look={look} draft={draft} name={studioName} onPick={() => setState((prev) => (prev === null ? prev : { ...prev, draft: withLook(prev.draft, look) }))} />
          ))}
        </div>
      </section>

      {/* ── the colours ── */}
      <section className="st-panel lk-panel" aria-labelledby="lk-col-h">
        <div>
          <h2 id="lk-col-h" className="lk-h2">
            {t("look.colour.title")}
          </h2>
          <p className="lk-help">{t("look.colour.help")}</p>
        </div>
        {COLOURS.map((colour) => (
          <div key={colour} className="lk-crow" role="group" aria-labelledby={`lk-c-${colour}`}>
            <div>
              <div className="lk-cname" id={`lk-c-${colour}`}>
                {t(COLOUR_NAME[colour])}
              </div>
              <div className="lk-help">{t(COLOUR_HELP[colour])}</div>
            </div>
            {(["light", "dark"] as const).map((theme) => (
              <ColourField key={theme} colour={colour} theme={theme} value={draft.colours[colour][theme]} resolved={resolved} onChange={(v) => set({ colours: { ...draft.colours, [colour]: { ...draft.colours[colour], [theme]: v } } })} />
            ))}
          </div>
        ))}
      </section>

      {/* ── the faces and the corners ── */}
      <section className="st-panel lk-panel lk-grid" aria-labelledby="lk-type-h">
        <h2 id="lk-type-h" className="lk-h2 lk-wide">
          {t("look.type.title")}
        </h2>
        {(["heading", "text"] as const).map((use) => (
          <div key={use} className="st-field">
            <label className="st-label" htmlFor={`lk-face-${use}`}>
              {t(use === "heading" ? "look.type.heading" : "look.type.text")}
            </label>
            <select id={`lk-face-${use}`} className="st-input" value={use === "heading" ? draft.headingFace : draft.textFace} onChange={(e) => set(use === "heading" ? { headingFace: e.target.value } : { textFace: e.target.value })}>
              <option value="">{t("look.type.own", { face: faceName(faceOptions(use)[0]!) })}</option>
              {faceOptions(use)
                .slice(1)
                .map((face) => (
                  <option key={face} value={face}>
                    {faceName(face)}
                  </option>
                ))}
            </select>
            <span className={`lk-sample lk-face-${sampleFace(use)}${use === "heading" ? " lk-sample--heading" : ""}`}>
              {t(use === "heading" ? "look.type.sampleHeading" : "look.type.sampleText")}
            </span>
          </div>
        ))}
        <fieldset className="lk-wide lk-corners">
          <legend className="st-label">{t("look.shape.title")}</legend>
          <div className="lk-corner-list">
            {(["", ...SHAPES] as const).map((shape) => (
              <label key={shape || "own"} className="lk-corner" data-checked={draft.shape === shape || undefined}>
                <input type="radio" name="lk-shape" className="lk-radio" checked={draft.shape === shape} onChange={() => set({ shape })} />
                <span aria-hidden="true" className={`lk-corner-mark lk-corner-mark--${shape === "" ? `own-${draft.look}` : shape}`} />
                {shape === "" ? t("look.shape.own") : t(SHAPE_NAME[shape])}
              </label>
            ))}
          </div>
        </fieldset>
      </section>

      {/* ── the home page ── */}
      <section className="st-panel lk-panel" aria-labelledby="lk-sec-h">
        <div className="lk-headrow">
          <div>
            <h2 id="lk-sec-h" className="lk-h2">
              {t("look.home.title")}
            </h2>
            <p className="lk-help" id="lk-sec-help">
              {t(draft.homeOn ? "look.home.help" : "look.home.off")}
            </p>
          </div>
          <Switch on={draft.homeOn} labelledBy="lk-sec-h" onChange={(homeOn) => set({ homeOn })} />
        </div>
        <ol className="lk-list" aria-labelledby="lk-sec-h">
          {draft.sections.map((row, i) => {
            const name = t(SECTION_NAME[row.section]);
            const idBase = `lk-sec-${row.section}`;
            return (
              <li key={row.section} className="lk-item">
                <span className="lk-n">{String(i + 1)}</span>
                <span id={`${idBase}-name`} className="lk-item-name" data-off={!row.shown || undefined}>
                  {name}
                </span>
                <MoveButtons
                  name={name}
                  idBase={idBase}
                  first={i === 0}
                  last={i === draft.sections.length - 1}
                  onMove={(by) => {
                    set({ sections: moved(draft.sections, i, by) });
                    focusAfter(`${idBase}-${by < 0 ? "up" : "down"}`, `${idBase}-${by < 0 ? "down" : "up"}`);
                  }}
                />
                <Switch on={row.shown} labelledBy={`${idBase}-name`} onChange={(shown) => set({ sections: draft.sections.map((s, j) => (j === i ? { ...s, shown } : s)) })} />
              </li>
            );
          })}
        </ol>
        <div className="lk-grid">
          <Text id="lk-hero-h" label={t("look.home.heroHeading")} value={draft.heroHeading} max={80} wide onChange={(heroHeading) => set({ heroHeading })} />
          <Text id="lk-hero-l" label={t("look.home.heroLine")} value={draft.heroLine} max={200} wide onChange={(heroLine) => set({ heroLine })} />
          <Text id="lk-story-t" label={t("look.home.storyTitle")} value={draft.storyTitle} max={60} wide onChange={(storyTitle) => set({ storyTitle })} />
          <Text id="lk-story-x" label={t("look.home.storyText")} value={draft.storyText} max={1000} wide area onChange={(storyText) => set({ storyText })} />
        </div>
        <p className="st-small">{t("look.home.pictures")}</p>
      </section>

      {/* ── the announcement ── */}
      <section className="st-panel lk-panel" aria-labelledby="lk-ann-h">
        <div className="lk-headrow">
          <h2 id="lk-ann-h" className="lk-h2">
            {t("look.ann.title")}
          </h2>
          <Switch on={draft.annShown} labelledBy="lk-ann-h" onChange={(annShown) => set({ annShown })} />
        </div>
        <div className="lk-grid">
          <Text id="lk-ann-text" label={t("look.ann.text")} value={draft.annText} max={160} wide disabled={!draft.annShown} onChange={(annText) => set({ annText })} />
          <div className="st-field">
            <label className="st-label" htmlFor="lk-ann-link">
              {t("look.ann.link")}
            </label>
            <input id="lk-ann-link" className="st-input lk-mono" value={draft.annLink} maxLength={300} disabled={!draft.annShown} aria-invalid={problems.annLink} aria-describedby="lk-ann-link-help" onChange={(e) => set({ annLink: e.target.value })} />
            <span id="lk-ann-link-help" className={problems.annLink ? "st-error" : "st-small"}>
              {t(problems.annLink ? "look.ann.linkBad" : "look.ann.linkHelp")}
            </span>
          </div>
          <Text id="lk-ann-label" label={t("look.ann.linkLabel")} value={draft.annLinkLabel} max={40} disabled={!draft.annShown} onChange={(annLinkLabel) => set({ annLinkLabel })} />
        </div>
      </section>

      {/* ── the footer ── */}
      <section className="st-panel lk-panel lk-grid" aria-labelledby="lk-foot-h">
        <h2 id="lk-foot-h" className="lk-h2 lk-wide">
          {t("look.footer.title")}
        </h2>
        <div className="lk-stack" role="group" aria-labelledby="lk-contact-h">
          <span className="st-label" id="lk-contact-h">
            {t("look.footer.contact")}
          </span>
          {draft.contact.map((line, i) => (
            <div key={i} className="lk-rowfield">
              <input className="st-input" dir="auto" maxLength={120} value={line} aria-label={t("look.footer.contactLine", { n: String(i + 1) })} onChange={(e) => set({ contact: draft.contact.map((l, j) => (j === i ? e.target.value : l)) })} />
              <button type="button" className="lk-iconbtn lk-iconbtn--big" aria-label={t("look.footer.removeLine", { n: String(i + 1) })} onClick={() => set({ contact: draft.contact.filter((_, j) => j !== i) })}>
                <Trash2 size={14} aria-hidden="true" />
              </button>
            </div>
          ))}
          {draft.contact.length < MAX_CONTACT && (
            <button type="button" className="st-btn--link lk-add" onClick={() => set({ contact: [...draft.contact, ""] })}>
              <Plus size={14} aria-hidden="true" />
              {t("look.footer.addLine")}
            </button>
          )}
        </div>
        <div className="lk-stack" role="group" aria-labelledby="lk-links-h">
          <span className="st-label" id="lk-links-h">
            {t("look.footer.links")}
          </span>
          {draft.links.map((link, i) => {
            const bad = problems.links.includes(i);
            return (
              <div key={i} className="lk-linkrow">
                <div className="lk-rowfield">
                  <select className="st-input lk-network" value={link.label} aria-label={t("look.footer.network", { n: String(i + 1) })} onChange={(e) => set({ links: draft.links.map((l, j) => (j === i ? { ...l, label: e.target.value } : l)) })}>
                    {[...NETWORKS, ...(NETWORKS.includes(link.label as never) || link.label === "" ? [] : [link.label])].map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                  <input
                    className="st-input lk-mono"
                    value={link.url}
                    maxLength={300}
                    placeholder="https://"
                    aria-label={t("look.footer.address", { n: String(i + 1) })}
                    aria-invalid={bad}
                    aria-describedby={bad ? `lk-link-${String(i)}-bad` : undefined}
                    onChange={(e) => set({ links: draft.links.map((l, j) => (j === i ? { ...l, url: e.target.value } : l)) })}
                  />
                  <button type="button" className="lk-iconbtn lk-iconbtn--big" aria-label={t("look.footer.removeLink", { n: String(i + 1) })} onClick={() => set({ links: draft.links.filter((_, j) => j !== i) })}>
                    <Trash2 size={14} aria-hidden="true" />
                  </button>
                </div>
                {bad && (
                  <span id={`lk-link-${String(i)}-bad`} className="st-error">
                    {t("look.footer.linkBad")}
                  </span>
                )}
              </div>
            );
          })}
          {draft.links.length < MAX_LINKS && (
            <button type="button" className="st-btn--link lk-add" onClick={() => set({ links: [...draft.links, { label: NETWORKS[0], url: "" }] })}>
              <Plus size={14} aria-hidden="true" />
              {t("look.footer.addLink")}
            </button>
          )}
        </div>
      </section>

      {/* ── the owner's pages in the nav and the footer ── */}
      <section className="st-panel lk-panel" aria-labelledby="lk-pages-h">
        <div>
          <h2 id="lk-pages-h" className="lk-h2">
            {t("look.pages.title")}
          </h2>
          <p className="lk-help">{t("look.pages.help")}</p>
        </div>
        {draft.pages.length === 0 ? (
          <p className="st-small">{t("look.pages.none")}</p>
        ) : (
          <table className="lk-table">
            <caption className="lk-sr">{t("look.pages.title")}</caption>
            <thead>
              <tr>
                <th scope="col">{t("look.pages.page")}</th>
                <th scope="col">{t("look.pages.order")}</th>
                <th scope="col">{t("look.pages.nav")}</th>
                <th scope="col">{t("look.pages.footer")}</th>
              </tr>
            </thead>
            <tbody>
              {draft.pages.map((page, i) => {
                const idBase = `lk-page-${page.address}`;
                return (
                  <tr key={page.address}>
                    <th scope="row">
                      <span className="lk-page-name" dir="auto">
                        {page.title}
                      </span>
                      <span className="lk-mono lk-page-path">/p/{page.address}</span>
                    </th>
                    <td>
                      <span className="lk-moves">
                        <MoveButtons
                          name={page.title}
                          idBase={idBase}
                          first={i === 0}
                          last={i === draft.pages.length - 1}
                          onMove={(by) => {
                            set({ pages: moved(draft.pages, i, by) });
                            focusAfter(`${idBase}-${by < 0 ? "up" : "down"}`, `${idBase}-${by < 0 ? "down" : "up"}`);
                          }}
                        />
                      </span>
                    </td>
                    {(["nav", "footer"] as const).map((where) => (
                      <td key={where} className="lk-check">
                        <input type="checkbox" checked={page[where]} aria-label={t(where === "nav" ? "look.pages.inNav" : "look.pages.inFooter", { name: page.title })} onChange={(e) => set({ pages: draft.pages.map((p, j) => (j === i ? { ...p, [where]: e.target.checked } : p)) })} />
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>
    </section>
  );
}
