import { useState, type ChangeEvent, type FormEvent } from 'react';
import { chakra, HStack, Input, SimpleGrid, Stack, Text } from '@chakra-ui/react';
import {
  abpExportParams,
  Button,
  DataTable,
  EMPTY_VALUE,
  EmptyState,
  errorText,
  Field,
  InlineAlert,
  ListFooter,
  ListToolbar,
  notify,
  PageHeader,
  Panel,
  RecordKey,
  RowMenu,
  SearchInput,
  SelectField,
  useApiDownload,
  useApiQuery,
  useAreaListSource,
  useAreaRequest,
  useCan,
  useFormatters,
  useListColumns,
  useListGrouping,
  useListState,
  useNavigate,
  type DataTableColumn,
  type ListSource,
} from '@abpjs/ui';
import { AccountDialog, InviteDialog, useAccountMenu, type AccountEditing } from './AccountDialog';
import { DuplicatesPanel } from './DuplicatesPanel';
import { ACCOUNT_EXPORT_COLUMNS, accountCells } from './exportRules';
import { useWrittenName } from './names';
import { guardRoutes, type GuardRoutes } from './routes';
import { AccountStatusPill } from './status';
import { useGuardNs } from './texts';
import type { AccountDto, AccountStatus, DirectoryDto } from './types';

/** AbpGuard's own internal directory, where accounts go unless another internal one is chosen. */
const INTERNAL_DIRECTORY = '00000000-0000-0000-0000-00000000d001';

const STATUSES: AccountStatus[] = ['Active', 'Inactive', 'Locked'];

/** How the list's columns map onto AbpGuard's paging: the last sign-in sorts by its field. */
const LIST_OPTIONS = { sortFields: { lastSignIn: 'lastLoginAt' } };

export interface AccountsScreenProps {
  routes?: GuardRoutes;
  /** Where the rows come from: AbpGuard.HttpApi's `/accounts/page` by default; a host may give its own. */
  source?: ListSource<AccountDto>;
}

/**
 * The accounts the person may see, a page at a time (the design canvas's board): searched by username, name or
 * address, filtered by status, sorted by any column but the directory. A site admin makes internal accounts and
 * invites people here, in dialogs; an account's username opens its quick edit, and its row's menu edits it, opens its
 * page, sends a link to set a new password or the invitation again, deactivates or activates it, or deletes one nobody
 * has used. Accounts that share an address are listed below for a site admin.
 */
export function AccountsScreen({ routes = guardRoutes(), source }: AccountsScreenProps) {
  const t = useGuardNs('accounts');
  const tc = useGuardNs('common');
  const ts = useGuardNs('status.account');
  const fmt = useFormatters();
  const written = useWrittenName();
  const can = useCan();
  const navigate = useNavigate();
  const admin = can('guard.site.admin');
  const served = useAreaListSource<AccountDto>('guard', '/accounts/page', LIST_OPTIONS);
  const download = useApiDownload('guard');
  const list = useListState(source ?? served, { initial: { sort: { columnId: 'username', direction: 'asc' } } });
  const [editing, setEditing] = useState<AccountEditing | null>(null);
  const [inviting, setInviting] = useState(false);
  const rows = useAccountMenu({
    admin,
    onEdit: (id) => setEditing({ mode: 'edit', id }),
    onOpen: (id) => navigate(routes.account(id)),
    onChanged: () => list.reload(),
  });
  const filtered = !!list.query.search.trim() || Object.values(list.query.filters).some(Boolean);

  function clearFilters() {
    list.setSearch('');
    list.setFilter('status', null);
  }

  const columns: DataTableColumn<AccountDto>[] = [
    {
      id: 'username',
      header: tc('username'),
      sortValue: (a) => a.username,
      // The username opens the quick edit; a merged account is read on its page.
      cell: (a) =>
        a.mergedIntoId ? (
          <RecordKey value={a.username} href={routes.account(a.id)} />
        ) : (
          <chakra.button
            type="button"
            fontWeight="semibold"
            textAlign="start"
            color="fg"
            dir="ltr"
            borderRadius="l1"
            focusVisibleRing="outside"
            _hover={{ textDecoration: 'underline' }}
            onClick={() => setEditing({ mode: 'edit', id: a.id })}
          >
            {a.username}
          </chakra.button>
        ),
      skeleton: 'key',
    },
    {
      id: 'displayName',
      header: tc('displayName'),
      sortValue: (a) => a.displayName,
      // Its own direction: an English name in an Arabic list keeps its full stop at its end.
      cell: (a) =>
        a.displayName ? (
          <Text as="span" dir="auto">
            {written(a.displayName, a.displayNames)}
          </Text>
        ) : (
          EMPTY_VALUE
        ),
      skeleton: 'person',
    },
    {
      id: 'email',
      header: tc('email'),
      sortValue: (a) => a.email,
      cell: (a) =>
        a.email ? (
          <Text as="span" color="fg.muted" dir="ltr" wordBreak="break-all">
            {a.email}
          </Text>
        ) : (
          EMPTY_VALUE
        ),
    },
    { id: 'directory', header: tc('directory'), sortValue: (a) => a.directoryName, cell: (a) => a.directoryName },
    { id: 'status', header: tc('status'), sortValue: (a) => a.status, cell: (a) => <AccountStatusPill status={a.status} />, skeleton: 'pill' },
    {
      id: 'lastSignIn',
      header: tc('lastSignIn'),
      nowrap: true,
      sortValue: (a) => (a.lastLoginAt ? new Date(a.lastLoginAt) : null),
      cell: (a) => (
        <Text as="span" color="fg.muted">
          {a.lastLoginAt ? fmt.dateTime(a.lastLoginAt) : a.invited ? t('invitedPill') : EMPTY_VALUE}
        </Text>
      ),
      skeleton: 'date',
    },
    {
      id: 'actions',
      header: (
        <Text as="span" srOnly>
          {tc('actions')}
        </Text>
      ),
      align: 'end',
      cell: (a) => <RowMenu label={t('menuLabel', { name: a.username })} items={rows.menu(a)} />,
    },
  ];
  const names: Record<string, string> = {
    username: tc('username'),
    displayName: tc('displayName'),
    email: tc('email'),
    directory: tc('directory'),
    status: tc('status'),
    lastSignIn: tc('lastSignIn'),
    createdAt: tc('createdAt'),
  };
  const shown = useListColumns(columns, { labels: names, always: ['username', 'actions'], storageKey: 'guard.accounts' });
  const grouping = useListGrouping(list, {
    of: (a, by) => (by === 'status' ? a.status : a.directoryId),
    label: (g, by) => (by === 'status' ? ts(g.key) : g.label),
  });

  return (
    <>
      <PageHeader
        title={t('title')}
        description={t('subtitle')}
        actions={
          admin && (
            <HStack gap="2">
              <Button onClick={() => setInviting(true)}>{t('invite')}</Button>
              <Button variant="primary" onClick={() => setEditing({ mode: 'create' })}>
                {t('add')}
              </Button>
            </HStack>
          )
        }
      />
      <Stack gap="section">
        <Stack gap="field">
          <InlineAlert tone="danger">{rows.error}</InlineAlert>
          <ListToolbar
            list={list}
            sort={(['username', 'displayName', 'email', 'directory', 'status', 'lastSignIn'] as const).map((id) => ({ id, label: names[id] }))}
            groups={[
              { id: 'status', label: tc('status') },
              { id: 'directory', label: tc('directory') },
            ]}
            columns={shown}
            export={{
              fields: ACCOUNT_EXPORT_COLUMNS.map((id) => ({ id, label: names[id] })),
              getRowId: (a) => a.id,
              cells: accountCells,
              run: (choice, signal) => download(`/accounts/export?${abpExportParams(list.query, choice, LIST_OPTIONS)}`, { signal }, 'accounts.csv'),
            }}
          >
            <SearchInput
              size="sm"
              maxW="sm"
              value={list.query.search}
              onChange={(e) => list.setSearch(e.target.value)}
              placeholder={t('searchPlaceholder')}
              aria-label={t('search')}
            />
            <SelectField
              size="sm"
              width="12rem"
              aria-label={tc('status')}
              value={list.query.filters.status ?? ''}
              onChange={(e) => list.setFilter('status', e.target.value || null)}
              options={[{ value: '', label: t('allStatuses') }, ...STATUSES.map((s) => ({ value: s, label: ts(s) }))]}
            />
          </ListToolbar>
          <Panel flush>
            <DataTable
              aria-label={t('title')}
              columns={shown.columns}
              grouping={grouping}
              getRowId={(a) => a.id}
              empty={
                filtered ? (
                  <EmptyState
                    kind="no-filter-match"
                    title={t('noMatchTitle')}
                    description={t('noMatchText')}
                    secondaryAction={<Button onClick={clearFilters}>{t('clearFilters')}</Button>}
                  />
                ) : (
                  t('empty')
                )
              }
              {...list.table}
            />
          </Panel>
          <ListFooter list={list} />
        </Stack>
        {admin && <DuplicatesPanel routes={routes} />}
      </Stack>

      <AccountDialog
        editing={editing}
        routes={routes}
        onClose={() => setEditing(null)}
        onSaved={(saved, created) => {
          setEditing(null);
          notify.success(t(created ? 'created' : 'saved', { username: saved.username }));
          list.reload();
        }}
        onDeleted={(gone) => {
          setEditing(null);
          notify.success(t('deleted', { username: gone.username }));
          list.reload();
        }}
      />
      <InviteDialog open={inviting} onClose={() => setInviting(false)} onInvited={() => list.reload()} />
      {rows.confirm}
    </>
  );
}

/**
 * Creating an internal account: username, display name, an optional address and a password, in AbpGuard's own internal
 * directory or another internal one when there are several. For a host's own accounts page too.
 *
 * @deprecated `AccountDialog` makes accounts (and quick-edits them) in the dialog with its preview; this panel goes in
 * a later release.
 */
export function CreateAccountPanel({ onDone, onCancel }: { onDone: (created: AccountDto) => void; onCancel: () => void }) {
  const t = useGuardNs('accounts');
  const tc = useGuardNs('common');
  const request = useAreaRequest('guard');
  const [form, setForm] = useState({ username: '', displayName: '', email: '', password: '' });
  const [directoryId, setDirectoryId] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // Accounts are made in a directory AbpGuard keeps: its own, or another internal one (customers, say).
  const internal = (useApiQuery<DirectoryDto[]>('guard', '/directories').data ?? []).filter((d) => d.type === 'internal');

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const created = await request<AccountDto>('/accounts', { method: 'POST', body: { ...form, ...(directoryId ? { directoryId } : {}) } });
      onDone(created);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  const set = (k: keyof typeof form) => (e: ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));

  return (
    <Panel title={t('createTitle')} description={t('createHint')}>
      <form onSubmit={submit}>
        <Stack gap="field">
          <SimpleGrid columns={{ base: 1, md: 2 }} gap="field">
            <Field label={tc('username')} required>
              <Input value={form.username} onChange={set('username')} autoComplete="off" />
            </Field>
            <Field label={tc('displayName')} required>
              <Input value={form.displayName} onChange={set('displayName')} />
            </Field>
            <Field
              label={tc('email')}
              optionalText={
                <Text as="span" color="fg.subtle">
                  {tc('optional')}
                </Text>
              }
            >
              <Input type="email" value={form.email} onChange={set('email')} dir="ltr" />
            </Field>
            <Field label={tc('password')} required>
              <Input type="password" value={form.password} onChange={set('password')} autoComplete="new-password" />
            </Field>
            {internal.length > 1 && (
              <Field label={tc('directory')}>
                <SelectField
                  value={directoryId}
                  onChange={(e) => setDirectoryId(e.target.value)}
                  options={internal.map((d) => ({ value: d.id === INTERNAL_DIRECTORY ? '' : d.id, label: d.name }))}
                />
              </Field>
            )}
          </SimpleGrid>
          <InlineAlert tone="danger">{error}</InlineAlert>
          <HStack gap="2">
            <Button type="submit" variant="primary" loading={busy}>
              {t('createSubmit')}
            </Button>
            <Button onClick={onCancel}>{tc('cancel')}</Button>
          </HStack>
        </Stack>
      </form>
    </Panel>
  );
}
