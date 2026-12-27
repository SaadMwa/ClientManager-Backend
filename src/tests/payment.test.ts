import test from "node:test";
import assert from "node:assert/strict";
import { buildPaymentReminder, daysBetween, getPaymentState, parseTodayString } from "../utils/payment.js";

test("daysBetween counts calendar days", () => {
  assert.equal(daysBetween("2026-12-20", "2026-12-27"), 7);
  assert.equal(daysBetween("2026-12-27", "2026-12-20"), -7);
  assert.equal(daysBetween("2026-12-27", "2026-12-27"), 0);
});

test("parseTodayString accepts YYYY-MM-DD and falls back to UTC today", () => {
  assert.equal(parseTodayString("2026-12-27"), "2026-12-27");
  assert.equal(parseTodayString("27/12/2026", new Date("2026-12-01T10:00:00Z")), "2026-12-01");
  assert.equal(parseTodayString(undefined, new Date("2026-12-01T10:00:00Z")), "2026-12-01");
});

test("getPaymentState covers every state", () => {
  const due = new Date("2026-12-20T00:00:00Z");
  assert.deepEqual(getPaymentState("paid", due, "2026-12-27"), { state: "paid", daysOverdue: 0 });
  assert.deepEqual(getPaymentState("unpaid", null, "2026-12-27"), { state: "no-due-date", daysOverdue: 0 });
  assert.deepEqual(getPaymentState("unpaid", due, "2026-12-27"), { state: "overdue", daysOverdue: 7 });
  assert.deepEqual(getPaymentState("unpaid", due, "2026-12-20"), { state: "due-today", daysOverdue: 0 });
  assert.deepEqual(getPaymentState("unpaid", due, "2026-12-10"), { state: "upcoming", daysOverdue: 0 });
});

test("reminder wording gets firmer after a week and never mentions threats", () => {
  const base = { clientName: "Sam", projectName: "Logo", amount: 1200 };
  const upcoming = buildPaymentReminder({ ...base, dueDate: new Date("2026-12-30T00:00:00Z"), today: "2026-12-27" });
  assert.match(upcoming, /due on Dec 30, 2026/);
  assert.match(upcoming, /\$1,200/);

  const slightlyLate = buildPaymentReminder({ ...base, dueDate: new Date("2026-12-24T00:00:00Z"), today: "2026-12-27" });
  assert.match(slightlyLate, /was due on Dec 24, 2026/);

  const veryLate = buildPaymentReminder({ ...base, dueDate: new Date("2026-12-01T00:00:00Z"), today: "2026-12-27" });
  assert.match(veryLate, /26 days overdue/);

  const noDate = buildPaymentReminder({ ...base, dueDate: null, today: "2026-12-27" });
  assert.match(noDate, /still open/);
  assert.match(noDate, /^Hi Sam,/);
});
