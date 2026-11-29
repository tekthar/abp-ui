// The Accounts board's rules, apart from the screens so node's tests can reach them (tests/account-rules.test.mjs).

/** What a person may be asked to do to an account from its row's menu or its quick edit. */
export type AccountRowAction = 'edit' | 'resetPassword' | 'resendInvitation' | 'deactivate' | 'activate' | 'delete';

/** As much of an account as the rules need: AbpGuard's AccountDto, or a host's row. */
export interface AccountShape {
  id: string;
  status: string;
  lastLoginAt?: string | null;
  email?: string | null;
  isService?: boolean;
  isAgent?: boolean;
  invited?: boolean;
  mergedIntoId?: string | null;
}

/** The rights AbpGuard gives on one account (AccountCanDto), when the screen has them; without them, the row's facts. */
export type AccountCan = Partial<Record<'update' | 'deactivate' | 'activate' | 'resetPassword' | 'delete', boolean>>;

/**
 * The actions an account offers, in the menu's order. A merged account offers none (it's read on its page); one's own
 * account only its edit, since AbpGuard refuses the rest on yourself. Without `can`, the row's facts decide what's
 * likely allowed and AbpGuard answers the rest: a reset for a person with an address who isn't waiting on an
 * invitation; the invitation again for one who is; deactivate for any but an agent (AbpAgent retires those), activate
 * for an inactive one; delete only for an account that never signed in and isn't a service account.
 */
export function accountActions(a: AccountShape, me?: string | null, can?: AccountCan): AccountRowAction[] {
  if (a.mergedIntoId) return [];
  const own = me != null && me === a.id;
  const facts = {
    edit: true,
    resetPassword: !own && !a.isService && !!a.email && !a.invited && a.status !== 'Inactive',
    resendInvitation: !own && !!a.invited && !a.lastLoginAt,
    deactivate: !own && !a.isAgent && a.status !== 'Inactive',
    activate: !own && !a.isAgent && a.status === 'Inactive',
    delete: !own && !a.lastLoginAt && !a.isService,
  };
  const allowed: Record<AccountRowAction, boolean> = can
    ? {
        edit: facts.edit && (can.update ?? true),
        resetPassword: facts.resetPassword && (can.resetPassword ?? false),
        resendInvitation: facts.resendInvitation,
        deactivate: facts.deactivate && (can.deactivate ?? false),
        activate: facts.activate && (can.activate ?? false),
        delete: facts.delete && (can.delete ?? false),
      }
    : facts;
  return (['edit', 'resetPassword', 'resendInvitation', 'deactivate', 'activate', 'delete'] as const).filter((x) => allowed[x]);
}

/** The status a quick edit can set: Active or Inactive (a lock is a hold, set and lifted on the account's page). */
export type SettableStatus = 'Active' | 'Inactive';

/** What saving a status asks of AbpGuard: nothing when it's unchanged, or a locked account's (left to its page). */
export function statusChange(before: string, wanted: SettableStatus): 'deactivate' | 'activate' | null {
  if (before === 'Locked') return null;
  if (wanted === 'Inactive' && before !== 'Inactive') return 'deactivate';
  if (wanted === 'Active' && before === 'Inactive') return 'activate';
  return null;
}

/** The new account's fields. */
export interface NewAccountForm {
  username: string;
  displayName: string;
  email: string;
  password: string;
  /** An internal directory other than AbpGuard's own; empty for its own. */
  directoryId: string;
}

/** POST /accounts's body (CreateAccountInput): trimmed, no address is none, the directory only when another is chosen. */
export function createAccountBody(form: NewAccountForm) {
  return {
    username: form.username.trim(),
    displayName: form.displayName.trim(),
    email: form.email.trim() || null,
    password: form.password,
    ...(form.directoryId ? { directoryId: form.directoryId } : {}),
  };
}

/** The most people AbpGuard invites in one call. */
export const MAX_INVITES = 50;

/** One person to invite: an address, and a name when it was given. */
export interface Invitee {
  email: string;
  displayName?: string;
}

const ADDRESS = /^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/;

/**
 * The people typed into the invitation box: separated by lines, commas (the Arabic one too, as a right-to-left keyboard
 * types it) or semicolons; each an address, or a name and an address in angle brackets ("Sara Alqahtani
 * <sara@example.com>"). An address given twice is taken once (the first name kept); what isn't an address is returned
 * apart, as typed, so the dialog can say which. A name holding a comma is split there: one a line keeps it whole.
 */
export function parseInvitees(text: string): { people: Invitee[]; wrong: string[] } {
  const people: Invitee[] = [];
  const wrong: string[] = [];
  const seen = new Set<string>();
  for (const raw of text.split(/[\n,;،]/)) {
    const part = raw.trim();
    if (!part) continue;
    const named = part.match(/^(.*)<([^<>]+)>$/);
    const email = (named ? named[2] : part).trim();
    const name = named ? named[1].trim().replace(/^"(.*)"$/, '$1').trim() : '';
    if (!ADDRESS.test(email)) {
      wrong.push(part);
      continue;
    }
    const key = email.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    people.push(name ? { email, displayName: name } : { email });
  }
  return { people, wrong };
}
