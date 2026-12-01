import assert from "node:assert/strict";
import test from "node:test";
import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { protect } from "../middleware/authmiddleware.js";

test("protect rejects a bearer token without an auth cookie", () => {
  const req = {
    cookies: {},
    headers: { authorization: "Bearer legacy-token" },
  } as Request;
  let statusCode = 0;
  let nextCalled = false;
  const res = {
    status(code: number) {
      statusCode = code;
      return this;
    },
    json() {
      return this;
    },
  } as unknown as Response;

  protect(req, res, (() => { nextCalled = true; }) as NextFunction);

  assert.equal(statusCode, 401);
  assert.equal(nextCalled, false);
});

test("protect authenticates a JWT from the token cookie", () => {
  const secret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = "test-secret-with-at-least-32-characters-long";
  const token = jwt.sign({ userId: "user-cookie" }, process.env.JWT_SECRET);
  const req = { cookies: { token }, headers: {} } as unknown as Request;
  let nextCalled = false;
  const res = {} as Response;

  try {
    protect(req, res, (() => { nextCalled = true; }) as NextFunction);
    assert.equal(nextCalled, true);
    assert.deepEqual(req.user, { id: "user-cookie" });
  } finally {
    if (secret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = secret;
  }
});
