// A list's query as ABP's paging asks it, and a page read from a source in ABP's shape (ADR 0109 amendment).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { abpExportParams, abpListParams, abpListSource, emptyQuery, pageCount } from '../src/lists/list-source.ts';

test('a query as ABP asks it: skip and take, sorting by the server field, the search and the filters set', () => {
  const q = emptyQuery({ page: 3, pageSize: 20, sort: { columnId: 'name', direction: 'desc' }, search: '  lama ', filters: { status: 'active', kind: '' } });
  const p = abpListParams(q, { sortFields: { name: 'displayName' }, fixed: { directoryId: 'd1' } });
  assert.equal(p.get('skipCount'), '40');
  assert.equal(p.get('maxResultCount'), '20');
  assert.equal(p.get('sorting'), 'displayName desc');
  assert.equal(p.get('filter'), 'lama');
  assert.equal(p.get('status'), 'active');
  assert.equal(p.has('kind'), false, 'an empty filter is no filter');
  assert.equal(p.get('directoryId'), 'd1');
  const plain = abpListParams(emptyQuery({ search: ' ' }), { searchParam: 'search' });
  assert.equal(plain.has('sorting'), false);
  assert.equal(plain.has('search'), false);
});

test('a source reads a page in ABP shape; its key names the list, not the page', async () => {
  const asked = [];
  const request = async (path) => (asked.push(path), { totalCount: '42', items: [{ id: 1 }] });
  const source = abpListSource(request, '/accounts/page', { fixed: { status: 'active' } });
  const page = await source.load(emptyQuery({ page: 2 }), new AbortController().signal);
  assert.deepEqual(page, { items: [{ id: 1 }], total: 42, groups: null });
  assert.match(asked[0], /^\/accounts\/page\?status=active&skipCount=25&maxResultCount=25$/);
  assert.equal(source.key, '/accounts/page?status=active');
  assert.equal(pageCount(42, 25), 2);
  assert.equal(pageCount(0, 25), 1);
});

test('a grouped query asks for the group by its server name; a source keeps the groups only while grouped', async () => {
  assert.equal(abpListParams(emptyQuery()).has('groupBy'), false);
  assert.equal(abpListParams(emptyQuery({ groupBy: 'directory' })).get('groupBy'), 'directory');
  assert.equal(abpListParams(emptyQuery({ groupBy: 'state' }), { groupFields: { state: 'status' } }).get('groupBy'), 'status');
  const groups = [{ key: 'Active', label: 'Active', count: 3 }];
  const request = async () => ({ totalCount: 3, items: [], groups });
  const source = abpListSource(request, '/accounts/page');
  assert.deepEqual((await source.load(emptyQuery({ groupBy: 'status' }), new AbortController().signal)).groups, groups);
  assert.equal((await source.load(emptyQuery(), new AbortController().signal)).groups, null, 'not grouped, no groups');
  const older = abpListSource(async () => ({ totalCount: 3, items: [] }), '/accounts/page');
  assert.equal((await older.load(emptyQuery({ groupBy: 'status' }), new AbortController().signal)).groups, null, 'a server that does not group');
});

test("an export asks what the list shows, or every row, with no page, and the reader's columns, headers and separator", () => {
  const q = emptyQuery({ page: 4, sort: { columnId: 'lastSignIn', direction: 'desc' }, search: 'sa', filters: { status: 'Active' }, groupBy: 'status' });
  const options = { sortFields: { lastSignIn: 'lastLoginAt' } };
  const found = abpExportParams(q, { all: false, columns: ['username', 'email'], headers: ['اسم', 'Email, work'], separator: 'semicolon' }, options);
  assert.equal(found.has('skipCount'), false);
  assert.equal(found.has('maxResultCount'), false);
  assert.equal(found.get('sorting'), 'lastLoginAt desc');
  assert.equal(found.get('filter'), 'sa');
  assert.equal(found.get('status'), 'Active');
  assert.equal(found.get('groupBy'), 'status');
  assert.deepEqual(found.getAll('columns'), ['username', 'email']);
  assert.deepEqual(found.getAll('headers'), ['اسم', 'Email, work']);
  assert.equal(found.get('separator'), 'semicolon');
  const all = abpExportParams(q, { all: true, columns: ['username'], headers: ['Username'], separator: 'comma' }, options);
  assert.equal(all.has('filter'), false);
  assert.equal(all.has('status'), false);
  assert.equal(all.get('sorting'), 'lastLoginAt desc', 'every row, in the same order');
});
