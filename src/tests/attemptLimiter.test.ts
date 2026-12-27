import test from "node:test";
import assert from "node:assert/strict";
import { createAttemptLimiter } from "../utils/attemptLimiter.js";

test("blocks after the maximum number of attempts in a window", () => {
  const limiter = createAttemptLimiter({ max: 3, windowMs: 1000 });
  assert.equal(limiter.attempt("a", 0), true);
  assert.equal(limiter.attempt("a", 1), true);
  assert.equal(limiter.attempt("a", 2), true);
  assert.equal(limiter.attempt("a", 3), false);
});

test("keys are counted separately", () => {
  const limiter = createAttemptLimiter({ max: 1, windowMs: 1000 });
  assert.equal(limiter.attempt("a", 0), true);
  assert.equal(limiter.attempt("b", 0), true);
  assert.equal(limiter.attempt("a", 1), false);
});

test("allows attempts again after the window passes", () => {
  const limiter = createAttemptLimiter({ max: 1, windowMs: 1000 });
  assert.equal(limiter.attempt("a", 0), true);
  assert.equal(limiter.attempt("a", 500), false);
  assert.equal(limiter.attempt("a", 1001), true);
});

test("reset clears the count for a key", () => {
  const limiter = createAttemptLimiter({ max: 1, windowMs: 1000 });
  assert.equal(limiter.attempt("a", 0), true);
  limiter.reset("a");
  assert.equal(limiter.attempt("a", 1), true);
});
