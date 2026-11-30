// The connections area's rules: a scope's query, the counts the API may send as text, and the page a finished sign-in
// goes back to (a path on this site only).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { num, safeReturn, scopeQuery } from '../src/areas/connections/types.ts';

test("a scope's connections take ?scopeId=, the site's none", () => {
  assert.equal(scopeQuery(), '');
  assert.equal(scopeQuery(null), '');
  assert.equal(scopeQuery(''), '');
  assert.equal(scopeQuery('3f2c9a1e-0000-4000-8000-000000000001'), '?scopeId=3f2c9a1e-0000-4000-8000-000000000001');
  assert.equal(scopeQuery('a b'), '?scopeId=a%20b');
});

test('a count reads as a number whether the API sends a number or text', () => {
  assert.equal(num(3), 3);
  assert.equal(num('12'), 12);
  assert.equal(num(null), 0);
  assert.equal(num(undefined), 0);
  assert.equal(num(''), 0);
});

test('a finished sign-in goes back only to a path on this site', () => {
  assert.equal(safeReturn('/admin/connections?tab=2', '/'), '/admin/connections?tab=2');
  assert.equal(safeReturn(null, '/home'), '/home');
  assert.equal(safeReturn('', '/'), '/');
  assert.equal(safeReturn('https://elsewhere.example/', '/'), '/');
  assert.equal(safeReturn('//elsewhere.example/', '/'), '/');
  assert.equal(safeReturn('/\\elsewhere.example/', '/'), '/');
  assert.equal(safeReturn('javascript:alert(1)', '/'), '/');
});
