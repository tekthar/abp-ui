import { useEffect, useLayoutEffect, useState } from 'react';
import { HStack, Input, Stack, Text, Textarea } from '@chakra-ui/react';
import { ExternalLink, KeyRound, Pencil, Power, PowerOff, Send, Trash2 } from 'lucide-react';
import {
  Button,
  ConfirmDialog,
  EMPTY_VALUE,
  errorText,
  Field,
  FormDialog,
  HostSlot,
  InlineAlert,
  Loading,
  PersonChip,
  PreviewCard,
  SegmentedControl,
  SelectField,
  TranslatedInput,
  notify,
  useApiAction,
  useApiQuery,
  useAreaRequest,
  useFormatters,
  useMe,
  useNavigate,
  useSlotSaves,
  type RowMenuEntry,
} from '@abpjs/ui';
import { fromNamesValue, toNamesValue } from '@abpjs/ui/rules';
import {
  accountActions,
  createAccountBody,
  MAX_INVITES,
  parseInvitees,
  statusChange,
  type AccountShape,
  type NewAccountForm,
  type SettableStatus,
} from './accountRules';
import { useWrittenName } from './names';
import { guardRoutes, type GuardRoutes } from './routes';
import { AccountStatusPill } from './status';
import { useGuardNs } from './texts';
import type { AccountDetailDto, AccountDto, DirectoryDto, InvitationResultDto, PasswordPolicyDto } from './types';

/** AbpGuard's own internal directory, where accounts go unless another internal one is chosen. */
const INTERNAL_DIRECTORY = '00000000-0000-0000-0000-00000000d001';

type ApiRun = Pick<ReturnType<typeof useApiAction>, 'run'>;

/** An account as the confirm and the menu need it: a host's row is enough. */
export interface AccountRef {
  id: string;
  username: string;
  displayName?: string | null;
  displayNames?: Record<string, string> | null;
  /** A service account (an agent's, say): the host's options may hide themselves for it. */
  isService?: boolean;
}

/**
 * The host's options, run once the act is done (deleting their chats with agents, say): null when they all ran, or
 * what went wrong. Apart from the act, which stays done either way.
 */
async function optionsFailed(saves: { run: () => Promise<void> }): Promise<string | null> {
  try {
    await saves.run();
    return null;
  } catch (e) {
    return errorText(e);
  }
}

/** What the confirm asks: deleting an unused account, or deactivating one. */
export type AccountConfirming = { kind: 'delete' | 'deactivate'; account: AccountRef };

export interface AccountConfirmProps {
  confirming: AccountConfirming | null;
  onClose: () => void;
  /** Done: the account was deleted or deactivated, and the host's options (its slot's saves) ran after. */
  onDone: (confirming: AccountConfirming) => void;
  /** Where a refusal shows: the caller's action (the page's, or the dialog's). */
  action: ApiRun & { busy?: boolean };
}

/**
 * Deleting or deactivating an account, after a confirm that holds the host's options for it: the slots
 * `guard.account.delete.options` and `guard.account.deactivate.options`, each given `{ accountId, register }`. What
 * an option registers runs only once the account is deleted or deactivated (a host's "Also delete their chats with
 * agents"). Under the host, so its slots are there.
 */
export function AccountConfirm({ confirming, onClose, onDone, action }: AccountConfirmProps) {
  const t = useGuardNs('accounts');
  const request = useAreaRequest('guard');
  const written = useWrittenName();
  const saves = useSlotSaves();
  // What it last asked: kept while it closes, so its words don't switch mid-animation; each opening its own options.
  const [shown, setShown] = useState<AccountConfirming | null>(null);
  const [opening, setOpening] = useState(0);
  useLayoutEffect(() => {
    if (!confirming) return;
    setShown(confirming);
    setOpening((n) => n + 1);
  }, [confirming]);

  const name = shown ? written(shown.account.displayName || shown.account.username, shown.account.displayNames) : '';

  // The act is done and the host's options are running: the confirm stays, busy, so it isn't asked twice.
  const [finishing, setFinishing] = useState(false);

  async function confirm() {
    if (!confirming || finishing) return;
    const { kind, account } = confirming;
    const done = await action.run(async () => {
      await request(kind === 'delete' ? `/accounts/${account.id}` : `/accounts/${account.id}/deactivate`, { method: kind === 'delete' ? 'DELETE' : 'POST' });
      return true;
    });
    // Done: the host's options run after, while the confirm (and so each option's registered save) is still there; their
    // failure is said on its own, so nobody repeats the act.
    let failed: string | null = null;
    if (done) {
      setFinishing(true);
      failed = await optionsFailed(saves);
      setFinishing(false);
    }
    onClose();
    if (!done) return;
    onDone(confirming);
    if (failed) notify.error(t(kind === 'delete' ? 'deletedOptionsFailed' : 'deactivatedOptionsFailed', { username: account.username }), failed);
  }

  return (
    <ConfirmDialog
      open={confirming !== null}
      onOpenChange={(o) => {
        if (!o && !finishing) onClose();
      }}
      onConfirm={confirm}
      busy={action.busy || finishing}
      danger
      title={shown?.kind === 'delete' ? t('deleteTitle', { name }) : t('deactivateTitle', { name })}
      description={shown?.kind === 'delete' ? t('deleteDescription') : t('deactivateDescription')}
      confirmLabel={shown?.kind === 'delete' ? t('delete') : t('deactivate')}
    >
      {shown && <HostSlot key={opening} name={`guard.account.${shown.kind}.options`} context={{ accountId: shown.account.id, isService: shown.account.isService ?? false, register: saves.register }} />}
    </ConfirmDialog>
  );
}

/** What the dialog shows: a new account, or a quick edit of one (by its id: it loads what AbpGuard allows on it). */
export type AccountEditing = { mode: 'create' } | { mode: 'edit'; id: string };

export interface AccountDialogProps {
  /** Open with this; null closes it. */
  editing: AccountEditing | null;
  onClose: () => void;
  /** Saved: created, or changed. The host closes the dialog and reads its list again. */
  onSaved: (account: AccountDto, created: boolean) => void;
  /** Deleted from the dialog, after its confirm. The host closes the dialog and reads its list again. */
  onDeleted: (account: AccountRef) => void;
  routes?: GuardRoutes;
}

const EMPTY_FORM: NewAccountForm = { username: '', displayName: '', email: '', password: '', directoryId: '' };

/**
 * A new internal account, or a quick edit of one (the design canvas's board). New: a username, the display name, an
 * address and a password (the site's policy says how long), in AbpGuard's own internal directory or another internal
 * one. An edit: the display name by language (an internal account's; a directory's is corrected there), Active or
 * Inactive (deactivating asks the host's options), a link to set a new password, the invitation again, and Delete for
 * an account nobody has used. Addresses, a second factor and the rest are on its page. Beside the fields, the account
 * as it will be.
 */
export function AccountDialog({ editing, onClose, onSaved, onDeleted, routes = guardRoutes() }: AccountDialogProps) {
  const t = useGuardNs('accounts');
  const tc = useGuardNs('common');
  const ts = useGuardNs('status.account');
  const fmt = useFormatters();
  const written = useWrittenName();
  const request = useAreaRequest('guard');
  const navigate = useNavigate();
  const me = useMe();
  const dialog = useApiAction();
  const saves = useSlotSaves();
  // What the dialog last showed: kept while it closes, so its words don't switch mid-animation.
  const [shown, setShown] = useState<AccountEditing>({ mode: 'create' });
  const [form, setForm] = useState<NewAccountForm>(EMPTY_FORM);
  // An edit: the display name by language (as TranslatedInput edits it) and the status asked for.
  const [names, setNames] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<SettableStatus>('Active');
  const [ready, setReady] = useState(true);
  const [opening, setOpening] = useState(0);
  const [confirming, setConfirming] = useState<AccountConfirming | null>(null);

  const editId = editing?.mode === 'edit' ? editing.id : null;
  const detail = useApiQuery<AccountDetailDto>('guard', editId ? `/accounts/${editId}` : null);
  const creating = editing?.mode === 'create';
  const policy = useApiQuery<PasswordPolicyDto>('guard', creating ? '/password/policy' : null);
  const dirs = useApiQuery<DirectoryDto[]>('guard', creating ? '/directories' : null);
  const loaded = shown.mode === 'edit' && detail.data?.account.id === shown.id ? detail.data : undefined;
  const account = loaded?.account;
  const internal = (dirs.data ?? []).filter((d) => d.type === 'internal');

  useLayoutEffect(() => {
    if (!editing) return;
    setShown(editing);
    setForm(EMPTY_FORM);
    setNames({});
    setStatus('Active');
    setReady(editing.mode === 'create');
    setOpening((n) => n + 1);
    dialog.setError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editing]);

  useEffect(() => {
    if (ready || !account) return;
    setNames(toNamesValue(account.displayName, account.displayNames));
    setStatus(account.status === 'Inactive' ? 'Inactive' : 'Active');
    setReady(true);
  }, [ready, account]);

  const set = <K extends keyof NewAccountForm>(key: K, value: NewAccountForm[K]) => setForm((f) => ({ ...f, [key]: value }));
  const actions = account ? accountActions(account, me?.accountId, loaded?.can) : [];
  const correctable = (loaded?.addresses?.correctable ?? false) && (loaded?.can?.update ?? false);
  const typed = fromNamesValue(names);
  const change = account ? statusChange(account.status, status) : null;
  const minLength = Number(policy.data?.minLength ?? 0);

  async function save() {
    if (shown.mode === 'create') {
      const created = await dialog.run(() => request<AccountDto>('/accounts', { method: 'POST', body: createAccountBody(form) }));
      if (created) onSaved(created, true);
      return;
    }
    if (!account) return;
    let deactivated = false;
    const saved = await dialog.run(async () => {
      let next: AccountDto = account;
      const renamed = typed.name !== account.displayName || JSON.stringify(typed.names) !== JSON.stringify(fromNamesValue(toNamesValue(account.displayName, account.displayNames)).names);
      if (correctable && renamed) {
        const name = await request<{ displayName: string; displayNames?: Record<string, string> | null }>(`/accounts/${account.id}/name`, {
          method: 'PUT',
          body: { displayName: typed.name, displayNames: typed.names },
        });
        next = { ...next, displayName: name.displayName, displayNames: name.displayNames ?? {} };
      }
      if (change) {
        next = { ...next, ...(await request<AccountDto>(`/accounts/${account.id}/${change}`, { method: 'POST' })) };
        deactivated = change === 'deactivate';
      }
      return next;
    });
    if (!saved) return;
    // The host's options for a deactivation run once it's done; their failure is said on its own.
    const failed = deactivated ? await optionsFailed(saves) : null;
    onSaved(saved, false);
    if (failed) notify.error(t('deactivatedOptionsFailed', { username: saved.username }), failed);
  }

  async function send(kind: 'password-reset' | 'invitation') {
    if (!account) return;
    const done = await dialog.run(async () => {
      await request(`/accounts/${account.id}/${kind}`, { method: 'POST' });
      return true;
    });
    if (done) notify.success(t(kind === 'password-reset' ? 'resetSent' : 'invitationSent', { username: account.username }));
  }

  const title = shown.mode === 'edit' ? t('editTitle') : t('newTitle');
  const previewName = shown.mode === 'edit' ? typed.name || Object.values(typed.names)[0] : form.displayName.trim();
  const previewUser = shown.mode === 'edit' ? account?.username : form.username.trim();
  const directory = account ? account.directoryName : (internal.find((d) => d.id === (form.directoryId || INTERNAL_DIRECTORY)) ?? internal[0])?.name;

  return (
    <>
      <FormDialog
        open={editing !== null}
        onOpenChange={(o) => {
          if (!o) onClose();
        }}
        title={title}
        submitLabel={shown.mode === 'edit' ? t('save') : t('createSubmit')}
        onSubmit={save}
        busy={dialog.busy}
        submitDisabled={
          !ready ||
          (shown.mode === 'create'
            ? !form.username.trim() || !form.displayName.trim() || !form.password || (minLength > 0 && form.password.length < minLength)
            : correctable && !typed.name)
        }
        error={dialog.error ?? detail.error}
        dangerAction={
          shown.mode === 'edit' && account && actions.includes('delete')
            ? { label: t('deleteAccount'), disabled: dialog.busy, onClick: () => setConfirming({ kind: 'delete', account }) }
            : undefined
        }
        preview={
          <PreviewCard
            media={<PersonChip id={account?.id ?? 'new'} name={previewName || '?'} compact size="md" />}
            title={
              previewName ? (
                <Text as="span" dir="auto">
                  {previewName}
                </Text>
              ) : (
                <Text as="span" color="fg.muted">
                  {t('namePreview')}
                </Text>
              )
            }
            subtitle={
              <Text as="span" dir="ltr" fontFamily="mono">
                {previewUser || t('usernamePreview')}
              </Text>
            }
            items={[
              { label: tc('email'), value: (account ? account.email : form.email.trim()) || undefined, wrap: true },
              { label: tc('directory'), value: directory ?? EMPTY_VALUE },
              { label: tc('status'), value: <AccountStatusPill status={shown.mode === 'edit' && account ? (change ? (status as AccountDto['status']) : account.status) : 'Active'} /> },
              ...(shown.mode === 'edit' ? [{ label: tc('lastSignIn'), value: account ? (account.lastLoginAt ? fmt.dateTime(account.lastLoginAt) : t('never')) : undefined }] : []),
            ]}
          />
        }
      >
        {shown.mode === 'create' ? (
          <Stack gap="field">
            <Field label={tc('username')} required>
              <Input value={form.username} onChange={(e) => set('username', e.target.value)} autoComplete="off" dir="ltr" placeholder={t('usernamePlaceholder')} />
            </Field>
            <Field label={tc('displayName')} required>
              <Input value={form.displayName} onChange={(e) => set('displayName', e.target.value)} placeholder={t('namePlaceholder')} />
            </Field>
            <Field label={tc('email')}>
              <Input type="email" value={form.email} onChange={(e) => set('email', e.target.value)} dir="ltr" placeholder={t('emailPlaceholder')} />
            </Field>
            <Field label={tc('password')} required helperText={minLength > 0 ? t('passwordHint', { count: minLength }) : undefined}>
              <Input type="password" value={form.password} onChange={(e) => set('password', e.target.value)} autoComplete="new-password" />
            </Field>
            {internal.length > 1 && (
              <Field label={tc('directory')}>
                <SelectField
                  value={form.directoryId}
                  onChange={(e) => set('directoryId', e.target.value)}
                  options={internal.map((d) => ({ value: d.id === INTERNAL_DIRECTORY ? '' : d.id, label: d.name }))}
                />
              </Field>
            )}
          </Stack>
        ) : (
          // An account opened by its id is there while it loads, its fields as their ghosts.
          <Loading when={!ready}>
            <Stack gap="field">
              <Field label={tc('username')}>
                <Input value={account?.username ?? ''} readOnly dir="ltr" />
              </Field>
              <Field label={tc('displayName')} required={correctable} helperText={account && !correctable ? t('nameFromDirectory') : undefined}>
                {correctable ? (
                  <TranslatedInput value={names} onChange={setNames} aria-label={tc('displayName')} suggest={false} />
                ) : (
                  <Input value={account ? written(account.displayName, account.displayNames) : ''} readOnly dir="auto" />
                )}
              </Field>
              <Field label={tc('email')} helperText={t('emailOnPage')}>
                <Input value={account?.email ?? ''} readOnly dir="ltr" />
              </Field>
              <Field label={tc('status')} helperText={account?.status === 'Locked' ? t('lockedNote') : change === 'deactivate' ? t('deactivateNote') : undefined}>
                {account?.status === 'Locked' ? (
                  <HStack>
                    <AccountStatusPill status="Locked" />
                  </HStack>
                ) : (
                  <SegmentedControl<SettableStatus>
                    aria-label={tc('status')}
                    value={status}
                    onValueChange={setStatus}
                    items={(['Active', 'Inactive'] as const).map((s) => ({
                      value: s,
                      label: ts(s),
                      // Each way only where AbpGuard allows it on this account (never one's own).
                      disabled: s !== (account?.status === 'Inactive' ? 'Inactive' : 'Active') && !actions.includes(s === 'Inactive' ? 'deactivate' : 'activate'),
                    }))}
                  />
                )}
              </Field>
              {/* The host's options for a deactivation (deleting their chats with agents, say): run once it's done. */}
              {account && change === 'deactivate' && (
                <HostSlot key={opening} name="guard.account.deactivate.options" context={{ accountId: account.id, isService: account.isService, register: saves.register }} />
              )}
              {actions.includes('resetPassword') && (
                <ActionRow label={tc('password')} note={t('resetNote')} button={t('resetPassword')} busy={dialog.busy} onClick={() => void send('password-reset')} />
              )}
              {actions.includes('resendInvitation') && (
                <ActionRow label={t('invitation')} note={t('invitedNote')} button={t('resendInvitation')} busy={dialog.busy} onClick={() => void send('invitation')} />
              )}
              <ActionRow
                label={t('more')}
                note={t('moreNote')}
                button={t('openPage')}
                onClick={() => {
                  if (!account) return;
                  onClose();
                  navigate(routes.account(account.id));
                }}
              />
            </Stack>
          </Loading>
        )}
      </FormDialog>
      <AccountConfirm
        confirming={confirming}
        action={dialog}
        onClose={() => setConfirming(null)}
        onDone={(done) => onDeleted(done.account)}
      />
    </>
  );
}

/** A line of the edit: what it's about, a word on it, and its button (a reset link, the invitation, the page). */
function ActionRow({ label, note, button, onClick, busy }: { label: string; note: string; button: string; onClick: () => void; busy?: boolean }) {
  return (
    <HStack justify="space-between" gap="3" py="1">
      <Stack gap="0.5" minW="0">
        <Text textStyle="label">{label}</Text>
        <Text textStyle="caption" color="fg.muted">
          {note}
        </Text>
      </Stack>
      <Button size="sm" disabled={busy} onClick={onClick} flexShrink={0}>
        {button}
      </Button>
    </HStack>
  );
}

export interface AccountMenuOptions {
  /** Opens the quick edit (the host's `AccountDialog`). */
  onEdit: (id: string) => void;
  /** Opens the account's page. */
  onOpen: (id: string) => void;
  /** Something changed: the host reads its list again. */
  onChanged: () => void;
  /** A site admin: the row's actions. Anyone else gets the edit (which shows what AbpGuard allows them) and the page. */
  admin: boolean;
}

/**
 * A row's menu for an account, for the area's list and a host's own: edit, its page, a link to set a new password,
 * the invitation again, deactivate or activate, delete. Which ones show is the row's facts (`accountActions`);
 * AbpGuard answers the rest, a refusal in `error`. Render `confirm` once, under the host: it asks before a delete or
 * a deactivation, with the host's options for it.
 */
export function useAccountMenu({ onEdit, onOpen, onChanged, admin }: AccountMenuOptions) {
  const t = useGuardNs('accounts');
  const tc = useGuardNs('common');
  const request = useAreaRequest('guard');
  const me = useMe();
  const action = useApiAction();
  const [confirming, setConfirming] = useState<AccountConfirming | null>(null);

  async function post(account: AccountRef, path: 'password-reset' | 'invitation' | 'activate', said: string) {
    const done = await action.run(async () => {
      await request(`/accounts/${account.id}/${path}`, { method: 'POST' });
      return true;
    });
    if (!done) return;
    notify.success(t(said, { username: account.username }));
    if (path === 'activate') onChanged();
  }

  function menu(account: AccountShape & AccountRef): RowMenuEntry[] {
    const can = admin ? accountActions(account, me?.accountId) : [];
    const items: RowMenuEntry[] = [
      { id: 'edit', label: t('edit'), icon: <Pencil />, onSelect: () => onEdit(account.id) },
      { id: 'open', label: t('openPage'), icon: <ExternalLink />, onSelect: () => onOpen(account.id) },
    ];
    if (can.includes('resetPassword'))
      items.push({ id: 'reset', label: t('resetPassword'), icon: <KeyRound />, disabled: action.busy, onSelect: () => void post(account, 'password-reset', 'resetSent') });
    if (can.includes('resendInvitation'))
      items.push({ id: 'invite', label: t('resendInvitation'), icon: <Send />, disabled: action.busy, onSelect: () => void post(account, 'invitation', 'invitationSent') });
    if (can.includes('deactivate'))
      items.push({ id: 'deactivate', label: t('deactivate'), icon: <PowerOff />, disabled: action.busy, onSelect: () => setConfirming({ kind: 'deactivate', account }) });
    if (can.includes('activate'))
      items.push({ id: 'activate', label: t('activate'), icon: <Power />, disabled: action.busy, onSelect: () => void post(account, 'activate', 'activated') });
    if (can.includes('delete'))
      items.push({ separator: true }, { id: 'delete', label: tc('delete'), icon: <Trash2 />, danger: true, disabled: action.busy, onSelect: () => setConfirming({ kind: 'delete', account }) });
    return items;
  }

  const confirm = (
    <AccountConfirm
      confirming={confirming}
      action={action}
      onClose={() => setConfirming(null)}
      onDone={(done) => {
        notify.success(t(done.kind === 'delete' ? 'deleted' : 'deactivated', { username: done.account.username }));
        onChanged();
      }}
    />
  );

  return { menu, confirm, error: action.error, busy: action.busy };
}

export interface InviteDialogProps {
  open: boolean;
  onClose: () => void;
  /** Some were invited: the host reads its list again. Those refused stay in the dialog, with why. */
  onInvited: (result: InvitationResultDto) => void;
}

/**
 * Inviting people (AbpGuard's invitations): addresses, a line each or separated by commas, a name in front of one if
 * it's known ("Sara Alqahtani <sara@example.com>"). Each gets an account in an internal directory, its username from
 * the address, and a mail with a link to choose a password. Those refused (an address another account has) stay in
 * the box with why, for another try.
 */
export function InviteDialog({ open, onClose, onInvited }: InviteDialogProps) {
  const t = useGuardNs('accounts');
  const tc = useGuardNs('common');
  const request = useAreaRequest('guard');
  const dialog = useApiAction();
  const dirs = useApiQuery<DirectoryDto[]>('guard', open ? '/directories' : null);
  const internal = (dirs.data ?? []).filter((d) => d.type === 'internal');
  const [text, setText] = useState('');
  const [directoryId, setDirectoryId] = useState('');
  const [refused, setRefused] = useState<InvitationResultDto['refused']>([]);
  const { people, wrong } = parseInvitees(text);

  useLayoutEffect(() => {
    if (!open) return;
    setText('');
    setDirectoryId('');
    setRefused([]);
    dialog.setError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  async function invite() {
    const result = await dialog.run(() =>
      request<InvitationResultDto>('/accounts/invitations', { method: 'POST', body: { people, ...(directoryId ? { directoryId } : {}) } }),
    );
    if (!result) return;
    if (result.invited.length) notify.success(t('invited', { count: result.invited.length }));
    if (result.invited.length) onInvited(result);
    if (result.refused.length) {
      setRefused(result.refused);
      const left = new Set(result.refused.map((r) => r.email.toLowerCase()));
      setText(people.filter((p) => left.has(p.email.toLowerCase())).map((p) => (p.displayName ? `${p.displayName} <${p.email}>` : p.email)).join('\n'));
    } else {
      onClose();
    }
  }

  return (
    <FormDialog
      open={open}
      onOpenChange={(o) => {
        if (!o) onClose();
      }}
      title={t('inviteTitle')}
      submitLabel={t('inviteSubmit')}
      onSubmit={invite}
      busy={dialog.busy}
      error={dialog.error}
      submitDisabled={people.length === 0 || wrong.length > 0 || people.length > MAX_INVITES}
    >
      <Stack gap="field">
        <Field
          label={t('inviteAddresses')}
          required
          helperText={people.length > MAX_INVITES ? undefined : t('inviteHint')}
          errorText={
            wrong.length > 0 ? t('inviteWrong', { list: wrong.join(', ') }) : people.length > MAX_INVITES ? t('inviteTooMany', { count: MAX_INVITES }) : undefined
          }
        >
          <Textarea value={text} onChange={(e) => setText(e.target.value)} rows={6} dir="ltr" placeholder={t('invitePlaceholder')} />
        </Field>
        {people.length > 0 && (
          <Text textStyle="caption" color="fg.muted">
            {t('inviteCount', { count: people.length })}
          </Text>
        )}
        {internal.length > 1 && (
          <Field label={tc('directory')}>
            <SelectField
              value={directoryId}
              onChange={(e) => setDirectoryId(e.target.value)}
              options={internal.map((d) => ({ value: d.id === INTERNAL_DIRECTORY ? '' : d.id, label: d.name }))}
            />
          </Field>
        )}
        {refused.length > 0 && (
          <InlineAlert tone="warning" title={t('inviteRefused')}>
            {refused.map((r) => (
              <Text key={r.email} as="span" display="block" dir="auto">
                {r.email}: {r.reason}
              </Text>
            ))}
          </InlineAlert>
        )}
      </Stack>
    </FormDialog>
  );
}
