import test from "node:test";
import assert from "node:assert/strict";
import { isFollowUpDue, nextFollowUpFromDays, parseUntil } from "../utils/followUp.js";

test("a follow-up is due when it is on or before the cut-off", () => {
  const until = new Date("2026-12-27T23:59:59Z");
  assert.equal(isFollowUpDue(new Date("2026-12-27T10:00:00Z"), until), true);
  assert.equal(isFollowUpDue(new Date("2026-12-20T10:00:00Z"), until), true);
  assert.equal(isFollowUpDue(new Date("2026-12-28T00:00:00Z"), until), false);
  assert.equal(isFollowUpDue(null, until), false);
  assert.equal(isFollowUpDue(undefined, until), false);
});

test("parseUntil uses the browser value and falls back to end of UTC day", () => {
  assert.equal(parseUntil("2026-12-27T18:59:59.000Z").toISOString(), "2026-12-27T18:59:59.000Z");
  const fallback = parseUntil("not a date", new Date("2026-12-27T05:00:00Z"));
  assert.equal(fallback.toISOString(), "2026-12-27T23:59:59.999Z");
});

test("nextFollowUpFromDays validates the number of days", () => {
  const now = new Date("2026-12-27T00:00:00Z");
  assert.equal((nextFollowUpFromDays(7, now) as Date).toISOString(), "2027-01-03T00:00:00.000Z");
  assert.equal(nextFollowUpFromDays(0, now), null);
  assert.equal(nextFollowUpFromDays(undefined, now), null);
  assert.equal(nextFollowUpFromDays(-1, now), "invalid");
  assert.equal(nextFollowUpFromDays(2.5, now), "invalid");
  assert.equal(nextFollowUpFromDays(9999, now), "invalid");
});
