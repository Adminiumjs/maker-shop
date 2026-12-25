/**
 * What the app's three roles do on the studio's screens: the owner
 * everything; the maker the bench, the proofs and a product's lettering; the
 * packer the post. A button shows by the role, and the role's grants and
 * limits are what refuse the write: a hidden button is not a lock.
 *
 * A server that names no roles (an older one) shows every button, and refuses
 * what it refuses.
 */
import type { Person } from "./door.ts";
import { ROLE_PANELS, type PanelId } from "../manifest/panels.ts";

const has = (who: Person, ...roles: string[]) => who.roles.length === 0 || roles.some((r) => who.roles.includes(r));

/** Moves a line along the bench, marks pieces made or ready, records a spoil. */
export const mayMake = (who: Person): boolean => has(who, "owner", "maker") && who.can("order_lines", "update");

/** Takes the post office run. */
export const mayPost = (who: Person): boolean => has(who, "owner", "packer") && who.can("orders", "update");

/** Corrects a customer's phone number on an order: the owner's, as the role's limits say. */
export const mayFixPhone = (who: Person): boolean => has(who, "owner") && who.can("orders", "update");

/** Puts right where an order with the studio's own van goes, sets the van up and says an order was handed over after all: the owner's. */
export const mayKeepVan = (who: Person): boolean => has(who, "owner") && who.can("orders", "update");

/** Finds a customer and erases what the studio keeps of them, on Adminium's privacy page (the owner's `privacy:@:people`). */
export const mayErase = (who: Person): boolean => who.roles.includes("owner");

/** Chooses the days the studio closes, on Holiday calendars' own settings (the owner's `addOn:holiday-calendars:settings`). */
export const mayKeepClosedDays = (who: Person): boolean => who.roles.includes("owner");

/** Reads the customers and what they were charged. */
export const mayReadCustomers = (who: Person): boolean => who.can("customers", "read");

/**
 * Opens one of the Customiser's panels on the studio's screens: the role
 * holds it (`ROLE_PANELS`). Adminium serves the panel's code only to a role
 * that holds it; this keeps the way to it off the screen of anyone else.
 */
export const mayOpenPanel = (who: Person, panel: PanelId): boolean =>
  who.roles.length === 0 || who.roles.some((role) => ROLE_PANELS[role]?.includes(panel) === true);
