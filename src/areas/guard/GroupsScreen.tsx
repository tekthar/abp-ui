import { useState, type FormEvent } from 'react';
import { chakra, HStack, Input, SimpleGrid, Stack, Text } from '@chakra-ui/react';
import { ExternalLink, Pencil, Trash2, Users } from 'lucide-react';
import {
  abpExportParams,
  AppLink,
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
  RowMenu,
  SearchInput,
  SelectField,
  StatusPill,
  TranslatedInput,
  useApiAction,
  useApiDownload,
  useApiQuery,
  useAreaListSource,
  useAreaRequest,
  useCan,
  useListColumns,
  useListGrouping,
  useListState,
  useNavigate,
  type DataTableColumn,
  type ListSource,
  type RowMenuEntry,
} from '@abpjs/ui';
import { fromNamesValue, splitList } from '@abpjs/ui/rules';
import { GROUP_EXPORT_COLUMNS, groupCells } from './exportRules';
import { GroupDialog, GroupKindPill, useDeleteGroup, type GroupEditing } from './GroupDialog';
import { canDelete, canEdit } from './groupRules';
import { useWrittenName } from './names';
import { guardRoutes, type GuardRoutes } from './routes';
import { useGuardNs } from './texts';
import { num, type DirectoryDto, type GroupDto } from './types';

const KINDS = ['standard', 'directory', 'ou', 'organization'] as const;

export interface GroupsScreenProps {
  routes?: GuardRoutes;
  /** Where the rows come from: AbpGuard.HttpApi's `/groups/page` by default; a host may give its own. */
  source?: ListSource<GroupDto>;
}

/**
 * The groups, a page at a time (the design canvas's board): local ones made here, synced ones from a directory, and
 * those AbpGuard keeps itself (everyone in a directory, an OU). Searched by name, filtered by directory and kind, sorted
 * by name, kind or directory. A site admin makes groups here, in the dialog with its preview; a group made here opens
 * there for a quick edit, any other on its page. A row's menu edits it, opens its page for its members, or deletes it.
 */
export function GroupsScreen({ routes = guardRoutes(), source }: GroupsScreenProps) {
  const t = useGuardNs('groups');
  const tc = useGuardNs('common');
  const written = useWrittenName();
  const can = useCan();
  const navigate = useNavigate();
  const admin = can('guard.site.admin');
  const dirs = useApiQuery<DirectoryDto[]>('guard', '/directories');
  const served = useAreaListSource<GroupDto>('guard', '/groups/page');
  const download = useApiDownload('guard');
  const list = useListState(source ?? served, { initial: { sort: { columnId: 'name', direction: 'asc' } } });
  const deleteGroup = useDeleteGroup();
  const action = useApiAction();
  const [editing, setEditing] = useState<GroupEditing | null>(null);
  const filtered = !!list.query.search.trim() || Object.values(list.query.filters).some(Boolean);

  function clearFilters() {
    list.setSearch('');
    list.setFilter('directoryId', null);
    list.setFilter('kind', null);
  }

  async function remove(g: GroupDto) {
    if (await deleteGroup({ id: g.id, name: written(g.name, g.names) }, action)) list.reload();
  }

  function menu(g: GroupDto): RowMenuEntry[] {
    const editable = admin && canEdit(g);
    return [
      ...(editable ? [{ id: 'edit', label: t('edit'), icon: <Pencil />, onSelect: () => setEditing({ mode: 'edit', id: g.id, group: g }) }] : []),
      // Members are added and removed on the group's page; one kept elsewhere is read there.
      editable
        ? { id: 'members', label: t('manageMembers'), icon: <Users />, onSelect: () => navigate(routes.group(g.id)) }
        : { id: 'open', label: t('openPage'), icon: <ExternalLink />, onSelect: () => navigate(routes.group(g.id)) },
      ...(admin && canDelete(g)
        ? [
            { separator: true as const },
            { id: 'delete', label: tc('delete'), icon: <Trash2 />, danger: true, disabled: action.busy, onSelect: () => void remove(g) },
          ]
        : []),
    ];
  }

  const columns: DataTableColumn<GroupDto>[] = [
    {
      id: 'name',
      header: tc('name'),
      sortValue: (g) => g.name,
      // Every name looks the same: one made here opens the quick edit, any other its page.
      cell: (g) =>
        admin && canEdit(g) ? (
          <chakra.button
            type="button"
            fontWeight="semibold"
            textAlign="start"
            color="fg"
            borderRadius="l1"
            focusVisibleRing="outside"
            _hover={{ textDecoration: 'underline' }}
            onClick={() => setEditing({ mode: 'edit', id: g.id, group: g })}
          >
            {written(g.name, g.names)}
          </chakra.button>
        ) : (
          <AppLink href={routes.group(g.id)} fontWeight="semibold" color="fg">
            {written(g.name, g.names)}
          </AppLink>
        ),
    },
    { id: 'kind', header: t('kind'), sortValue: (g) => g.kind, cell: (g) => <GroupKindPill kind={g.kind} />, skeleton: 'pill' },
    {
      id: 'description',
      header: tc('description'),
      // One line, the whole of it in its title, so the row's menu stays in view; its own direction (an English one in Arabic).
      cell: (g) =>
        g.description ? (
          <Text as="span" display="block" maxW="14rem" truncate color="fg.muted" dir="auto" title={g.description}>
            {g.description}
          </Text>
        ) : (
          EMPTY_VALUE
        ),
    },
    { id: 'directory', header: tc('directory'), sortValue: (g) => g.directoryName, cell: (g) => g.directoryName },
    {
      id: 'source',
      header: tc('source'),
      cell: (g) => (g.isLocal ? <StatusPill tone="accent">{t('local')}</StatusPill> : <StatusPill tone="info">{t('synced')}</StatusPill>),
      skeleton: 'pill',
    },
    { id: 'members', header: t('directMembers'), numeric: true, cell: (g) => num(g.directMemberCount) },
    { id: 'memberGroups', header: t('memberGroups'), numeric: true, cell: (g) => num(g.memberGroupCount) },
    {
      id: 'actions',
      header: (
        <Text as="span" srOnly>
          {tc('actions')}
        </Text>
      ),
      align: 'end',
      cell: (g) => <RowMenu label={t('menuLabel', { name: written(g.name, g.names) })} items={menu(g)} />,
    },
  ];
  const names: Record<string, string> = {
    name: tc('name'),
    kind: t('kind'),
    description: tc('description'),
    directory: tc('directory'),
    source: tc('source'),
    members: t('directMembers'),
    memberGroups: t('memberGroups'),
  };
  const shown = useListColumns(columns, { labels: names, always: ['name', 'actions'], storageKey: 'guard.groups' });
  const grouping = useListGrouping(list, {
    of: (g, by) => (by === 'kind' ? g.kind : g.directoryId),
    label: (g, by) => (by === 'kind' ? t(`kinds.${g.key}`) : g.label),
  });

  return (
    <>
      <PageHeader
        title={t('title')}
        description={t('subtitle')}
        actions={
          admin && (
            <Button variant="primary" onClick={() => setEditing({ mode: 'create' })}>
              {t('add')}
            </Button>
          )
        }
      />
      <Stack gap="field">
        <InlineAlert tone="danger">{action.error}</InlineAlert>
        <ListToolbar
          list={list}
          sort={(['name', 'kind', 'directory'] as const).map((id) => ({ id, label: names[id] }))}
          groups={[
            { id: 'kind', label: t('kind') },
            { id: 'directory', label: tc('directory') },
          ]}
          columns={shown}
          export={{
            fields: GROUP_EXPORT_COLUMNS.map((id) => ({ id, label: names[id] })),
            getRowId: (g) => g.id,
            cells: groupCells,
            run: (choice, signal) => download(`/groups/export?${abpExportParams(list.query, choice)}`, { signal }, 'groups.csv'),
          }}
        >
          <SearchInput
            size="sm"
            maxW="sm"
            value={list.query.search}
            onChange={(e) => list.setSearch(e.target.value)}
            placeholder={t('searchPlaceholder')}
            aria-label={t('searchPlaceholder')}
          />
          <SelectField
            size="sm"
            width="14rem"
            aria-label={tc('directory')}
            value={list.query.filters.directoryId ?? ''}
            onChange={(e) => list.setFilter('directoryId', e.target.value || null)}
            options={[{ value: '', label: t('allDirectories') }, ...(dirs.data ?? []).map((d) => ({ value: d.id, label: d.name }))]}
          />
          <SelectField
            size="sm"
            width="14rem"
            aria-label={t('kind')}
            value={list.query.filters.kind ?? ''}
            onChange={(e) => list.setFilter('kind', e.target.value || null)}
            options={[{ value: '', label: t('kind') }, ...KINDS.map((k) => ({ value: k, label: t(`kinds.${k}`) }))]}
          />
        </ListToolbar>
        <Panel flush>
          <DataTable
            aria-label={t('title')}
            columns={shown.columns}
            grouping={grouping}
            getRowId={(g) => g.id}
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

      <GroupDialog
        editing={editing}
        routes={routes}
        onClose={() => setEditing(null)}
        onSaved={(saved, created) => {
          setEditing(null);
          notify.success(t(created ? 'created' : 'saved', { name: written(saved.name, saved.names) }));
          list.reload();
        }}
        onDeleted={() => {
          setEditing(null);
          list.reload();
        }}
      />
    </>
  );
}

/**
 * Creating a group: its name by language, a description, the directory it's in (the internal one by default), and its
 * kind; an organization takes the email domains whose people join it. For a host's own groups page too.
 *
 * @deprecated `GroupDialog` makes groups (and edits them) in the dialog with its preview; this panel goes in a later
 * release.
 */
export function CreateGroupPanel({ directories, onDone, onCancel }: { directories: DirectoryDto[]; onDone: (created: GroupDto) => void; onCancel: () => void }) {
  const t = useGuardNs('groups');
  const tc = useGuardNs('common');
  const request = useAreaRequest('guard');
  const [nameValue, setNameValue] = useState<Record<string, string>>({});
  const { name, names } = fromNamesValue(nameValue);
  const [description, setDescription] = useState('');
  const [directoryId, setDirectoryId] = useState('');
  const [kind, setKind] = useState<'standard' | 'organization'>('standard');
  const [domains, setDomains] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const created = await request<GroupDto>('/groups', {
        method: 'POST',
        body: {
          name,
          names,
          description: description || null,
          ...(directoryId ? { directoryId } : {}),
          kind,
          ...(kind === 'organization' ? { emailDomains: splitList(domains) } : {}),
        },
      });
      onDone(created);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Panel title={t('create')}>
      <form onSubmit={submit}>
        <Stack gap="field">
          <SimpleGrid columns={{ base: 1, md: 3 }} gap="field">
            <Field label={tc('name')} required>
              <TranslatedInput value={nameValue} onChange={setNameValue} aria-label={tc('name')} />
            </Field>
            <Field label={tc('description')}>
              <Input value={description} onChange={(e) => setDescription(e.target.value)} />
            </Field>
            <Field label={tc('directory')} helperText={t('directoryHint')}>
              <SelectField
                value={directoryId}
                onChange={(e) => setDirectoryId(e.target.value)}
                options={[
                  { value: '', label: t('internalDefault') },
                  ...directories.filter((d) => d.type !== 'internal').map((d) => ({ value: d.id, label: d.name })),
                ]}
              />
            </Field>
            <Field label={t('kind')} helperText={t('kindHint')}>
              <SelectField
                value={kind}
                onChange={(e) => setKind(e.target.value as 'standard' | 'organization')}
                options={(['standard', 'organization'] as const).map((k) => ({ value: k, label: t(`kinds.${k}`) }))}
              />
            </Field>
            {kind === 'organization' && (
              <Field label={t('domains')} helperText={t('domainsHint')}>
                <Input value={domains} onChange={(e) => setDomains(e.target.value)} dir="ltr" placeholder="acme.com" />
              </Field>
            )}
          </SimpleGrid>
          <InlineAlert tone="danger">{error}</InlineAlert>
          <HStack gap="2">
            <Button type="submit" variant="primary" loading={busy}>
              {t('create')}
            </Button>
            <Button onClick={onCancel}>{tc('cancel')}</Button>
          </HStack>
        </Stack>
      </form>
    </Panel>
  );
}
