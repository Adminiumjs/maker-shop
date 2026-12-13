/**
 * The studio's Legal pages (comp P5 B1–B4): the shop's four legal texts, each
 * written as a draft and published as a locked version; the switch "Sells to
 * consumers in the EU"; and the reminder about consumer arbitration.
 *
 *   - Each text is the studio's own (CD4), in a small Markdown (headings,
 *     paragraphs, lists, links: `../../legal/markdown.ts`), with a preview
 *     drawn as the shop draws it. The draft is the settings' column (the
 *     dashboard's Settings page edits the same draft).
 *   - Publish makes the next version: Adminium fills each of its texts from
 *     its draft as it stands, stamps when and by whom, and locks it. The shop
 *     shows the newest; each order keeps the version its checkout showed.
 *     Publishing takes every draft that differs, and says which.
 *   - The versions of a text are those that changed it; one is viewed, never
 *     edited ("A published version can't be changed, only replaced").
 *   - The EU switch: left alone it follows the studio's country; the owner's
 *     yes or no wins, and "Back to the default" leaves it to the country again.
 *   - A line for shops with more than ten staff (VSBG § 36): they must say
 *     whether they take part in consumer arbitration. No data.
 *
 * FROM 0.2.13 ADMINIUM KEEPS THE TEXTS (Studio › Legal texts, `/studio/legal`)
 * wherever this install's config says so: this screen then links there, keeps
 * the EU switch, and shows the versions the studio published before, read
 * only (Adminium copied them with the same numbers; the orders placed under
 * them keep them). An install not yet updated keeps the editor below.
 *
 * For whoever may write the settings. Orders are never paused. Product
 * research, not legal advice.
 */
import { useState } from "react";
import { ExternalLink, Eye, FilePenLine, Info, Lock, PenLine, Scale } from "lucide-react";

import "./legal-texts.css";

import { useData, useEnv, useRun } from "../env.tsx";
import { useFmt } from "../format.ts";
import { text, type Row } from "../wire.ts";
import type { Person } from "../door.ts";
import { useT, type MessageKey } from "../../i18n/index.tsx";
import { parse, sectionsOf, written } from "@adminiumjs/legal-kit";
import { LegalBlocks } from "../../legal/render.tsx";
import { changedIn, lastChanged, LEGAL_TEXTS, sameText, unpublished, versionsOf, type LegalText, type LegalVersion } from "../../legal/versions.ts";
import { euOn } from "./Legal.tsx";

/** Each text: its name, the shop's address for it, and whether the shop needs it (all but the withdrawal information always; that one while EU is on). */
const TEXTS: Record<LegalText, { name: MessageKey; path: string; needed: (eu: boolean) => boolean }> = {
  legal_notice: { name: "legal.page.legalNotice", path: "/legal-notice", needed: () => true },
  terms: { name: "legal.band.terms", path: "/terms", needed: () => true },
  privacy: { name: "legal.band.privacy", path: "/privacy", needed: () => true },
  withdrawal_info: { name: "studio.lt.withdrawal", path: "/withdrawal", needed: (eu) => eu },
};

/** Whether the person may keep the legal texts: whoever may write the settings, by permission, never a role's name. */
export function legalTextsShown(who: Person): boolean {
  return who.can("settings", "update");
}

/** The text a part of the studio reads as drawn: its sections, numbered at their headings. */
function Drawn({ source, id }: { source: string | null; id: string }) {
  const t = useT();
  if (!written(source)) return <p className="lt-empty">{t("studio.lt.nothing")}</p>;
  return (
    <div className="lt-doc">
      {sectionsOf(parse(source), id).map((s) => (
        <section key={s.id} className="lt-part">
          {s.heading !== null && (
            <h3 className="lt-part-h">
              <span className="lt-n">{String(s.n)}</span>
              {s.heading}
            </h3>
          )}
          <LegalBlocks blocks={s.blocks} />
        </section>
      ))}
    </div>
  );
}

/** "Sells to consumers in the EU": the owner's yes or no, or the studio's country while they said nothing. */
function EuSwitch({ settings }: { settings: Row }) {
  const t = useT();
  const { busy, run } = useRun();
  const eu = euOn(settings);
  const said = settings["sells_eu"];
  const overridden = said !== null && said !== undefined;
  const help = [
    overridden ? t(eu ? "studio.lt.eu.turnedOn" : "studio.lt.eu.turnedOff") : t(eu ? "studio.lt.eu.followsOn" : "studio.lt.eu.followsOff"),
    ...(eu ? [t("studio.lt.eu.needs")] : []),
  ].join(" ");
  const set = (value: boolean | null) => void run(async (door) => {
    await door.saveSettings(settings, { sells_eu: value });
    return t("studio.lt.saved");
  });
  return (
    <section className="st-panel lt-eu" aria-labelledby="lt-eu-h">
      <div className="lt-eu-text">
        <h2 id="lt-eu-h" className="lt-eu-title">
          {t("studio.lt.eu.title")}
        </h2>
        <p className="lt-eu-help" id="lt-eu-help">
          {help}
        </p>
        {overridden && (
          <button type="button" className="lt-linkbtn" disabled={busy} onClick={() => set(null)}>
            {t("studio.lt.eu.reset")}
          </button>
        )}
      </div>
      <button type="button" role="switch" aria-checked={eu} aria-labelledby="lt-eu-h" aria-describedby="lt-eu-help" className="lt-switch" disabled={busy} onClick={() => set(!eu)}>
        <span className="lt-switch-knob" />
      </button>
    </section>
  );
}

function Editor({ which, settings, versions, eu, readOnly = false }: { which: LegalText; settings: Row; versions: LegalVersion[]; eu: boolean; readOnly?: boolean }) {
  const t = useT();
  const fmt = useFmt();
  const { door } = useEnv();
  const { busy, run } = useRun();
  const saved = text(settings[which]) ?? "";
  const [draft, setDraft] = useState(saved);
  const [mode, setMode] = useState<"write" | "preview">("write");
  const [viewing, setViewing] = useState<number | null>(readOnly ? (versions[0]?.version ?? null) : null);
  const meta = TEXTS[which];
  const newest = versions[0];
  const since = lastChanged(versions, which);
  const history = versions.filter((v) => changedIn(versions, v, which));
  const shown = viewing === null ? undefined : versions.find((v) => v.version === viewing);
  const dirty = !sameText(draft, saved);
  // What publishing changes: this draft as typed, and every other draft that differs from the newest version.
  const pending = unpublished({ ...settings, [which]: draft }, versions);
  const others = pending.filter((key) => key !== which);
  const next = (newest?.version ?? 0) + 1;
  const canPublish = door.publishLegal !== undefined && door.who().can("legal_versions", "create");
  const day = (v: LegalVersion | null | undefined) => (v?.publishedAt === null || v?.publishedAt === undefined ? "" : fmt.dayYear(fmt.today(Date.parse(v.publishedAt))));

  const save = () =>
    void run(async (d) => {
      await d.saveSettings(settings, { [which]: draft.trim() === "" ? null : draft });
      return t("studio.lt.saved");
    });
  const publish = () =>
    void run(async (d) => {
      if (dirty) await d.saveSettings(settings, { [which]: draft.trim() === "" ? null : draft });
      const made = await d.publishLegal!();
      setViewing(null);
      return t("studio.lt.publishedToast", { n: String(made["version"] ?? next) });
    });

  return (
    <section className="st-panel lt-editor" aria-labelledby="lt-ed-h">
      <div className="lt-ed-head">
        <h2 id="lt-ed-h" className="lt-ed-title">
          {t(meta.name)}
        </h2>
        <span className="lt-ed-changed">{since === null || !written(newest?.texts[which]) ? t("studio.lt.never") : since.publishedAt === null ? t("studio.lt.sinceVersion", { n: String(since.version) }) : t("studio.lt.changed", { date: day(since) })}</span>
      </div>
      <span className="lt-path">{meta.path}</span>

      {history.length > 0 && (
        <div className="lt-versions">
          <span className="lt-label">{t("studio.lt.versions")}</span>
          <ol className="lt-vlist" role="list">
            {history.map((v) => {
              const current = since !== null && v.version === since.version;
              const on = viewing === v.version;
              return (
                <li key={v.version} className="lt-v" data-current={current || undefined} data-viewing={on || undefined}>
                  <span className="lt-v-n">{t("studio.lt.version", { n: String(v.version) })}</span>
                  {/* The first version an install or an update wrote, from the texts as they stood, has no moment of its own. */}
                  <span className="lt-v-line">{v.publishedAt === null ? t("studio.lt.firstVersion") : v.publishedBy === null ? t("studio.lt.publishedOn", { date: day(v) }) : t("studio.lt.publishedBy", { date: day(v), who: v.publishedBy })}</span>
                  {current && <span className="lt-chip lt-chip--pos">{t("studio.lt.shown")}</span>}
                  <span className="lt-v-lock">
                    <Lock size={12} aria-hidden="true" />
                    {t("studio.lt.locked")}
                  </span>
                  <button type="button" className="st-btn st-btn--small" aria-pressed={on} aria-label={`${t(on ? "studio.lt.showing" : "studio.lt.view")} · ${t("studio.lt.version", { n: String(v.version) })}`} onClick={() => setViewing(on ? null : v.version)}>
                    {t(on ? "studio.lt.showing" : "studio.lt.view")}
                  </button>
                </li>
              );
            })}
          </ol>
          <p className="st-small">{t(readOnly ? "studio.lt.earlier" : "studio.lt.keeps")}</p>
        </div>
      )}

      {shown !== undefined ? (
        <>
          <div className="lt-note" role="note">
            <Lock size={15} aria-hidden="true" />
            <span>{t("studio.lt.lockLine", { n: String(shown.version) })}</span>
            {!readOnly && (
              <button type="button" className="st-btn st-btn--small" onClick={() => setViewing(null)}>
                {t("studio.lt.backToDraft")}
              </button>
            )}
          </div>
          <div className="lt-preview" aria-label={t("studio.lt.version", { n: String(shown.version) })}>
            <Drawn source={shown.texts[which]} id={`lt-v${String(shown.version)}`} />
          </div>
        </>
      ) : readOnly ? null : (
        <>
          {!sameText(draft, newest?.texts[which] ?? null) && (
            <div className="lt-note lt-note--info" role="note">
              <FilePenLine size={15} aria-hidden="true" />
              <span>{t("studio.lt.draftLine")}</span>
            </div>
          )}
          <div className="lt-modes" role="group" aria-label={t("studio.lt.modes")}>
            <button type="button" className="st-filter" aria-pressed={mode === "write"} onClick={() => setMode("write")}>
              <PenLine size={14} aria-hidden="true" />
              {t("studio.lt.write")}
            </button>
            <button type="button" className="st-filter" aria-pressed={mode === "preview"} onClick={() => setMode("preview")}>
              <Eye size={14} aria-hidden="true" />
              {t("studio.lt.preview")}
            </button>
          </div>
          {mode === "write" ? (
            <div className="st-field">
              <label htmlFor="lt-text">{t("studio.lt.text")}</label>
              <textarea
                id="lt-text"
                className="st-input lt-textarea"
                rows={14}
                dir="auto"
                value={draft}
                placeholder={which === "legal_notice" ? t("studio.lt.noticeHint") : undefined}
                aria-describedby="lt-md"
                onChange={(e) => setDraft(e.target.value)}
              />
              <span className="st-small" id="lt-md">
                {t("studio.lt.markdown")}
              </span>
            </div>
          ) : (
            <div className="lt-preview">
              <Drawn source={draft} id="lt-draft" />
            </div>
          )}
          <div className="lt-foot">
            <button type="button" className="st-btn" disabled={busy || !dirty} onClick={save}>
              {t("studio.lt.save")}
            </button>
            {canPublish && (
              <button type="button" className="st-btn st-btn--accent" disabled={busy || pending.length === 0} onClick={publish}>
                {t("studio.lt.publish", { n: String(next) })}
              </button>
            )}
            <span className="st-small lt-foot-note">
              {pending.length === 0
                ? t("studio.lt.upToDate")
                : newest === undefined
                  ? t("studio.lt.publishFirst")
                  : t("studio.lt.publishNote", { n: String(newest.version) })}
              {others.length > 0 && ` ${t("studio.lt.alsoPublishes", { names: others.map((key) => t(TEXTS[key].name)).join(", ") })}`}
            </span>
          </div>
          {TEXTS[which].needed(eu) && !written(newest?.texts[which]) && <p className="st-small lt-needed">{t("studio.lt.neededLine")}</p>}
        </>
      )}
    </section>
  );
}

/** Where Adminium keeps the texts: the owner writes and publishes them in its Studio › Legal texts, and checks the business there. */
function AdminiumNote() {
  const t = useT();
  const { door } = useEnv();
  const at = door.legalTextsAddress?.() ?? null;
  return (
    <div className="lt-note lt-note--info" role="note" data-legal="adminium">
      <ExternalLink size={15} aria-hidden="true" />
      <span>{t("studio.lt.adminium.line")}</span>
      {at !== null && (
        <a className="st-btn st-btn--small st-btn--accent" href={at} target="_top">
          {t("studio.lt.adminium.open")}
        </a>
      )}
    </div>
  );
}

export function LegalTextsScreen() {
  const t = useT();
  const fmt = useFmt();
  const data = useData();
  const settings = data.settings;
  const [which, setWhich] = useState<LegalText>("legal_notice");
  if (settings === null) return null;
  // From 0.2.13 Adminium keeps the texts where this install's config says so: the studio's own versions stay readable.
  const kept = data.adminiumLegal !== undefined && data.adminiumLegal !== null;
  const earlier = versionsOf(data.legalVersions);
  const versions = kept && data.adminiumLegal!.length > 0 ? versionsOf(data.adminiumLegal) : earlier;
  const eu = euOn(settings);
  const drafts = kept ? [] : unpublished(settings, versions);
  return (
    <section className="st-screen lt" aria-labelledby="lt-title">
      <div className="st-head st-head--tight">
        <h1 className="st-h1" id="lt-title">
          {t("studio.lt.title")}
        </h1>
      </div>
      <p className="lt-lead">{t("studio.lt.lead")}</p>
      {kept && <AdminiumNote />}
      <EuSwitch settings={settings} />
      {/* Plan 91 (LEG-13): what the privacy text should say while the studio asks for reviews. */}
      {settings["reviews_on"] === true && (
        <p className="lt-note lt-note--info lt-reviews-line" role="note">
          <Info size={15} aria-hidden="true" />
          <span>{t("studio.lt.reviewsLine")}</span>
        </p>
      )}
      <p className="lt-note lt-note--plain" role="note">
        <Scale size={15} aria-hidden="true" />
        <span>{t("studio.lt.arbitration")}</span>
      </p>
      <div className="lt-grid">
        <nav className="st-panel lt-list" aria-label={t("studio.lt.pages")}>
          {LEGAL_TEXTS.map((key) => {
            const published = versions[0]?.texts[key] ?? null;
            const empty = !written(published);
            const needed = TEXTS[key].needed(eu);
            const since = lastChanged(versions, key);
            const sub =
              !empty && since !== null
                ? since.publishedAt === null
                  ? t("studio.lt.sinceVersion", { n: String(since.version) })
                  : t("studio.lt.changed", { date: fmt.dayYear(fmt.today(Date.parse(since.publishedAt))) })
                : needed
                  ? t("studio.lt.needed")
                  : t("studio.lt.notNeeded");
            return (
              <button key={key} type="button" className="lt-item" aria-current={which === key ? "page" : undefined} onClick={() => setWhich(key)}>
                <span className="lt-item-name">
                  {t(TEXTS[key].name)}
                  {empty && <span className={`lt-chip${needed ? " lt-chip--warn" : ""}`}>{t(needed ? "studio.lt.emptyNeeded" : "studio.lt.empty")}</span>}
                  {drafts.includes(key) && <span className="lt-chip lt-chip--info">{t("studio.lt.draft")}</span>}
                </span>
                <span className="lt-item-sub">{sub}</span>
              </button>
            );
          })}
        </nav>
        {kept ? earlier.length > 0 && <Editor key={`${which}-earlier`} which={which} settings={settings} versions={earlier} eu={eu} readOnly /> : <Editor key={which} which={which} settings={settings} versions={versions} eu={eu} />}
      </div>
    </section>
  );
}
