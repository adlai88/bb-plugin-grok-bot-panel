import { test } from "node:test";
import assert from "node:assert/strict";
import { readKeychainPassword, clearKeychainPasswordCache } from "../local/donor/app-session.js";

test("keychain password is read once per process", () => {
  clearKeychainPasswordCache();
  let calls = 0;
  const read = () => { calls += 1; return "pw"; };
  assert.equal(readKeychainPassword("darwin", read), "pw");
  assert.equal(readKeychainPassword("darwin", read), "pw");
  assert.equal(readKeychainPassword("darwin", read), "pw");
  assert.equal(calls, 1);
});

test("a failed read is not cached", () => {
  clearKeychainPasswordCache();
  let calls = 0;
  const failing = () => { calls += 1; throw new Error("denied"); };
  assert.throws(() => readKeychainPassword("darwin", failing));
  assert.throws(() => readKeychainPassword("darwin", failing));
  assert.equal(calls, 2);
});

test("clearing the cache forces a fresh read", () => {
  clearKeychainPasswordCache();
  let calls = 0;
  const read = () => { calls += 1; return "pw" + calls; };
  assert.equal(readKeychainPassword("darwin", read), "pw1");
  clearKeychainPasswordCache();
  assert.equal(readKeychainPassword("darwin", read), "pw2");
});
