// The notify area's rules: the mail log's query, what a settings save sends, and the line that says how mail goes out.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mailLogQuery, mailModeText, mailSettingsBody, num } from '../src/areas/notify/types.ts';

test("the mail log's query pages by 50 and adds a status and text only when given", () => {
  assert.equal(mailLogQuery({ skip: 0 }), '/mail/log?skip=0&take=50');
  assert.equal(mailLogQuery({ skip: 100, status: 'failed', q: '  a@b.example ' }), '/mail/log?skip=100&take=50&status=failed&q=a%40b.example');
  assert.equal(mailLogQuery({ skip: -5, status: '', q: '   ' }), '/mail/log?skip=0&take=50');
});

test('a save sends the port as a number and a password only when one was typed', () => {
  const form = { enabled: true, host: ' smtp.example.com ', port: '', security: 'tls', username: '', password: '', clearPassword: false, fromAddress: 'n@example.com', fromName: ' ' };
  assert.deepEqual(mailSettingsBody(form), {
    enabled: true, host: 'smtp.example.com', port: 587, security: 'tls', username: null, password: null, clearPassword: false,
    fromAddress: 'n@example.com', fromName: null,
  });
  assert.equal(mailSettingsBody({ ...form, port: '2525', password: 'p' }).port, 2525);
  assert.equal(mailSettingsBody({ ...form, password: 'p' }).password, 'p');
});

test('the mode line says the server switched mail off before anything saved', () => {
  assert.equal(mailModeText({ mode: 'smtp', disabledByServer: false }), 'modeSmtp');
  assert.equal(mailModeText({ mode: 'pickup', disabledByServer: false }), 'modePickup');
  assert.equal(mailModeText({ mode: 'off', disabledByServer: false }), 'modeOff');
  assert.equal(mailModeText({ mode: 'pickup', disabledByServer: true }), 'modeDisabledPickup');
  assert.equal(mailModeText({ mode: 'smtp', disabledByServer: true }), 'modeDisabledOff');
});

test('counts read as numbers whether sent as numbers or text', () => {
  assert.equal(num('7'), 7);
  assert.equal(num(null), 0);
});
