/**
 * How a step-up is asked, as every app asks it (the web's dialog, a phone's sheet): which way first, which others the
 * person may switch to, what the answer carries, and what a refusal means. No React, no DOM, no imports: a phone app's
 * client bundles it as it bundles the rules.
 */

/** What the server asked for, as `stepUpNeedOf` reads it. */
export interface StepUpNeedShape {
  /** `step_up_required`, or `strong_factor_required` when a strong step-up is asked of someone with no strong factor. */
  code: string;
  level: 'password' | 'strong';
  /** The person's ways at that level, best first: `passkey`, `app`, `password`, `email`… */
  methods: string[];
  /** An authenticator code alone passes (AbpGuard's `appCodeAlone`); else it goes with the password. */
  appCodeAlone: boolean;
}

/** Where the asking is: a passkey, an authenticator code alone, or the password (with a code when one is asked). */
export type StepUpStage = 'passkey' | 'code' | 'confirm';

/** What the app can do. */
export interface StepUpAbilities {
  /** This device can use a passkey. */
  passkeys: boolean;
  /**
   * Offer a passkey first at the password level too, not only at the strong level (a phone, where the passkey is the
   * easy way). The web asks for the password there.
   */
  passkeyFirstAtAnyLevel?: boolean;
}

/** A link to another way: where it goes, and its words (`usePasskey`, … in the step-up texts). */
export interface StepUpSwitch {
  to: StepUpStage;
  text: 'usePasskey' | 'useAppCode' | 'usePasswordAndApp' | 'usePassword';
}

export interface StepUpPlan {
  /**
   * A strong factor must be set up first: the server said so (`strong_factor_required`), or a strong step-up came for
   * someone whose ways have neither a passkey nor an app. It starts with the password; each app sets one up its own way.
   */
  settingUp: boolean;
  /** Where the asking starts. */
  first: StepUpStage;
  /** An authenticator code alone passes here. */
  codeAlone: boolean;
  /** Confirming takes the app's code with the password (the strong level). */
  codeWithPassword: boolean;
  /** The ways the person may switch to from a stage; `codeAsked` once the password was right and a code is asked for. */
  switches(stage: StepUpStage, codeAsked?: boolean): StepUpSwitch[];
}

/** Which way first and which others, for this need on this app. */
export function stepUpPlan(need: StepUpNeedShape, can: StepUpAbilities): StepUpPlan {
  const strong = need.level === 'strong';
  const has = (method: string) => need.methods.includes(method);
  const settingUp = need.code === 'strong_factor_required' || (strong && !has('passkey') && !has('app'));
  const passkeys = has('passkey') && can.passkeys;
  const passkeyFirst = !settingUp && (strong || !!can.passkeyFirstAtAnyLevel) && passkeys;
  const codeFirst = !settingUp && strong && need.appCodeAlone && has('app');
  const codeAlone = need.appCodeAlone && has('app') && !settingUp;
  const codeWithPassword = strong && !settingUp;

  function switches(stage: StepUpStage, codeAsked = false): StepUpSwitch[] {
    // Setting up has no other way; nor does a stage the person can't be at (a passkey without one, a code without an app).
    if (settingUp || (stage === 'passkey' && !passkeys) || (stage === 'code' && !has('app'))) return [];
    const ways: StepUpSwitch[] = [];
    if (stage === 'passkey') {
      if (!strong) ways.push({ to: 'confirm', text: 'usePassword' });
      else if (has('app')) ways.push(codeAlone ? { to: 'code', text: 'useAppCode' } : { to: 'confirm', text: 'usePasswordAndApp' });
    } else if (stage === 'code') {
      if (passkeys) ways.push({ to: 'passkey', text: 'usePasskey' });
      if (!strong) ways.push({ to: 'confirm', text: 'usePassword' });
    } else {
      if (passkeys && (strong || can.passkeyFirstAtAnyLevel)) ways.push({ to: 'passkey', text: 'usePasskey' });
      if (!strong && codeAlone && !codeAsked) ways.push({ to: 'code', text: 'useAppCode' });
    }
    return ways;
  }

  return { settingUp, first: passkeyFirst ? 'passkey' : codeFirst ? 'code' : 'confirm', codeAlone, codeWithPassword, switches };
}

/**
 * What a step-up sends, whatever carries it (the web posts it on the session; a phone puts it in its refresh grant):
 * a passkey's answer, an authenticator code alone, or the password with a code when one is asked.
 */
export type StepUpAnswer =
  | { passkey: unknown }
  | { method: 'app'; code: string }
  | { password: string; method?: string; code?: string };

/**
 * An app's or a sent code as it's sent: its digits only (spaces and dashes typed between them dropped). Never a
 * recovery code, whose ten characters are letters and digits: send that as typed.
 */
export function codeDigits(code: string): string {
  return code.replace(/\D/g, '');
}

/** Whether what was typed can be a code yet: six digits (spaces between are fine), or a recovery code's ten characters. */
export function looksLikeCode(value: string, recovery: boolean): boolean {
  return recovery ? value.replace(/[^A-Za-z0-9]/g, '').length === 10 : value.replace(/\D/g, '').length === 6 && !/[^\d\s]/.test(value);
}

/**
 * What a refusal of an answer means for the asking:
 * - `backToConfirm`: no passkey this server knows (`no_passkey`): the password instead.
 * - `askCode`: the password was right and a code is asked for now (`second_factor_required` at the password level);
 *   keep the password.
 * - `wrongPassword`: the password was wrong (`step_up_failed`): clear it.
 * - `wrongCode`: the code was wrong (`second_factor_failed`): clear it, keep the password.
 * - `other`: show the server's message.
 */
export type StepUpRefusal = 'backToConfirm' | 'askCode' | 'wrongPassword' | 'wrongCode' | 'other';

export function stepUpRefusal(code: string | null | undefined, plan: Pick<StepUpPlan, 'codeWithPassword'>): StepUpRefusal {
  switch (code) {
    case 'no_passkey':
      return 'backToConfirm';
    case 'second_factor_required':
      return plan.codeWithPassword ? 'other' : 'askCode';
    case 'step_up_failed':
      return 'wrongPassword';
    case 'second_factor_failed':
      return 'wrongCode';
    default:
      return 'other';
  }
}
