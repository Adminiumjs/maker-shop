/**
 * The studio's own settings (the manifest's `settings`, on the app's settings
 * page): the days it works and the time of day an order still starts that
 * day. Adminium reads both when it dates an order's post-by (`post_by` on
 * each line, `addWorkingDays`); the shop's closures are a table of their own.
 *
 * A week is a comma list of the days, Monday first: Birch Row works Tuesday
 * to Saturday. The cut-off is a 24-hour time: an order placed before five
 * o'clock on a studio day starts that day, one placed after starts the next.
 */
export const STUDIO_DAYS = "studio_days";
export const CUTOFF = "cutoff";
/** The days the studio's own van drives, the same list: what an order's van day is worked out from. */
export const VAN_DAYS = "van_days";

export const SETTINGS = [
  {
    key: STUDIO_DAYS,
    type: "string",
    default: "tue,wed,thu,fri,sat",
    label: { key: "mft.maker.setting.studioDays", fallback: "Studio days" },
    help: { key: "mft.maker.setting.studioDays.help", fallback: "The days the studio works, as a comma list: mon,tue,wed,thu,fri,sat,sun." },
  },
  {
    key: CUTOFF,
    type: "string",
    default: "17:00",
    label: { key: "mft.maker.setting.cutoff", fallback: "Orders start the same day before" },
    help: { key: "mft.maker.setting.cutoff.help", fallback: "A time on a 24-hour clock. An order placed after it starts on the next studio day." },
  },
  {
    key: VAN_DAYS,
    type: "string",
    default: "tue,wed,thu,fri,sat",
    label: { key: "mft.maker.setting.vanDays", fallback: "Our own van's days" },
    help: { key: "mft.maker.setting.vanDays.help", fallback: "The days your own van drives, as a comma list: tue,fri. The checkout names the next one after an order is ready. Used only by a postage service marked as your own van." },
  },
];
