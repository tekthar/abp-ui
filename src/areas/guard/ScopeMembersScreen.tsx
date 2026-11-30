import { useCallback, useRef, useState, type ReactNode } from 'react';
import { chakra, HStack, Input, Stack, Text } from '@chakra-ui/react';
import {
  AbpApiError,
  Button,
  DataTable,
  errorText,
  Field,
  FormDialog,
  GroupPicker,
  HostSlot,
  InlineAlert,
  notify,
  Panel,
  PersonChip,
  PersonPicker,
  SegmentedControl,
  SelectField,
  StatusPill,
  useApiQuery,
  useAreaRequest,
  useConfirm,
  useFormatters,
  type DataTableColumn,
  type PickerGroup,
  type PickerPerson,
} from '@abpjs/ui';
import { useGuardNs } from './texts';
import type { AccountDto, AddScopeMemberInput, ChangeScopeMemberInput, GroupDto, ScopeCandidatesDto, ScopeMemberDto, ScopeMembersDto, ScopeRoleDto } from './types';

/** A person the add dialog offers; an agent's account is marked. */
type CandidatePerson = PickerPerson & { isAgent?: boolean };

/** Who may hold a role in a scope: a person's account, a group (everyone in it), or anonymous visitors (anyone). */
export type ScopePrincipalType = 'Account' | 'Group' | 'Anonymous';

/**
 * What the slot `guard.members.add.fields` receives to send the host's details with the new member: it registers a
 * function giving its part of `details` (or null), read as the person adds, and gets a way to take it back. A function
 * that throws stops the add, and the dialog shows its message.
 */
export type RegisterMemberDetails = (details: () => Record<string, unknown> | null | undefined) => () => void;

export interface ScopeMembersScreenProps {
  /** The scope, as the host's `IScopeMembership` answers it (`project:{id}`, `unit:{id}`). */
  scopeKey: string;
  /** The panel's title; "Members (n)" by default. */
  title?: ReactNode;
  /** Under the title; who has a role in the scope's label by default. */
  description?: ReactNode;
  /**
   * Searches people to add. AbpGuard's own account list (`/accounts?search=`) by default, which needs the caller to
   * read accounts: a host whose scope managers aren't admins gives its own (the people of the project, say).
   */
  searchAccounts?: (text: string) => Promise<PickerPerson[]>;
  /** Searches groups to add. AbpGuard's own group list by default, which only site admins may read. */
  searchGroups?: (text: string) => Promise<PickerGroup[]>;
  /** A member was added, changed or removed. */
  onChange?: () => void;
}

const KINDS: ScopePrincipalType[] = ['Account', 'Group', 'Anonymous'];

/** Characters as a person counts them (an accented or Arabic letter is one), as AbpGuard counts a search's length. */
function letters(text: string): number {
  if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) return [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(text)].length;
  return Array.from(text).length;
}

/**
 * A scope's members through AbpGuard's scope members (0.10.0): each person, group and anonymous visitors with their
 * role there, what roles the caller may give and to whom (the host's `IScopeMembership` decides), a role changed in its
 * row, a member added in a dialog and removed after asking. Each write is a step-up ("members"), asked by the
 * foundation's dialog. A host adds its own details in two slots: `guard.members.add.fields` in the add dialog
 * (`{ scopeKey, principalType, register }`) and `guard.members.row.panel` under a member's name
 * (`{ scopeKey, member, reload }`).
 */
export function ScopeMembersScreen({ scopeKey, title, description, searchAccounts, searchGroups, onChange }: ScopeMembersScreenProps) {
  const t = useGuardNs('scopeMembers');
  const fmt = useFormatters();
  const confirm = useConfirm();
  const request = useAreaRequest('guard');
  const base = `/scopes/${encodeURIComponent(scopeKey)}/members`;
  const query = useApiQuery<ScopeMembersDto>('guard', base);
  const data = query.data;
  const roles = data?.roles ?? [];
  const canEdit = data?.canEdit ?? false;
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const reload = query.reload;

  const label = data?.label ?? '';
  const mayGive = (key: string) => roles.some((r) => r.key === key && r.mayGive);
  const roleName = (key: string, fallback?: string) => roles.find((r) => r.key === key)?.name || fallback || key;
  const nameOf = (m: ScopeMemberDto) => (m.principalType === 'Anonymous' ? t('kind.Anonymous') : m.principalName);
  const giveable = roles.filter((r) => r.mayGive);

  async function change(m: ScopeMemberDto, roleKey: string) {
    if (roleKey === m.roleKey) return;
    setBusy(m.grantId);
    setError(null);
    try {
      // A new role is a new grant (a new id): the rows are read back, not patched.
      const body: ChangeScopeMemberInput = { roleKey, validUntil: m.validUntil, details: null };
      await request<ScopeMemberDto>(`${base}/${m.grantId}`, { method: 'PUT', body });
      await reload();
      notify.success(t('changed', { name: nameOf(m), role: roleName(roleKey) }));
      onChange?.();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(null);
    }
  }

  async function remove(m: ScopeMemberDto) {
    const yes = await confirm({
      title: t('removeTitle', { name: nameOf(m), label }),
      description: t('removeHint', { role: roleName(m.roleKey, m.roleName) }),
      confirmLabel: t('remove'),
      danger: true,
    });
    if (!yes) return;
    setBusy(m.grantId);
    setError(null);
    try {
      await request(`${base}/${m.grantId}`, { method: 'DELETE' });
      await reload();
      notify.success(t('removed', { name: nameOf(m) }));
      onChange?.();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(null);
    }
  }

  const columns: DataTableColumn<ScopeMemberDto>[] = [
    {
      id: 'member',
      header: t('member'),
      sortValue: (m) => nameOf(m),
      cell: (m) => (
        <Stack gap="1" align="start">
          <HStack gap="2" wrap="wrap">
            {m.principalType === 'Account' && <PersonChip id={m.principalId} name={m.principalName} />}
            {m.principalType === 'Group' && (
              <>
                <Text as="span" fontWeight="medium">
                  {m.principalName}
                </Text>
                <StatusPill tone="info" dot={false}>
                  {t('kind.Group')}
                </StatusPill>
              </>
            )}
            {/* Anonymous visitors are one principal, anyone at all: the pill is their name. */}
            {m.principalType === 'Anonymous' && (
              <StatusPill tone="warning" dot={false}>
                {t('kind.Anonymous')}
              </StatusPill>
            )}
          </HStack>
          <HostSlot name="guard.members.row.panel" context={{ scopeKey, member: m, reload }} />
        </Stack>
      ),
    },
    {
      id: 'role',
      header: t('role'),
      sortValue: (m) => roleName(m.roleKey, m.roleName),
      cell: (m) => {
        const options = giveable.filter((r) => r.subjects.includes(m.principalType));
        if (!canEdit || !mayGive(m.roleKey) || options.length < 2) return roleName(m.roleKey, m.roleName);
        return (
          // Wide enough for a role's name; on a phone the table scrolls sideways instead of squeezing it.
          <chakra.div minW="9rem">
            <SelectField
              size="sm"
              aria-label={t('roleOf', { name: nameOf(m), role: roleName(m.roleKey, m.roleName) })}
              value={m.roleKey}
              disabled={busy != null}
              onChange={(e) => void change(m, e.target.value)}
              options={options.map((r) => ({ value: r.key, label: r.name || r.key }))}
              data-testid="scope-member-role"
            />
          </chakra.div>
        );
      },
    },
    {
      id: 'ends',
      header: t('ends'),
      nowrap: true,
      sortValue: (m) => (m.validUntil ? new Date(m.validUntil) : null),
      cell: (m) =>
        m.validUntil ? (
          fmt.dateTime(m.validUntil, { dateStyle: 'medium' })
        ) : (
          <Text as="span" color="fg.muted">
            {t('noEnd')}
          </Text>
        ),
    },
    { id: 'since', header: t('since'), nowrap: true, sortValue: (m) => new Date(m.createdAt), cell: (m) => fmt.dateTime(m.createdAt, { dateStyle: 'medium' }) },
    ...(canEdit
      ? [
          {
            id: 'actions',
            header: (
              <Text as="span" srOnly>
                {t('remove')}
              </Text>
            ),
            align: 'end' as const,
            cell: (m: ScopeMemberDto) =>
              mayGive(m.roleKey) ? (
                <Button size="sm" variant="ghost" danger loading={busy === m.grantId} disabled={busy != null}
                  aria-label={t('removeLabel', { name: nameOf(m), role: roleName(m.roleKey, m.roleName) })} onClick={() => void remove(m)}>
                  {t('remove')}
                </Button>
              ) : null,
          },
        ]
      : []),
  ];

  const count = data?.members.length ?? 0;
  return (
    <Panel
      title={title ?? t('title', { count })}
      description={description ?? (label ? t('hint', { label }) : undefined)}
      actions={
        canEdit && giveable.length > 0 ? (
          <Button size="sm" variant="primary" onClick={() => setAdding(true)} data-testid="scope-member-add">
            {t('add')}
          </Button>
        ) : undefined
      }
      flush
      data-testid="scope-members"
    >
      <InlineAlert tone="danger">{error}</InlineAlert>
      <DataTable
        aria-label={t('title', { count })}
        columns={columns}
        rows={data?.members}
        getRowId={(m) => m.grantId}
        loading={query.loading}
        error={query.error}
        empty={t('empty')}
        defaultSort={{ columnId: 'member', direction: 'asc' }}
      />
      {adding && (
        <AddMemberDialog
          scopeKey={scopeKey}
          base={base}
          label={label}
          roles={giveable}
          members={data?.members ?? []}
          searchAccounts={searchAccounts}
          searchGroups={searchGroups}
          onClose={() => setAdding(false)}
          onAdded={async () => {
            setAdding(false);
            await reload();
            onChange?.();
          }}
        />
      )}
    </Panel>
  );
}

function AddMemberDialog({
  scopeKey,
  base,
  label,
  roles,
  members,
  searchAccounts,
  searchGroups,
  onClose,
  onAdded,
}: {
  scopeKey: string;
  base: string;
  label: string;
  roles: ScopeRoleDto[];
  members: ScopeMemberDto[];
  searchAccounts?: (text: string) => Promise<PickerPerson[]>;
  searchGroups?: (text: string) => Promise<PickerGroup[]>;
  onClose: () => void;
  onAdded: () => Promise<void>;
}) {
  const t = useGuardNs('scopeMembers');
  const request = useAreaRequest('guard');
  // Only the kinds some role the caller may give can go to.
  const kinds = KINDS.filter((k) => roles.some((r) => r.subjects.includes(k)));
  const [kind, setKind] = useState<ScopePrincipalType>(kinds[0] ?? 'Account');
  const [person, setPerson] = useState<CandidatePerson | null>(null);
  const [group, setGroup] = useState<PickerGroup | null>(null);
  const [roleKey, setRoleKey] = useState('');
  const [ends, setEnds] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const contributors = useRef(new Set<() => Record<string, unknown> | null | undefined>());
  const register = useCallback<RegisterMemberDetails>((details) => {
    contributors.current.add(details);
    return () => {
      contributors.current.delete(details);
    };
  }, []);

  const offered = roles.filter((r) => r.subjects.includes(kind));
  // No role until one is picked (the first offered is often the most powerful); with one on offer, that one.
  const chosen = offered.find((r) => r.key === roleKey) ?? (offered.length === 1 ? offered[0] : undefined);
  const picked = kind === 'Account' ? person : kind === 'Group' ? group : null;
  const ready = chosen != null && (kind === 'Anonymous' || picked != null);

  // AbpGuard 0.11.0's search for whoever may change the members. A 0.10.0 server hasn't it (405: the path meets its
  // PUT and DELETE of a member; 404 behind some proxies), and then AbpGuard's own lists, which need the caller to read
  // accounts and, for groups, to be a site admin.
  const older = useRef(false);
  async function candidates(text: string, type: 'Account' | 'Group'): Promise<ScopeCandidatesDto | null> {
    if (older.current) return null;
    // The server looks from two characters as a person counts them; shorter, there's nothing to ask it.
    if (letters(text.trim()) < 2) return { accounts: [], groups: [] };
    try {
      return await request<ScopeCandidatesDto>(`${base}/candidates?${new URLSearchParams({ search: text, type })}`);
    } catch (e) {
      // No such route: a 405, or a 404 without AbpGuard's error body (a proxy's). AbpGuard's own 404 (the scope has gone)
      // is a real answer, shown as one, and so are a 403 and a 429.
      if (e instanceof AbpApiError && (e.status === 405 || (e.status === 404 && e.code == null && /^404/.test(e.message)))) {
        older.current = true;
        return null;
      }
      throw e;
    }
  }
  const accounts = searchAccounts ?? (async (text: string): Promise<CandidatePerson[]> => {
    const found = await candidates(text, 'Account');
    if (found) return found.accounts;
    return (await request<AccountDto[]>(`/accounts?${new URLSearchParams({ search: text })}`)).slice(0, 20);
  });
  const groups = searchGroups ?? (async (text: string): Promise<PickerGroup[]> => {
    const found = await candidates(text, 'Group');
    if (found) return found.groups;
    return (await request<GroupDto[]>(`/groups?${new URLSearchParams({ search: text })}`)).slice(0, 20);
  });

  async function add() {
    if (!chosen || !ready) return;
    setBusy(true);
    setError(null);
    try {
      // The host's details go with the member, so its own check sees them before anything is written.
      const parts = [...contributors.current].map((give) => give()).filter((p): p is Record<string, unknown> => p != null);
      const details = parts.length ? Object.assign({}, ...parts) : null;
      const body: AddScopeMemberInput = {
        roleKey: chosen.key,
        principalType: kind,
        principalId: kind === 'Anonymous' ? null : picked!.id,
        // The role ends as the chosen day starts, in the person's own time.
        validUntil: ends ? new Date(`${ends}T00:00:00`).toISOString() : null,
        details,
      };
      const member = await request<ScopeMemberDto>(base, { method: 'POST', body });
      const name = kind === 'Anonymous' ? t('kind.Anonymous') : member.principalName;
      const role = chosen.name || chosen.key;
      notify.success(members.some((m) => m.grantId === member.grantId) ? t('already', { name, role }) : t('added', { name, role }));
      await onAdded();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  const today = new Date();
  const tomorrow = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
  const minDay = `${tomorrow.getFullYear()}-${String(tomorrow.getMonth() + 1).padStart(2, '0')}-${String(tomorrow.getDate()).padStart(2, '0')}`;

  return (
    <FormDialog
      open
      onOpenChange={(open) => !open && !busy && onClose()}
      title={t('addTitle', { label })}
      submitLabel={t('addSubmit')}
      onSubmit={add}
      busy={busy}
      error={error}
      submitDisabled={!ready}
    >
      {kinds.length > 1 && (
        <Field label={t('who')}>
          <SegmentedControl<ScopePrincipalType>
            aria-label={t('who')}
            value={kind}
            onValueChange={setKind}
            items={kinds.map((k) => ({ value: k, label: t(`kind.${k}`) }))}
          />
        </Field>
      )}
      {kind === 'Account' && (
        <Field label={t('person')} required>
          <PersonPicker<CandidatePerson>
            aria-label={t('person')}
            value={person}
            onChange={setPerson}
            search={accounts}
            messages={{ placeholder: t('searchPerson') }}
            badge={(p) =>
              p.isAgent ? (
                <StatusPill tone="info" dot={false}>
                  {t('agent')}
                </StatusPill>
              ) : null
            }
          />
        </Field>
      )}
      {kind === 'Group' && (
        <Field label={t('group')} required>
          <GroupPicker aria-label={t('group')} value={group} onChange={setGroup} search={groups} messages={{ placeholder: t('searchGroup') }} />
        </Field>
      )}
      {kind === 'Anonymous' && <InlineAlert tone="warning">{t('anonymousHint')}</InlineAlert>}
      <Field label={t('role')} required helperText={chosen?.description ?? undefined}>
        <SelectField
          value={chosen?.key ?? ''}
          onChange={(e) => setRoleKey(e.target.value)}
          options={[
            ...(offered.length === 1 ? [] : [{ value: '', label: t('chooseRole'), disabled: true }]),
            ...offered.map((r) => ({ value: r.key, label: r.name || r.key })),
          ]}
          data-testid="scope-member-new-role"
        />
      </Field>
      <Field label={t('ends')} helperText={t('endsHint')}>
        <Input type="date" value={ends} min={minDay} onChange={(e) => setEnds(e.target.value)} maxW="xs" />
      </Field>
      <HostSlot name="guard.members.add.fields" context={{ scopeKey, principalType: kind, register }} />
    </FormDialog>
  );
}
