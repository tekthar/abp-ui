// The guard lists' exports as AbpGuard 0.10.0 writes them, for the export dialog's preview.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { accountCells, groupCells, utcCell } from '../src/areas/guard/exportRules.ts';

test('a time as the file writes it: UTC to the second; nothing for none', () => {
  assert.equal(utcCell('2026-11-29T11:05:09.731+03:00'), '2026-11-29 08:05:09Z');
  assert.equal(utcCell(null), '');
  assert.equal(utcCell('not a time'), '');
});

test("an account's cells: the address mail goes to first, the status as the server names it", () => {
  const cells = accountCells({ username: 'sara', displayName: 'Sara', email: 'old@example.test', mailTo: 'sara@example.test', directoryName: 'Internal', status: 'Locked', lastLoginAt: null, createdAt: '2026-01-02T03:04:05Z' });
  assert.deepEqual(cells, { username: 'sara', displayName: 'Sara', email: 'sara@example.test', directory: 'Internal', status: 'Locked', lastSignIn: '', createdAt: '2026-01-02 03:04:05Z' });
});

test("a group's cells: its source in AbpGuard's words, its counts as text", () => {
  const cells = groupCells({ name: 'Ops', kind: 'standard', description: null, directoryName: 'Internal', isLocal: false, directMemberCount: 3, memberGroupCount: '0' });
  assert.deepEqual(cells, { name: 'Ops', kind: 'standard', description: '', directory: 'Internal', source: 'Synced', members: '3', memberGroups: '0' });
});
