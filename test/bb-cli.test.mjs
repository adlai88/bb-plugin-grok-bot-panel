import { test } from "node:test";
import assert from "node:assert/strict";
import { bbFromWorkerPath } from "../local/bb-cli.ts";

const worker = "/Users/me/.bb-machines/example.getbb.app/npm/lib/node_modules/bb-app/host-daemon/dist/bb-plugin-host-worker.mjs";

test("uses the CLI of the install that launched the worker", () => {
  const seen = [];
  const got = bbFromWorkerPath(worker, (p) => { seen.push(p); return p.endsWith("/npm/bin/bb"); });
  assert.deepEqual(got, { cli: "/Users/me/.bb-machines/example.getbb.app/npm/bin/bb", dataDir: "/Users/me/.bb-machines/example.getbb.app" });
});

test("returns null when the worker path is not a BB install", () => {
  assert.equal(bbFromWorkerPath("/usr/local/lib/worker.mjs", () => true), null);
  assert.equal(bbFromWorkerPath(undefined, () => true), null);
});

test("returns null when the install has no CLI", () => {
  assert.equal(bbFromWorkerPath(worker, () => false), null);
});
