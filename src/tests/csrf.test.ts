import assert from "node:assert/strict";
import test from "node:test";
import { isTrustedStateChangingRequest } from "../middleware/csrfmiddleware.js";

test("CSRF validation requires an allowed origin and the custom header", () => {
  const originalNodeEnv = process.env.NODE_ENV;
  const originalOrigins = process.env.CORS_ORIGINS;
  const originalClientUrl = process.env.CLIENT_URL;

  process.env.NODE_ENV = "test";
  delete process.env.CORS_ORIGINS;
  delete process.env.CLIENT_URL;

  try {
    assert.equal(isTrustedStateChangingRequest("http://localhost:5173", "1"), true);
    assert.equal(isTrustedStateChangingRequest("http://localhost:5173", undefined), false);
    assert.equal(isTrustedStateChangingRequest("http://localhost:5173", "wrong"), false);
    assert.equal(isTrustedStateChangingRequest(undefined, "1"), false);
    assert.equal(isTrustedStateChangingRequest("https://attacker.example", "1"), false);

    process.env.CORS_ORIGINS = "https://client.example";
    assert.equal(isTrustedStateChangingRequest("https://client.example", "1"), true);
  } finally {
    if (originalNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = originalNodeEnv;
    if (originalOrigins === undefined) delete process.env.CORS_ORIGINS;
    else process.env.CORS_ORIGINS = originalOrigins;
    if (originalClientUrl === undefined) delete process.env.CLIENT_URL;
    else process.env.CLIENT_URL = originalClientUrl;
  }
});
