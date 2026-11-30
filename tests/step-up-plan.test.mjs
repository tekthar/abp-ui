// @abpjs/ui/step-up: which way first and which others (stepUpPlan), for the web's dialog and a phone's sheet alike;
// what the server's refusal asks for (stepUpNeedOf); one ask for every call waiting; what a refused answer means.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { codeDigits, looksLikeCode, stepUpPlan, stepUpRefusal } from '../src/step-up/plan.ts';
import { requestStepUp, setStepUpHandler, stepUpNeedOf } from '../src/host/step-up.ts';

const need = (level, methods, appCodeAlone, code = 'step_up_required') => ({ code, level, methods, appCodeAlone });
const phone = { passkeys: true, passkeyFirstAtAnyLevel: true };
const web = { passkeys: true };
const ways = (plan, stage, codeAsked) => plan.switches(stage, codeAsked).map((s) => `${s.text}>${s.to}`);

test('a phone, passkey first at any level: the nine cases its sheet shows', () => {
  // 1. The password alone.
  let p = stepUpPlan(need('password', [], false), phone);
  assert.equal(p.first, 'confirm');
  assert.deepEqual([...ways(p, 'confirm'), ...ways(p, 'code'), ...ways(p, 'passkey')], []);
  // 2. The password level, with a passkey and an app whose code passes alone.
  p = stepUpPlan(need('password', ['passkey', 'app'], true), phone);
  assert.equal(p.first, 'passkey');
  assert.deepEqual(ways(p, 'passkey'), ['usePassword>confirm']);
  assert.deepEqual(ways(p, 'confirm'), ['usePasskey>passkey', 'useAppCode>code']);
  assert.deepEqual(ways(p, 'confirm', true), ['usePasskey>passkey'], 'no code alone once a code is asked with the password');
  assert.deepEqual(ways(p, 'code'), ['usePasskey>passkey', 'usePassword>confirm']);
  // 3. Strong, a passkey and an app whose code goes with the password.
  p = stepUpPlan(need('strong', ['passkey', 'app'], false), phone);
  assert.equal(p.first, 'passkey');
  assert.equal(p.codeWithPassword, true);
  assert.deepEqual(ways(p, 'passkey'), ['usePasswordAndApp>confirm']);
  assert.deepEqual(ways(p, 'confirm'), ['usePasskey>passkey']);
  // 4. Strong, a passkey and an app whose code passes alone.
  p = stepUpPlan(need('strong', ['passkey', 'app'], true), phone);
  assert.equal(p.first, 'passkey');
  assert.deepEqual(ways(p, 'passkey'), ['useAppCode>code']);
  assert.deepEqual(ways(p, 'code'), ['usePasskey>passkey']);
  // 5. Strong, the app alone: its code, and no way out (as the web's dialog today).
  p = stepUpPlan(need('strong', ['app'], true), phone);
  assert.equal(p.first, 'code');
  assert.deepEqual(ways(p, 'code'), []);
  // 6. Strong, a passkey alone.
  p = stepUpPlan(need('strong', ['passkey'], false), phone);
  assert.equal(p.first, 'passkey');
  assert.deepEqual(ways(p, 'passkey'), []);
  // 7. Strong, but this device can't use a passkey: the password and the app's code.
  p = stepUpPlan(need('strong', ['passkey', 'app'], false), { passkeys: false, passkeyFirstAtAnyLevel: true });
  assert.equal(p.first, 'confirm');
  assert.equal(p.codeWithPassword, true);
  assert.deepEqual(ways(p, 'confirm'), []);
  // 8. A strong factor to set up first, the server says.
  p = stepUpPlan(need('strong', ['passkey', 'app'], true, 'strong_factor_required'), phone);
  assert.equal(p.settingUp, true);
  assert.equal(p.first, 'confirm');
  assert.equal(p.codeAlone, false);
  assert.equal(p.codeWithPassword, false);
  assert.deepEqual(ways(p, 'confirm'), []);
  // 9. Strong, with neither a passkey nor an app: set one up, never the password alone.
  for (const methods of [[], ['password'], ['password', 'email']]) {
    p = stepUpPlan(need('strong', methods, false), phone);
    assert.equal(p.settingUp, true, JSON.stringify(methods));
    assert.equal(p.codeWithPassword, false);
  }
});

test('the web: a passkey first only at the strong level, as its dialog has always asked', () => {
  let p = stepUpPlan(need('password', ['passkey', 'app'], true), web);
  assert.equal(p.first, 'confirm');
  assert.deepEqual(ways(p, 'confirm'), ['useAppCode>code']);
  assert.deepEqual(ways(p, 'code'), ['usePasskey>passkey', 'usePassword>confirm']);
  // Reached from a code: at the password level, the way back is the password.
  assert.deepEqual(ways(p, 'passkey'), ['usePassword>confirm']);
  p = stepUpPlan(need('password', ['passkey', 'app'], false), web);
  assert.deepEqual(ways(p, 'confirm'), []);
  p = stepUpPlan(need('strong', ['passkey', 'app'], false), web);
  assert.equal(p.first, 'passkey');
  assert.deepEqual(ways(p, 'confirm'), ['usePasskey>passkey']);
  p = stepUpPlan(need('strong', ['passkey', 'app'], true), { passkeys: false });
  assert.equal(p.first, 'code', 'no passkey on this device: the code alone');
  assert.deepEqual(ways(p, 'code'), []);
});

test("the site's refusal says the level and the person's ways", () => {
  assert.deepEqual(stepUpNeedOf('step_up_required', { level: 'strong', methods: ['passkey', 'app', 7], category: 'members' }), {
    code: 'step_up_required',
    level: 'strong',
    category: 'members',
    methods: ['passkey', 'app'],
    appCodeAlone: false,
  });
  assert.deepEqual(stepUpNeedOf('step_up_required', null), { code: 'step_up_required', level: 'password', category: null, methods: [], appCodeAlone: false });
  assert.equal(stepUpNeedOf('step_up_required', { appCodeAlone: true }).appCodeAlone, true);
  assert.equal(stepUpNeedOf('step_up_required', { appCodeAlone: 'yes' }).appCodeAlone, false);
  assert.equal(stepUpNeedOf('strong_factor_required', {}).level, 'strong');
});

test('calls waiting at once share one ask; with nothing to ask with, it answers no', async () => {
  let asks = 0;
  setStepUpHandler(async () => {
    asks++;
    await new Promise((r) => setTimeout(r, 10));
    return true;
  });
  const both = Promise.all([requestStepUp(), requestStepUp()]);
  assert.deepEqual(await both, [true, true]);
  assert.equal(asks, 1);
  // Kept where every copy of the module finds it (the main entry and the step-up entry are built apart).
  assert.equal(typeof globalThis[Symbol.for('abpjs.step-up')].handler, 'function');
  setStepUpHandler(null);
  assert.equal(await requestStepUp({ code: 'step_up_required', level: 'password', category: null, methods: [], appCodeAlone: false }), false);
});

test('a refused answer: back to the password, a code asked, a wrong password or code', () => {
  const passwordLevel = { codeWithPassword: false };
  const strongLevel = { codeWithPassword: true };
  assert.equal(stepUpRefusal('no_passkey', strongLevel), 'backToConfirm');
  assert.equal(stepUpRefusal('second_factor_required', passwordLevel), 'askCode');
  assert.equal(stepUpRefusal('second_factor_required', strongLevel), 'other', 'the strong level asks the code with the password already');
  assert.equal(stepUpRefusal('step_up_failed', passwordLevel), 'wrongPassword');
  assert.equal(stepUpRefusal('second_factor_failed', strongLevel), 'wrongCode');
  assert.equal(stepUpRefusal('too_many_attempts', passwordLevel), 'other');
  assert.equal(stepUpRefusal(null, passwordLevel), 'other');
  assert.equal(codeDigits('123 456'), '123456');
  assert.equal(codeDigits('12-34-56'), '123456');
  // A code's shape before it's sent: six digits, or a recovery code's ten letters and digits.
  assert.equal(looksLikeCode('123 456', false), true);
  assert.equal(looksLikeCode('12345', false), false);
  assert.equal(looksLikeCode('12a456', false), false);
  assert.equal(looksLikeCode('4F7K-2M9Q8H', true), true);
  assert.equal(looksLikeCode('4F7K-2M9Q', true), false);
});
