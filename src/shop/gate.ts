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
 * A sign-in link (or its code) for another surface, used on this one, is
 * refused having spent nothing (`SURFACE_ELSEWHERE`) with that surface's
 * address: the shop goes there, to the same link.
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
 * Go to another customer surface's address (`home`, as Adminium refused a sign-in link with it, having spent nothing),
 * with `path` after it (`c#<token>`, where the same link opens): true when the page is leaving. An address the shop
 * cannot read, or the very place the page already is, is stayed on. The address is Adminium's own answer, never one
 * typed or read from the page's address.
 */
export function leaveForHome(home: string | null | undefined, path = "", here: Pick<Location, "origin" | "pathname"> = window.location): boolean {
  if (typeof home !== "string" || home === "") return false;
  let url: URL;
  try {
    url = new URL(home);
  } catch {
    return false;
  }
  if ((url.protocol !== "https:" && url.protocol !== "http:") || url.username !== "" || url.password !== "") return false;
  const base = url.pathname.endsWith("/") ? url.pathname : `${url.pathname}/`;
  if (url.origin === here.origin && `${here.pathname}/`.startsWith(base)) return false;
  leaving.to(`${url.origin}${base}${path}`);
  return true;
}

/** Signed in: the shop read again here with its gate lifted. */
export async function signedIn(): Promise<void> {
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
    // A code for another customer surface: refused here, spent nothing; the shopper signs in there.
    if (leaveForHome(after.linkElsewhere?.() ?? null)) return "failed";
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
