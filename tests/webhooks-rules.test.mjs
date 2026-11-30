// The webhooks area's rules: where the site's and a scope's webhooks are, what a save sends, and a payload laid out.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { prettyPayload, webhookBody, webhooksBase } from '../src/areas/webhooks/types.ts';

test("the site's webhooks are at paths.webhooks, a scope's under the host's prefix or the package's", () => {
  assert.equal(webhooksBase({ webhooks: '/api/webhooks/' }), '/api/webhooks');
  assert.equal(webhooksBase({ webhooks: '/api/webhooks' }, 'ACME'), '/api/webhooks/scopes/ACME');
  assert.equal(webhooksBase({ webhooks: '/api/webhooks', 'webhooks.scope': '/api/projects/{scope}/webhooks' }, 'A B'), '/api/projects/A%20B/webhooks');
  assert.equal(webhooksBase({ 'webhooks.scope': '/api/projects/{scope}/webhooks' }, 'ACME'), '/api/projects/ACME/webhooks');
  assert.throws(() => webhooksBase({}), /paths/);
});

test("a save sends the name as written in en, trimmed, with the other languages", () => {
  assert.deepEqual(webhookBody({ en: ' Orders ', ar: 'الطلبات' }, ' https://x.example/h ', ['a.b'], 'acc', true), {
    name: 'Orders', names: { en: 'Orders', ar: 'الطلبات' }, url: 'https://x.example/h', events: ['a.b'], actAs: 'acc', enabled: true,
  });
  assert.equal(webhookBody({ ar: 'الطلبات' }, '', [], '', false).name, 'الطلبات');
  assert.deepEqual(webhookBody({}, '', [], '', false).names, {});
});

test('a payload reads laid out when it is JSON, as sent when it is not', () => {
  assert.equal(prettyPayload('{"a":1}'), '{\n  "a": 1\n}');
  assert.equal(prettyPayload('not json'), 'not json');
});
