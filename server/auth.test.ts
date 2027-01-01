import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { checkPassword, createToken, isAdminRequest, verifyToken } from "./auth";

beforeEach(() => {
  process.env.ADMIN_PASSWORD = "test-only-password";
  process.env.SESSION_SECRET = "test-only-secret";
});

test("accepts only the configured password", () => {
  assert.equal(checkPassword("test-only-password"), true);
  assert.equal(checkPassword("wrong"), false);
  assert.equal(checkPassword(undefined), false);
});

test("login is disabled when the password is missing or too short", () => {
  const token = createToken();
  for (const value of ["", "short"]) {
    process.env.ADMIN_PASSWORD = value;
    assert.equal(checkPassword(value), false);
    assert.equal(verifyToken(token), false);
  }
});

test("accepts signed tokens and rejects forged, altered or expired ones", () => {
  const token = createToken();
  assert.equal(isAdminRequest(`Bearer ${token}`), true);
  assert.equal(isAdminRequest(undefined), false);

  // The unsigned format used by earlier versions
  assert.equal(verifyToken(Buffer.from(`admin:${Date.now()}`).toString("base64")), false);

  const signature = token.split(".")[1];
  assert.equal(verifyToken(`${Date.now() + 1e12}.${signature}`), false);
  assert.equal(verifyToken(createToken(Date.now() - 9 * 60 * 60 * 1000)), false);
});

test("changing the password invalidates existing tokens", () => {
  const token = createToken();
  process.env.ADMIN_PASSWORD = "another-test-password";
  assert.equal(verifyToken(token), false);
});
