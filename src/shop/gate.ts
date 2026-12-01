/**
 * The customer surface's gate: what the shop does when Adminium keeps it from
 * the visitor (plan 83, F4; the surfaces design §6).
 *
 *   - closed (the owner switched the surface off, or its key was taken back):
 *     "this shop is closed", with the legal band. Nothing to do.
 *   - sign in (a surface for customers who sign in, or for those the studio
 *     invited): the shop's own sign-in, an e-mail and then the code or the
 *     link Adminium sends to it. Signed in, the shop is read again.
 *   - not invited (signed in, but the address is not on the surface's list):
 *     "ask the studio", with its address where the studio gives one, and a
 *     way to sign in with another address.
 *
 * A sign-in link opened on another surface's domain names that surface's
 * address (`home`): the shop goes there.
 */
import { create } from "zustand";

import type { CodeAnswer } from "./after-port.ts";
import { isShopError } from "./port.ts";
import { reopenShop, useShop } from "./store.ts";

export type GateError = "emailEmpty" | "emailShape" | "unreachable" | "noMail" | "short" | "wrong" | "spent" | "locked";

export interface GateForm {
  step: "email" | "sent";
  email: string;
  code: string;
  err: GateError | null;
  busy: boolean;
}

const NO_FORM: GateForm = { step: "email", email: "", code: "", err: null, busy: false };

export const useGate = create<GateForm>(() => ({ ...NO_FORM }));

const set = (patch: Partial<GateForm>) => useGate.setState(patch);
const get = () => useGate.getState();

/** For tests: the form as a new page has it. */
export function resetGate(): void {
  useGate.setState({ ...NO_FORM }, true);
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function language(): string {
  return document.documentElement.getAttribute("lang") ?? "en-US";
}

function door() {
  return useShop.getState().port?.after() ?? null;
}

export function typeGate(patch: Partial<Pick<GateForm, "email" | "code">>): void {
  set({ ...patch, err: null });
}

/** The page's way to another customer surface's address: the browser's own navigation (a test stands in for it). */
export const leaving = {
  to: (url: string): void => window.location.assign(url),
};

/**
 * Leave for the surface a sign-in link opened a session on, when it is not this one (Adminium's `home`, on another
 * origin): true when the page is leaving. An address the shop cannot read, or on this origin, is stayed on. The
 * address is Adminium's own answer, never one typed or read from the page's address.
 */
export function leaveForHome(home: string | null | undefined, origin: string = window.location.origin): boolean {
  if (typeof home !== "string" || home === "") return false;
  let url: URL;
  try {
    url = new URL(home);
  } catch {
    return false;
  }
  if ((url.protocol !== "https:" && url.protocol !== "http:") || url.username !== "" || url.password !== "" || url.origin === origin) return false;
  leaving.to(url.href.endsWith("/") ? url.href : `${url.href}/`);
  return true;
}

/** Signed in: on to the surface the session is for, or the shop read again here with its gate lifted. */
export async function signedIn(): Promise<void> {
  if (leaveForHome(door()?.homeAfterSignIn?.() ?? null)) return;
  resetGate();
  await reopenShop();
}

/** "Send me a sign-in link": Adminium e-mails a link and a code to the address (the same answer for any address). */
export async function sendLink(): Promise<"sent" | "fix" | "failed"> {
  const after = door();
  const form = get();
  if (after === null || form.busy) return "failed";
  const email = form.email.trim().toLowerCase();
  if (email === "") {
    set({ err: "emailEmpty" });
    return "fix";
  }
  if (!EMAIL.test(email)) {
    set({ err: "emailShape" });
    return "fix";
  }
  set({ busy: true, err: null });
  try {
    await after.requestCode(email, language());
    set({ step: "sent", code: "", busy: false });
    return "sent";
  } catch (error) {
    set({ busy: false, err: isShopError(error) && error.refused.code === "PUBLIC_CODE_UNAVAILABLE" ? "noMail" : "unreachable" });
    return "failed";
  }
}

/** The code from the e-mail, typed back: right, the shopper is signed in and the shop opens. */
export async function enterCode(): Promise<"in" | "fix" | "failed"> {
  const after = door();
  const form = get();
  if (after === null || form.busy) return "failed";
  const code = form.code.replace(/\D/g, "");
  if (code.length !== 6) {
    set({ err: "short" });
    return "fix";
  }
  set({ busy: true, err: null });
  let answered: CodeAnswer;
  try {
    answered = await after.verifyCode(form.email.trim().toLowerCase(), code);
  } catch {
    set({ busy: false, err: "unreachable" });
    return "failed";
  }
  if (!answered.ok) {
    set({ busy: false, err: answered.reason, code: "" });
    return "fix";
  }
  await signedIn();
  return "in";
}

/** "Use a different address": back to the e-mail, what was typed kept. */
export function otherAddress(): void {
  set({ step: "email", code: "", err: null, busy: false });
}

/** Signed in with an address the studio has not invited: signed out, to sign in with another. */
export async function signOutOfGate(): Promise<void> {
  const after = door();
  set({ busy: true });
  try {
    await after?.signOut?.();
  } catch {
    // the session ends on its own; this device forgets it either way
  }
  resetGate();
  useShop.setState({ gate: "sign-in" });
}
