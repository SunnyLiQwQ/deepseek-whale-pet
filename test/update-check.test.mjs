// Tests for the manual update check helpers (pure version math + response handling).
import test from 'node:test';
import assert from 'node:assert';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { parseVersion, compareVersions, isNewer, checkForUpdate } = require('../src/main/update-check.cjs');

test('parseVersion handles prefixes, missing parts and suffixes', () => {
  assert.deepStrictEqual(parseVersion('v0.4.0'), [0, 4, 0]);
  assert.deepStrictEqual(parseVersion('0.5'), [0, 5, 0]);
  assert.deepStrictEqual(parseVersion('1.2.3-beta.1'), [1, 2, 3]);
  assert.strictEqual(parseVersion('abc'), null);
  assert.strictEqual(parseVersion(''), null);
});

test('compareVersions orders numeric parts', () => {
  assert.ok(compareVersions('0.5.0', '0.4.0') > 0);
  assert.ok(compareVersions('0.4.0', '0.5.0') < 0);
  assert.strictEqual(compareVersions('v0.4.0', '0.4.0'), 0);
  assert.ok(compareVersions('0.10.0', '0.9.9') > 0);
  assert.strictEqual(compareVersions('0.4.0', 'invalid'), 0);
});

test('isNewer only accepts strictly newer valid versions', () => {
  assert.strictEqual(isNewer('v0.5.0', '0.4.0'), true);
  assert.strictEqual(isNewer('v0.4.0', '0.4.0'), false);
  assert.strictEqual(isNewer('v0.3.2', '0.4.0'), false);
  assert.strictEqual(isNewer('invalid', '0.4.0'), false);
});

test('checkForUpdate reports a newer release with its notes', async () => {
  let called = null;
  const fakeFetch = async (url, opts) => {
    called = { url, opts };
    return {
      ok: true, status: 200,
      json: async () => ({ tag_name: 'v0.5.0', body: '## 更新内容\n- 新功能', html_url: 'https://github.com/SunnyLiQwQ/deepseek-whale-pet/releases/tag/v0.5.0', published_at: '2027-01-02T00:00:00Z' })
    };
  };
  const r = await checkForUpdate(fakeFetch, { currentVersion: '0.4.0' });
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.hasUpdate, true);
  assert.strictEqual(r.latestVersion, 'v0.5.0');
  assert.strictEqual(r.notes, '## 更新内容\n- 新功能');
  assert.strictEqual(r.url, 'https://github.com/SunnyLiQwQ/deepseek-whale-pet/releases/tag/v0.5.0');
  assert.strictEqual(called.url, 'https://api.github.com/repos/SunnyLiQwQ/deepseek-whale-pet/releases/latest');
  assert.ok(called.opts && called.opts.headers && called.opts.headers.Accept === 'application/vnd.github+json');
});

test('checkForUpdate reports up-to-date when latest equals or is older', async () => {
  for (const tag of ['v0.4.0', 'v0.3.2']) {
    const fakeFetch = async () => ({ ok: true, status: 200, json: async () => ({ tag_name: tag, body: '' }) });
    const r = await checkForUpdate(fakeFetch, { currentVersion: '0.4.0' });
    assert.strictEqual(r.ok, true);
    assert.strictEqual(r.hasUpdate, false);
  }
});

test('checkForUpdate returns friendly errors on HTTP failure / network error', async () => {
  let r = await checkForUpdate(async () => ({ ok: false, status: 404 }), { currentVersion: '0.4.0' });
  assert.strictEqual(r.ok, false);
  assert.match(r.message, /还没有发布版本/);
  r = await checkForUpdate(async () => ({ ok: false, status: 403 }), { currentVersion: '0.4.0' });
  assert.strictEqual(r.ok, false);
  assert.match(r.message, /频率超限|受限/);
  r = await checkForUpdate(async () => { throw new Error('boom'); }, { currentVersion: '0.4.0' });
  assert.strictEqual(r.ok, false);
  assert.match(r.message, /检查更新失败/);
});
