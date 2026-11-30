import { useState } from 'react';
import { HStack, Input, Stack, Text } from '@chakra-ui/react';
import { Plus } from 'lucide-react';
import {
  Button,
  DataTable,
  EMPTY_VALUE,
  EmptyState,
  errorText,
  Field,
  FormDialog,
  HostSlot,
  InlineAlert,
  notify,
  Panel,
  SelectField,
  StatusPill,
  SwitchField,
  useApiAction,
  useApiQuery,
  useAreaRequest,
  useConfirm,
  useFormatters,
  type StatusTone,
} from '@abpjs/ui';
import { useConnectionsTexts } from './texts';
import { goSignIn, num, redirectUriOf, scopeQuery, type Connection, type ConnectionAuthorizeAnswer, type ConnectionChange, type ConnectionKind } from './types';

const TONES: Record<string, StatusTone> = { ready: 'success', 'needs-sign-in': 'warning', failing: 'danger' };

export interface ConnectionsScreenProps {
  /** A scope's connections (`?scopeId=`); the site's without one. */
  scopeId?: string | null;
  /** The host's sign-in page, where a provider sends the browser back (`ConnectionCallback`): `/connections/callback` by default. */
  callbackHref?: string;
  /** Told after a change the server has taken (one made, changed, removed, signed in or out). */
  onChanged?: () => void | Promise<void>;
}

/**
 * Connections to outside systems (AbpConnections): each with its kind, where it stands, the account it signed in as, and
 * its last test. Secrets are never shown, only whether they're set; signing in with OAuth goes to the provider and comes
 * back to the host's sign-in page. Setting a secret, signing one in for everyone and removing one take the host's
 * step-up, which its request answers. The host's own links go in the `connections.list.actions` slot.
 */
export function ConnectionsScreen({ scopeId, callbackHref = '/connections/callback', onChanged }: ConnectionsScreenProps) {
  const t = useConnectionsTexts();
  const fmt = useFormatters();
  const confirm = useConfirm();
  const request = useAreaRequest('connections');
  const q = scopeQuery(scopeId);
  const list = useApiQuery<Connection[]>('connections', q);
  const kinds = useApiQuery<ConnectionKind[]>('connections', `/types${q}`);
  const [editing, setEditing] = useState<Connection | 'new' | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  async function changed() {
    await list.reload();
    await onChanged?.();
  }

  async function act(c: Connection, what: 'test' | 'sign-out') {
    setBusy(c.id);
    try {
      const next = await request<Connection>(`/${c.id}/${what}${q}`, { method: 'POST' });
      if (what === 'test') {
        if (next.lastError) notify.error(next.lastError);
        else notify.success(t('testedToast'));
      }
      await (what === 'test' ? list.reload() : changed());
    } catch (e) {
      notify.error(errorText(e));
    } finally {
      setBusy(null);
    }
  }

  async function signIn(c: Connection) {
    setBusy(c.id);
    try {
      const { url } = await request<ConnectionAuthorizeAnswer>(`/${c.id}/authorize${q}`, { method: 'POST', body: { redirectUri: redirectUriOf(callbackHref) } });
      goSignIn(url);
    } catch (e) {
      notify.error(errorText(e));
      setBusy(null);
    }
  }

  async function remove(c: Connection) {
    if (!(await confirm({ title: t('removeTitle', { name: c.name }), description: t('removeHint'), confirmLabel: t('remove'), danger: true }))) return;
    try {
      await request(`/${c.id}${q}`, { method: 'DELETE' });
      await changed();
    } catch (e) {
      notify.error(errorText(e));
    }
  }

  return (
    <Panel
      title={t('title')}
      description={t('subtitle')}
      actions={
        <HStack gap="2">
          <HostSlot name="connections.list.actions" context={{ scopeId: scopeId ?? null }} />
          <Button size="sm" onClick={() => setEditing('new')}>{t('new')}</Button>
        </HStack>
      }
      flush
      data-testid="connections"
    >
      <InlineAlert tone="danger">{list.error}</InlineAlert>
      {/* Refused (a scope the person doesn't manage): only the reason, not a list that never arrives. */}
      {!list.error && <DataTable<Connection>
        aria-label={t('title')}
        rows={list.data}
        loading={list.loading}
        getRowId={(c) => c.id}
        empty={
          <EmptyState variant="page" size="md" illustration="records" kind="first-use" title={t('empty.title')} description={t('empty.hint')}
            action={
              <Button size="sm" variant="primary" onClick={() => setEditing('new')}>
                <Plus />
                {t('empty.action')}
              </Button>
            } />
        }
        columns={[
          {
            id: 'name',
            header: t('name'),
            cell: (c) => (
              <Stack gap="0.5">
                <Text fontWeight="medium">{c.name}</Text>
                <Text textStyle="caption" color="fg.muted">{c.typeName}</Text>
              </Stack>
            ),
          },
          {
            id: 'status',
            header: t('status'),
            cell: (c) => (
              <Stack gap="0.5">
                <StatusPill tone={TONES[c.status] ?? 'neutral'}>{t(`statuses.${c.status}`)}</StatusPill>
                {c.lastError && <Text textStyle="caption" color="fg.error" lineClamp={2}>{c.lastError}</Text>}
              </Stack>
            ),
          },
          {
            id: 'account',
            header: t('account'),
            // One each person signs in to has no account of its own: how many people have signed in with theirs.
            cell: (c) => (c.eachPerson ? <Text>{t('eachPersonCount', { count: num(c.peopleSignedIn) })}</Text> : c.account ?? <Text color="fg.muted">{EMPTY_VALUE}</Text>),
          },
          { id: 'tested', header: t('tested'), nowrap: true, cell: (c) => (c.lastTestedAt ? fmt.dateTime(c.lastTestedAt) : <Text color="fg.muted">{t('never')}</Text>) },
          {
            id: 'actions',
            header: '',
            cell: (c) => (
              <HStack gap="1.5" justify="end" wrap="wrap">
                {c.oAuth && !c.eachPerson && !c.signedIn && <Button size="sm" onClick={() => void signIn(c)} loading={busy === c.id}>{t('signIn')}</Button>}
                {c.oAuth && !c.eachPerson && c.signedIn && <Button size="sm" variant="secondary" onClick={() => void act(c, 'sign-out')} disabled={busy === c.id}>{t('signOut')}</Button>}
                <Button size="sm" variant="secondary" onClick={() => void act(c, 'test')} loading={busy === c.id}>{t('test')}</Button>
                <Button size="sm" variant="secondary" onClick={() => setEditing(c)}>{t('edit')}</Button>
                <Button size="sm" variant="ghost" onClick={() => void remove(c)}>{t('remove')}</Button>
              </HStack>
            ),
          },
        ]}
      />}
      {editing && (
        <ConnectionDialog
          query={q}
          kinds={kinds.data ?? []}
          connection={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            void changed();
          }}
        />
      )}
    </Panel>
  );
}

interface DialogProps {
  query: string;
  kinds: ConnectionKind[];
  connection: Connection | null;
  onClose: () => void;
  onSaved: () => void;
}

/** A connection's name, kind (only when it's new) and the settings its kind asks for; a secret left blank keeps the stored one. */
function ConnectionDialog({ query, kinds, connection, onClose, onSaved }: DialogProps) {
  const t = useConnectionsTexts();
  const request = useAreaRequest('connections');
  const action = useApiAction();
  const [name, setName] = useState(connection?.name ?? '');
  const [type, setType] = useState(connection?.type ?? kinds[0]?.type ?? '');
  const [settings, setSettings] = useState<Record<string, string>>(connection?.settings ?? {});
  const [secrets, setSecrets] = useState<Record<string, string>>({});
  const [eachPerson, setEachPerson] = useState(connection?.eachPerson ?? false);
  const kind = kinds.find((x) => x.type === type);

  async function save() {
    const body: ConnectionChange = { name: name.trim(), type, settings, secrets, ...(kind?.oAuth ? { eachPerson } : {}) };
    const saved = await action.run(() =>
      connection
        ? request<Connection>(`/${connection.id}${query}`, { method: 'PUT', body })
        : request<Connection>(query, { method: 'POST', body }));
    if (saved) {
      notify.success(t('saved'));
      onSaved();
    }
  }

  return (
    <FormDialog open onOpenChange={(open) => !open && onClose()} title={connection ? t('editTitle', { name: connection.name }) : t('newTitle')}
      submitLabel={t('save')} onSubmit={save} busy={action.busy} error={action.error} size="lg">
      <Field label={t('name')}>
        <Input value={name} maxLength={200} onChange={(e) => setName(e.target.value)} autoFocus />
      </Field>
      {!connection && (
        <Field label={t('type')}>
          <SelectField value={type} onChange={(e) => { setType(e.target.value); setSettings({}); setSecrets({}); }}
            options={kinds.map((x) => ({ value: x.type, label: x.displayName }))} />
        </Field>
      )}
      {(kind?.settings ?? []).map((s) => {
        const kept = !!(s.secret && connection?.secrets[s.name]);
        return (
          <Field key={s.name} label={s.label} required={s.required && !kept} helperText={kept ? t('secretSet') : (s.help ?? undefined)}>
            {s.secret ? (
              <Input type="password" autoComplete="new-password" value={secrets[s.name] ?? ''} placeholder={kept ? '••••••••' : ''}
                onChange={(e) => setSecrets({ ...secrets, [s.name]: e.target.value })} />
            ) : (
              <Input value={settings[s.name] ?? ''} placeholder={s.defaultValue ?? ''} dir="ltr"
                onChange={(e) => setSettings({ ...settings, [s.name]: e.target.value })} />
            )}
          </Field>
        );
      })}
      {kind?.oAuth && (
        <Stack gap="1">
          <SwitchField label={t('eachPerson')} checked={eachPerson} onCheckedChange={setEachPerson} data-testid="connection-each-person" />
          <Text textStyle="caption" color="fg.muted">{t(eachPerson ? 'eachPersonHint' : 'sharedHint')}</Text>
        </Stack>
      )}
      {connection && kind?.oAuth && eachPerson !== connection.eachPerson && <InlineAlert tone="warning">{t('eachPersonSwitch')}</InlineAlert>}
    </FormDialog>
  );
}
