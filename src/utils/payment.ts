// Helpers for the payment tracker. Dates are compared as calendar days ("YYYY-MM-DD"),
// so the result does not depend on the server's timezone.

export type PaymentState = "paid" | "no-due-date" | "upcoming" | "due-today" | "overdue";

const DAY_MS = 86_400_000;

export const toDayString = (date: Date) => date.toISOString().slice(0, 10);

/** Accepts "YYYY-MM-DD" from the browser, falls back to today's UTC date. */
export const parseTodayString = (value: unknown, now: Date = new Date()): string =>
  typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : toDayString(now);

/** Whole days from `fromDay` to `toDay` (positive when toDay is later). */
export const daysBetween = (fromDay: string, toDay: string): number => {
  const from = Date.parse(`${fromDay}T00:00:00Z`);
  const to = Date.parse(`${toDay}T00:00:00Z`);
  return Math.round((to - from) / DAY_MS);
};

export const getPaymentState = (
  status: "paid" | "unpaid",
  dueDate: Date | null | undefined,
  today: string
): { state: PaymentState; daysOverdue: number } => {
  if (status === "paid") return { state: "paid", daysOverdue: 0 };
  if (!dueDate) return { state: "no-due-date", daysOverdue: 0 };
  const late = daysBetween(toDayString(dueDate), today);
  if (late > 0) return { state: "overdue", daysOverdue: late };
  if (late === 0) return { state: "due-today", daysOverdue: 0 };
  return { state: "upcoming", daysOverdue: 0 };
};

const formatAmount = (amount: number) =>
  `$${Number.isFinite(amount) ? amount.toLocaleString("en-US", { maximumFractionDigits: 2 }) : "0"}`;

const formatDay = (dueDate: Date) =>
  dueDate.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

/** A polite, copy-and-send payment reminder. Gets firmer after a week overdue. */
export const buildPaymentReminder = (input: {
  clientName: string;
  projectName: string;
  amount: number;
  dueDate: Date | null | undefined;
  today: string;
}): string => {
  const { clientName, projectName, amount, dueDate, today } = input;
  const greeting = `Hi ${clientName || "there"},`;
  const what = `the payment of ${formatAmount(amount)} for "${projectName}"`;
  const state = getPaymentState("unpaid", dueDate, today);

  if (!dueDate) {
    return `${greeting}\n\nI hope you're doing well. A quick note that ${what} is still open. Could you let me know when I can expect it? Thank you!`;
  }

  const due = formatDay(dueDate);
  if (state.state === "upcoming") {
    return `${greeting}\n\nA friendly heads-up that ${what} is due on ${due}. Please let me know if you need anything from my side to process it. Thank you!`;
  }
  if (state.state === "due-today") {
    return `${greeting}\n\nJust a reminder that ${what} is due today (${due}). Thank you!`;
  }
  if (state.daysOverdue <= 7) {
    return `${greeting}\n\nI hope you're doing well. ${what[0]!.toUpperCase()}${what.slice(1)} was due on ${due} and I haven't seen it come through yet. Could you check on it when you get a chance? Thank you!`;
  }
  return `${greeting}\n\n${what[0]!.toUpperCase()}${what.slice(1)} is now ${state.daysOverdue} days overdue (it was due on ${due}). Could you please confirm when it will be sent, or let me know if something is holding it up?\n\nThank you.`;
};
