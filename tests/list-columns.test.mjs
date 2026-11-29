// A list's columns as a reader picks them (the list toolbar's Columns, ADR 0109 amendment).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { columnsToKeep, loadColumns, mergeColumns, saveColumns, tableColumns } from '../src/lists/columns.ts';

const offered = ['displayName', 'email', 'directory', 'status'];

test('nothing kept: the defaults, in the list order', () => {
  assert.deepEqual(mergeColumns(null, offered, ['directory']), ['displayName', 'email', 'status']);
});

test("the reader's order and hidden columns; one the list no longer has is left out", () => {
  const kept = { order: ['status', 'gone', 'email', 'displayName', 'directory'], hidden: ['displayName', 'gone'] };
  assert.deepEqual(mergeColumns(kept, offered, []), ['status', 'email', 'directory']);
});

test('a column added since takes its default place and default visibility', () => {
  // Kept before "lastSignIn" existed: it comes after "status", the column before it in the list, and shows.
  const kept = columnsToKeep(['status', 'displayName'], ['displayName', 'email', 'status']);
  assert.deepEqual(kept, { order: ['status', 'displayName', 'email'], hidden: ['email'] });
  assert.deepEqual(mergeColumns(kept, ['displayName', 'email', 'status', 'lastSignIn'], []), ['status', 'lastSignIn', 'displayName']);
  // Hidden by default, a new column stays hidden; one the reader hid stays hidden even if the default changes.
  assert.deepEqual(mergeColumns(kept, ['displayName', 'email', 'status', 'lastSignIn'], ['lastSignIn']), ['status', 'displayName']);
  // A new first column goes first.
  assert.deepEqual(mergeColumns(kept, ['key', 'displayName', 'email', 'status'], []), ['key', 'status', 'displayName']);
});

test('storage that refuses or holds something else: nothing kept, and keeping says it failed', () => {
  const throwing = { getItem: () => { throw new Error('SecurityError'); }, setItem: () => { throw new Error('QuotaExceededError'); } };
  assert.equal(loadColumns(throwing, 'k'), null);
  assert.equal(saveColumns(throwing, 'k', { order: [], hidden: [] }), false);
  assert.equal(loadColumns(null, 'k'), null);
  assert.equal(loadColumns({ getItem: () => '{"shown":["email"]}', setItem() {} }, 'k'), null, 'an older shape');
  assert.equal(loadColumns({ getItem: () => 'not json', setItem() {} }, 'k'), null);
  const box = new Map();
  const storage = { getItem: (k) => box.get(k) ?? null, setItem: (k, v) => box.set(k, v) };
  assert.equal(saveColumns(storage, 'k', { order: ['email', 'status'], hidden: ['status'] }), true);
  assert.deepEqual(loadColumns(storage, 'k'), { order: ['email', 'status'], hidden: ['status'] });
});

test('the columns that always show keep their place, and stay when every other one is hidden', () => {
  const all = ['username', 'displayName', 'email', 'status', 'actions'].map((id) => ({ id }));
  const always = new Set(['username', 'actions']);
  assert.deepEqual(tableColumns(all, always, ['status', 'displayName']).map((c) => c.id), ['username', 'status', 'displayName', 'actions']);
  assert.deepEqual(tableColumns(all, always, []).map((c) => c.id), ['username', 'actions']);
  assert.deepEqual(tableColumns(all, new Set(), ['email']).map((c) => c.id), ['email']);
});
