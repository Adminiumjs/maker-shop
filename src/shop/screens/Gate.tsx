/**
 * THE CUSTOMER SURFACE'S GATE (plan 83, F4; P6 C), drawn in place of any
 * screen the visitor may not open:
 *
 *   - closed: "This shop is closed";
 *   - sign in: the e-mail a sign-in link and a code go to, then the code, or
 *     the link from the e-mail (its own page, `/c#…`, stays open);
 *   - not invited: signed in with an address the studio has not asked in,
 *     "ask the studio", and a way to sign in with another address.
 *
 * Each says that the legal pages (and, while the EU parts are on, "Cancel a
 * contract") open without signing in: the legal band under it is unchanged.
 * A rules screen: the shop's own, never a skin's.
 */
import { CircleAlert, Lock, Mail, Store, UserX } from "lucide-react";
import type { ReactNode } from "react";

import { useI18n, type MessageKey } from "../../i18n/index.tsx";
import { enterCode, otherAddress, sendLink, signOutOfGate, typeGate, useGate, type GateError } from "../gate.ts";
import { targetOf } from "../skin/routes.ts";
import { useShop } from "../store.ts";
import { rich } from "../words.tsx";

const ERRORS: Record<GateError, MessageKey> = {
  emailEmpty: "gate.err.emailEmpty",
  emailShape: "after.form.err.emailShape",
  unreachable: "after.err.unreachable",
  noMail: "after.lookup.err.noMail",
  short: "after.code.err.short",
  wrong: "after.code.err.wrong",
  spent: "after.code.err.spent",
  locked: "gate.err.locked",
};

const focusSoon = (id: string) => setTimeout(() => document.getElementById(id)?.focus(), 0);

function Frame({ icon, title, children }: { icon: ReactNode; title: MessageKey; children: ReactNode }) {
  const { t } = useI18n();
  // The owner's name for this surface ("Trade"), above the heading; surface one's is the shop's own.
  const name = useShop((s) => s.surface?.name ?? null);
  const euOn = useShop((s) => s.catalogue?.studio.euOn === true);
  return (
    <section className="sh-screen sa-page sa-page--narrow" aria-labelledby="sh-gate-title" data-gate="">
      <div className="sa-code-head">
        <span className="sa-icon">{icon}</span>
        <div className="sa-col">
          {name !== null && <span className="sa-subtle">{name}</span>}
          <h1 id="sh-gate-title" className="sh-h1 sh-h1--page sa-h1">
            {t(title)}
          </h1>
        </div>
      </div>
      {children}
      <p className="sh-small">{t(euOn ? "gate.legalCancel" : "gate.legal")}</p>
    </section>
  );
}

function Problem({ id, error }: { id: string; error: GateError | null }) {
  const { t } = useI18n();
  if (error === null) return null;
  return (
    <p id={id} role="alert" className="sh-note sh-note--bad">
      <CircleAlert size={16} aria-hidden="true" />
      {t(ERRORS[error])}
    </p>
  );
}

function Closed() {
  const { t } = useI18n();
  return (
    <Frame icon={<Store size={17} aria-hidden="true" />} title="gate.closed.title">
      <p className="sh-small">{t("gate.closed.body")}</p>
    </Frame>
  );
}

function SignIn() {
  const { t } = useI18n();
  const form = useGate();
  const audience = useShop((s) => s.surface?.audience ?? "signed-in");
  const emailError = form.err === "emailEmpty" || form.err === "emailShape" ? form.err : null;
  const send = async () => {
    const done = await sendLink();
    if (done === "sent") focusSoon("sh-gate-code");
    else if (done === "fix") focusSoon("sh-gate-email");
  };
  const enter = async () => {
    if ((await enterCode()) === "fix") focusSoon("sh-gate-code");
  };
  if (form.step === "sent") {
    return (
      <Frame icon={<Mail size={17} aria-hidden="true" />} title="gate.sent.title">
        <div className="sh-card sa-lookup">
          <p className="sh-small" role="status">
            {rich(t, "gate.sent.body", { email: <strong className="sa-strong">{form.email.trim()}</strong> })}
          </p>
          <div className="sh-form-field">
            <label className="sh-form-label" htmlFor="sh-gate-code">
              {t("gate.code")}
            </label>
            <input
              id="sh-gate-code"
              className={form.err === null ? "sh-input sh-mono" : "sh-input sh-input--bad sh-mono"}
              value={form.code}
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              aria-invalid={form.err !== null}
              aria-describedby={form.err === null ? undefined : "sh-gate-code-err"}
              onChange={(e) => typeGate({ code: e.target.value.replace(/\D/g, "").slice(0, 6) })}
              onKeyDown={(e) => e.key === "Enter" && void enter()}
            />
          </div>
          <Problem id="sh-gate-code-err" error={form.err} />
          <div className="sa-row">
            <button type="button" className="sh-button sh-button--accent" aria-busy={form.busy || undefined} onClick={() => void enter()}>
              {form.busy ? t("after.code.checking") : t("gate.enter")}
            </button>
            <button
              type="button"
              className="sa-text-button"
              onClick={() => {
                otherAddress();
                focusSoon("sh-gate-email");
              }}
            >
              {t("gate.other")}
            </button>
          </div>
        </div>
      </Frame>
    );
  }
  return (
    <Frame icon={<Lock size={17} aria-hidden="true" />} title="gate.signIn.title">
      <p className="sh-small">{t(audience === "group" ? "gate.signIn.group" : "gate.signIn.signedIn")}</p>
      <div className="sh-card sa-lookup">
        <div className="sh-form-field">
          <label className="sh-form-label" htmlFor="sh-gate-email">
            {t("gate.email")}
          </label>
          <input
            id="sh-gate-email"
            type="email"
            className={emailError === null ? "sh-input" : "sh-input sh-input--bad"}
            value={form.email}
            inputMode="email"
            autoComplete="email"
            placeholder="you@example.com"
            aria-invalid={emailError !== null}
            aria-describedby={form.err === null ? undefined : "sh-gate-email-err"}
            onChange={(e) => typeGate({ email: e.target.value })}
            onKeyDown={(e) => e.key === "Enter" && void send()}
          />
        </div>
        <Problem id="sh-gate-email-err" error={form.err} />
        <div className="sa-row">
          <button type="button" className="sh-button sh-button--accent" aria-busy={form.busy || undefined} onClick={() => void send()}>
            {form.busy ? t("after.sending") : t("gate.send")}
          </button>
        </div>
      </div>
    </Frame>
  );
}

function NotMember() {
  const { t } = useI18n();
  // The studio's own address, where it gives one that checks out as an address and nothing else.
  const email = useShop((s) => s.catalogue?.studio.email?.trim() || null);
  const mail = email === null ? null : targetOf(`mailto:${email}`);
  const busy = useGate((s) => s.busy);
  return (
    <Frame icon={<UserX size={17} aria-hidden="true" />} title="gate.member.title">
      <p className="sh-small">{t("gate.member.body")}</p>
      <div className="sa-row">
        {mail !== null && (
          <a className="sh-button sh-button--accent" href={mail}>
            {t("gate.member.write")}
          </a>
        )}
        <button type="button" className="sa-text-button" aria-busy={busy || undefined} onClick={() => void signOutOfGate()}>
          {t("gate.member.other")}
        </button>
      </div>
    </Frame>
  );
}

export function GateScreen() {
  const gate = useShop((s) => s.gate);
  if (gate === "sign-in") return <SignIn />;
  if (gate === "not-member") return <NotMember />;
  return <Closed />;
}
