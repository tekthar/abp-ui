// guard › Accounts' rules (UI round 10's People boards): what an account's menu offers, a status change, a new
// account's body, and the people typed into an invitation.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { accountActions, createAccountBody, MAX_INVITES, parseInvitees, statusChange } from '../src/areas/guard/accountRules.ts';

const person = { id: 'a1', status: 'Active', lastLoginAt: '2026-11-20T08:00:00Z', email: 'sara@example.com' };

test("a person who signed in: edit, a reset, deactivate; never delete", () => {
  assert.deepEqual(accountActions(person), ['edit', 'resetPassword', 'deactivate']);
  assert.deepEqual(accountActions({ ...person, email: null }), ['edit', 'deactivate']);
  assert.deepEqual(accountActions({ ...person, status: 'Locked' }), ['edit', 'resetPassword', 'deactivate']);
});

test('an inactive one is activated; no reset while it can\'t sign in', () => {
  assert.deepEqual(accountActions({ ...person, status: 'Inactive' }), ['edit', 'activate']);
});

test('one invited and not signed in yet: the invitation again, and delete (cancelling it)', () => {
  const invited = { ...person, lastLoginAt: null, invited: true };
  assert.deepEqual(accountActions(invited), ['edit', 'resendInvitation', 'deactivate', 'delete']);
});

test('service accounts: no reset or delete; an agent is not deactivated here', () => {
  const service = { ...person, lastLoginAt: null, isService: true };
  assert.deepEqual(accountActions(service), ['edit', 'deactivate']);
  assert.deepEqual(accountActions({ ...service, isAgent: true }), ['edit']);
});

test("one's own account is only edited; a merged one offers nothing", () => {
  assert.deepEqual(accountActions(person, 'a1'), ['edit']);
  assert.deepEqual(accountActions({ ...person, mergedIntoId: 'a2' }), []);
});

test("AbpGuard's rights narrow the facts, and never widen them", () => {
  const never = { ...person, lastLoginAt: null };
  assert.deepEqual(accountActions(never, null, { update: true, resetPassword: true, deactivate: true, delete: true }), ['edit', 'resetPassword', 'deactivate', 'delete']);
  assert.deepEqual(accountActions(never, null, { update: false, resetPassword: false, deactivate: false, delete: false }), []);
  assert.deepEqual(accountActions(person, null, { delete: true, deactivate: true, update: true }), ['edit', 'deactivate']);
});

test('a status change: deactivate, activate, nothing, and a lock left to its page', () => {
  assert.equal(statusChange('Active', 'Inactive'), 'deactivate');
  assert.equal(statusChange('Inactive', 'Active'), 'activate');
  assert.equal(statusChange('Active', 'Active'), null);
  assert.equal(statusChange('Inactive', 'Inactive'), null);
  assert.equal(statusChange('Locked', 'Inactive'), null);
});

test("a new account's body: trimmed, no address is none, the directory only when chosen", () => {
  assert.deepEqual(createAccountBody({ username: ' sara ', displayName: ' Sara ', email: ' ', password: ' pw ', directoryId: '' }), {
    username: 'sara', displayName: 'Sara', email: null, password: ' pw ',
  });
  assert.deepEqual(createAccountBody({ username: 's', displayName: 'S', email: 's@x.io', password: 'p', directoryId: 'd2' }).directoryId, 'd2');
});

test('invitees: lines, commas or semicolons; a name in front of an address in brackets; each address once', () => {
  const { people, wrong } = parseInvitees('sara@example.com\n"Omar Haddad" <omar@example.com>; Lina <lina@example.com>, SARA@example.com\nnot an address\n\n');
  assert.deepEqual(people, [
    { email: 'sara@example.com' },
    { email: 'omar@example.com', displayName: 'Omar Haddad' },
    { email: 'lina@example.com', displayName: 'Lina' },
  ]);
  assert.deepEqual(wrong, ['not an address']);
  assert.deepEqual(parseInvitees('  '), { people: [], wrong: [] });
  // A right-to-left keyboard's comma separates too.
  assert.deepEqual(parseInvitees('a@example.com، b@example.com').people, [{ email: 'a@example.com' }, { email: 'b@example.com' }]);
  assert.equal(MAX_INVITES, 50);
});
