// Helpers for client follow-up reminders.

export const MAX_FOLLOW_UP_DAYS = 365;

/** Parses the optional "until" cut-off sent by the browser (end of the user's local day). */
export const parseUntil = (value: unknown, now: Date = new Date()): Date => {
  if (typeof value === "string" && value) {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }
  // Fallback: end of the current UTC day
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 23, 59, 59, 999));
};

/** A follow-up is due when it is set and falls on or before the cut-off. */
export const isFollowUpDue = (next: Date | null | undefined, until: Date): boolean =>
  !!next && next.getTime() <= until.getTime();

/** Returns the next follow-up date `days` from now, or null when days is 0 / not given. */
export const nextFollowUpFromDays = (days: unknown, now: Date = new Date()): Date | null | "invalid" => {
  if (days === undefined || days === null || days === 0) return null;
  const n = Number(days);
  if (!Number.isInteger(n) || n < 0 || n > MAX_FOLLOW_UP_DAYS) return "invalid";
  if (n === 0) return null;
  return new Date(now.getTime() + n * 86_400_000);
};
