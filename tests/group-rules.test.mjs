// guard › Groups' rules (UI round 10's People boards): which groups the dialog edits or deletes, and what it sends.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { canDelete, canEdit, createBody, domainList, formOf, isSystemGroupId, kindTone, updateBody } from '../src/areas/guard/groupRules.ts';

const local = { id: 'g1', isLocal: true, kind: 'standard' };

test('only a group made here is edited in the dialog; a synced or computed one opens its page', () => {
  assert.equal(canEdit(local), true);
  assert.equal(canEdit({ ...local, kind: 'organization' }), true);
  assert.equal(canEdit({ ...local, isLocal: false }), false);
  assert.equal(canEdit({ ...local, kind: 'directory', computed: true }), false);
  assert.equal(canEdit({ ...local, kind: 'ou' }), false);
});

test("AbpGuard's own groups aren't deleted, by their flag or, in a host's row, their fixed ids", () => {
  assert.equal(canDelete(local), true);
  assert.equal(canDelete({ ...local, system: true }), false);
  assert.equal(canDelete({ ...local, id: '00000000-0000-0000-0000-00000000A001' }), false);
  assert.equal(canDelete({ ...local, id: '00000000-0000-0000-0000-00000000a002' }), false);
  assert.equal(canDelete({ ...local, id: '00000000-0000-0000-0000-00000000a002', system: false }), true);
  assert.equal(canDelete({ ...local, isLocal: false }), false);
  assert.equal(isSystemGroupId('g1'), false);
});

test("kinds' tones", () => {
  assert.equal(kindTone('standard'), 'info');
  assert.equal(kindTone('directory'), 'success');
  assert.equal(kindTone('organization'), 'neutral');
  assert.equal(kindTone('ou'), 'neutral');
});

test('domains as typed, by commas or lines', () => {
  assert.deepEqual(domainList(' acme.com, ,acme.sa\nexample.org '), ['acme.com', 'acme.sa', 'example.org']);
  assert.deepEqual(domainList(''), []);
});

const written = { name: 'Procurement', names: { ar: 'المشتريات' } };

test("a new group's body: no description is none; domains only for an organization", () => {
  const form = { ...formOf(), description: '  ' };
  assert.deepEqual(createBody(form, written), { name: 'Procurement', names: { ar: 'المشتريات' }, description: null, kind: 'standard' });
  assert.deepEqual(createBody({ ...form, kind: 'organization', domains: 'acme.com, , acme.sa' }, written), {
    name: 'Procurement', names: { ar: 'المشتريات' }, description: null, kind: 'organization', emailDomains: ['acme.com', 'acme.sa'],
  });
});

test("a change keeps an organization's attributes, and what a group that isn't one has", () => {
  const org = { name: 'Acme', description: 'Customers', kind: 'organization', emailDomains: ['acme.com'], attributes: { 'customer number': '1042' } };
  const form = formOf(org);
  assert.deepEqual(form, { description: 'Customers', kind: 'organization', domains: 'acme.com' });
  assert.deepEqual(updateBody({ ...form, domains: 'acme.com, acme.sa' }, { name: 'Acme', names: {} }, org), {
    name: 'Acme', names: {}, description: 'Customers', attributes: { 'customer number': '1042' }, emailDomains: ['acme.com', 'acme.sa'],
  });
  const group = { name: 'Finance', kind: 'standard', emailDomains: [], attributes: null };
  assert.deepEqual(updateBody({ ...formOf(group), domains: 'ignored.com' }, { name: 'Finance', names: {} }, group), {
    name: 'Finance', names: {}, description: null, attributes: {}, emailDomains: [],
  });
  // A kind made elsewhere is shown as a group in the dialog (it never opens there).
  assert.equal(formOf({ kind: 'ou' }).kind, 'standard');
});
