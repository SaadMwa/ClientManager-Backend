import assert from "node:assert/strict";
import test from "node:test";
import { normalizeWhatsAppNumber } from "../utils/whatsapp.js";

test("normalizes Pakistani WhatsApp mobile formats to E.164", () => {
  assert.deepEqual(normalizeWhatsAppNumber("03001234567"), {
    valid: true,
    normalized: "+923001234567",
  });
  assert.deepEqual(normalizeWhatsAppNumber("(0300) 123-4567"), {
    valid: true,
    normalized: "+923001234567",
  });
  assert.deepEqual(normalizeWhatsAppNumber("+92 300 123 4567"), {
    valid: true,
    normalized: "+923001234567",
  });
});

test("preserves valid international E.164 WhatsApp numbers", () => {
  assert.deepEqual(normalizeWhatsAppNumber("+1 (202) 555-0100"), {
    valid: true,
    normalized: "+12025550100",
  });
});

test("allows an omitted number and rejects invalid WhatsApp numbers", () => {
  assert.deepEqual(normalizeWhatsAppNumber(undefined), { valid: true });
  assert.deepEqual(normalizeWhatsAppNumber(""), { valid: true });
  assert.deepEqual(normalizeWhatsAppNumber("03001234"), { valid: false });
  assert.deepEqual(normalizeWhatsAppNumber("+9203001234567"), { valid: false });
  assert.deepEqual(normalizeWhatsAppNumber("not a number"), { valid: false });
});
