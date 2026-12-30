import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import childProcess from "node:child_process";
import { syncBuiltinESMExports } from "node:module";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

// The marker lives in the temp dir and the client reads HOME, so isolate both before loading.
const home = mkdtempSync(join(tmpdir(), "grok-panel-keychain-"));
process.env.TMPDIR = home;
process.env.HOME = home;
for (const name of ["GROK_BOT_GATEWAY_URL", "GROK_BOT_GATEWAY_TOKEN", "CURSOR_ACCESS_TOKEN"]) delete process.env[name];
const marker = join(home, "grok-bot-panel-keychain-blocked");

const session = await import("../local/donor/app-session.js");
const { KEYCHAIN_BLOCKED, KEYCHAIN_WAITING } = await import("../local/keychain-messages.js");
const { unlockKeychain, readKeychainPassword, clearKeychainPasswordCache } = session;
const blocked = { message: KEYCHAIN_BLOCKED };

beforeEach(() => { clearKeychainPasswordCache(); rmSync(marker, { force: true }); });

function reader(outcome) {
  const read = async () => { read.calls += 1; return outcome(); };
  read.calls = 0;
  return read;
}
const deny = () => { throw new Error("denied"); };

test("a denied prompt is not shown again until Reconnect", async () => {
  const read = reader(deny);
  const options = { platform: "darwin", read };
  await assert.rejects(unlockKeychain(options), blocked);
  await assert.rejects(unlockKeychain(options), blocked);
  await assert.rejects(unlockKeychain(options), blocked);
  assert.equal(read.calls, 1);

  const allowed = reader(() => "pw");
  await unlockKeychain({ platform: "darwin", read: allowed, retry: true });
  assert.equal(allowed.calls, 1);
  assert.equal(readKeychainPassword("darwin"), "pw");
  assert.equal(existsSync(marker), false);
});

test("a denial survives a process restart", async () => {
  await assert.rejects(unlockKeychain({ platform: "darwin", read: reader(deny) }), blocked);
  const restarted = await import("../local/donor/app-session.js?restarted");
  const read = reader(() => "pw");
  await assert.rejects(restarted.unlockKeychain({ platform: "darwin", read }), blocked);
  assert.equal(read.calls, 0);
});

test("a process killed while the prompt is open does not ask again", async () => {
  const killed = await import("../local/donor/app-session.js?killed");
  void killed.unlockKeychain({ platform: "darwin", read: () => new Promise(() => {}), waitMs: 1 }).catch(() => {});
  const restarted = await import("../local/donor/app-session.js?after-kill");
  const read = reader(() => "pw");
  await assert.rejects(restarted.unlockKeychain({ platform: "darwin", read }), blocked);
  assert.equal(read.calls, 0);
});

test("callers share one open prompt, stop waiting, and pick up a late answer", async () => {
  const late = await import("../local/donor/app-session.js?late");
  let answer, calls = 0;
  const read = () => { calls += 1; return new Promise((resolve) => { answer = resolve; }); };
  const options = { platform: "darwin", read, waitMs: 5 };
  await Promise.all([1, 2, 3].map(() => assert.rejects(late.unlockKeychain(options), { message: KEYCHAIN_WAITING })));
  await assert.rejects(late.unlockKeychain({ ...options, retry: true }), { message: KEYCHAIN_WAITING });
  assert.equal(calls, 1);
  answer("pw");
  await late.unlockKeychain(options);
  assert.equal(late.readKeychainPassword("darwin"), "pw");
});

test("a synchronous macOS read never prompts", () => {
  assert.throws(() => readKeychainPassword("darwin"), blocked);
});

test("connect asks once, and a password that cannot decrypt waits for Reconnect", { skip: process.platform !== "darwin" }, async (t) => {
  const appData = join(home, "Library/Application Support/Grok Bot");
  mkdirSync(appData, { recursive: true });
  const encrypted = Buffer.concat([Buffer.from("v10"), Buffer.alloc(16, 1)]).toString("base64");
  writeFileSync(join(appData, "gateway-descriptor.json"), JSON.stringify({ version: 1, encrypted }));
  let calls = 0;
  const mock = t.mock.method(childProcess, "execFile", (bin, args, options, done) => {
    assert.equal(bin, "/usr/bin/security");
    calls += 1;
    done(null, "wrong-password\n");
  });
  syncBuiltinESMExports();
  t.after(() => { mock.mock.restore(); syncBuiltinESMExports(); });
  const { connect } = await import("../local/client.ts");
  await assert.rejects(connect());
  await assert.rejects(connect(), blocked);
  await assert.rejects(connect(), blocked);
  assert.equal(calls, 1);
});
