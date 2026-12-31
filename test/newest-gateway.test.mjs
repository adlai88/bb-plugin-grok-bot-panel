import assert from 'node:assert/strict';
import test from 'node:test';
import { createCipheriv, pbkdf2Sync } from 'node:crypto';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadGrokBotGatewaySession } from '../local/donor/app-session.js';

const home = mkdtempSync(join(tmpdir(), 'grok-panel-gateway-'));
const appData = join(home, 'Library/Application Support/Grok Bot');
mkdirSync(appData, { recursive: true });
const password = 'fixture-keychain-password';
const key = pbkdf2Sync(password, 'saltysalt', 1003, 16, 'sha1');
function entry(token, savedAtMs) {
  const cipher = createCipheriv('aes-128-cbc', key, Buffer.alloc(16, 32));
  const text = JSON.stringify({ baseUrl: 'http://127.0.0.1:9', token });
  return { savedAtMs, encrypted: Buffer.concat([Buffer.from('v10'), cipher.update(text), cipher.final()]).toString('base64') };
}
function load(...list) {
  writeFileSync(join(appData, 'gateway-descriptor.json'), JSON.stringify({ version: 4, entries: Object.fromEntries(list.map((e, i) => ['k' + i, e])) }));
  return loadGrokBotGatewaySession({ platform: 'darwin', home, getKeychainPassword: () => password }).gatewayToken;
}

test('the last saved gateway wins, in either order', () => {
  assert.equal(load(entry('old', 1), entry('new', 2)), 'new');
  assert.equal(load(entry('new', 2), entry('old', 1)), 'new');
});

test('gateways with no order are still refused', () => {
  assert.throws(() => load(entry('a'), entry('b')), /multiple saved/);
});
