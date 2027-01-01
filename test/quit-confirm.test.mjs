// Tests for the shared quit confirmation dialog helper.
import test from 'node:test';
import assert from 'node:assert';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { confirmQuit, QUIT_DIALOG } = require('../src/main/quit-confirm.cjs');

test('quit dialog asks 是否退出桌宠？ with a detail line', () => {
  assert.strictEqual(QUIT_DIALOG.title, '退出桌宠');
  assert.strictEqual(QUIT_DIALOG.message, '是否退出桌宠？');
  assert.strictEqual(QUIT_DIALOG.type, 'question');
  assert.strictEqual(QUIT_DIALOG.detail, '退出后桌宠将不再显示。');
  assert.deepStrictEqual(QUIT_DIALOG.buttons, ['确定', '取消']);
  assert.strictEqual(QUIT_DIALOG.defaultId, 1);
  assert.strictEqual(QUIT_DIALOG.cancelId, 1);
});

test('confirmQuit is true only for 确定 (response 0)', async () => {
  const calls = [];
  const fakeDialog = { showMessageBox: async (...args) => { calls.push(args); return { response: 0 }; } };
  assert.strictEqual(await confirmQuit(fakeDialog), true);
  assert.strictEqual(calls.length, 1);
  assert.strictEqual(calls[0].length, 1);
  assert.strictEqual(calls[0][0].message, '是否退出桌宠？');

  const cancel = { showMessageBox: async () => ({ response: 1 }) };
  assert.strictEqual(await confirmQuit(cancel), false);
});

test('confirmQuit parents the dialog to a live window and tolerates errors', async () => {
  const parent = { isDestroyed: () => false };
  const calls = [];
  const fakeDialog = { showMessageBox: async (...args) => { calls.push(args); return { response: 1 }; } };
  assert.strictEqual(await confirmQuit(fakeDialog, parent), false);
  assert.strictEqual(calls[0].length, 2);
  assert.strictEqual(calls[0][0], parent);

  const broken = { showMessageBox: async () => { throw new Error('boom'); } };
  assert.strictEqual(await confirmQuit(broken), false);
});
