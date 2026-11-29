import { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { HStack, Input, Stack, Text } from '@chakra-ui/react';
import { Building2, Globe, Network, Users } from 'lucide-react';
import {
  Button,
  EMPTY_VALUE,
  Field,
  FormDialog,
  IconTile,
  Loading,
  PreviewCard,
  SegmentedControl,
  SelectField,
  StatusPill,
  TranslatedInput,
  useApiAction,
  useApiQuery,
  useAreaRequest,
  useConfirm,
  useNavigate,
} from '@abpjs/ui';
import { fromNamesValue, toNamesValue } from '@abpjs/ui/rules';
import { canDelete, createBody, domainList, formOf, kindTone, updateBody, type GroupForm, type MadeKind } from './groupRules';
import { useWrittenName } from './names';
import { guardRoutes, type GuardRoutes } from './routes';
import { useGuardNs } from './texts';
import { num, type DirectoryDto, type GroupDetailDto, type GroupDto } from './types';

/** What the dialog shows: a new group, or a quick edit of one (by its id; its `GroupDto` when the list has it). */
export type GroupEditing = { mode: 'create' } | { mode: 'edit'; id: string; group?: GroupDto };

export interface GroupDialogProps {
  /** Open with this; null closes it. */
  editing: GroupEditing | null;
  onClose: () => void;
  /** Saved: created, or changed. The host closes the dialog and reads its list again. */
  onSaved: (group: GroupDto, created: boolean) => void;
  /** Deleted from the dialog, after its confirm. The host closes the dialog and reads its list again. */
  onDeleted: (group: GroupDto) => void;
  routes?: GuardRoutes;
}

const KIND_ICONS: Record<string, typeof Users> = { standard: Users, organization: Building2, directory: Globe, ou: Network };

/** A group's kind, as a pill in its tone (the canvas's board): Group, Organization, Everyone in a directory, OU. */
export function GroupKindPill({ kind }: { kind: string }) {
  const t = useGuardNs('groups');
  return (
    <StatusPill dot={false} tone={kindTone(kind)}>
      {t(`kinds.${kind}`)}
    </StatusPill>
  );
}

/**
 * Deleting a group, after a confirm: what a list's menu and the dialog share. Runs in the caller's action, so a
 * refusal shows where it was asked; true once it's gone.
 */
export function useDeleteGroup() {
  const t = useGuardNs('groupDetail');
  const tc = useGuardNs('common');
  const request = useAreaRequest('guard');
  const confirm = useConfirm();
  return useCallback(
    async (group: { id: string; name: string }, action: Pick<ReturnType<typeof useApiAction>, 'run'>): Promise<boolean> => {
      if (!(await confirm({ title: t('deleteTitle', { name: group.name }), confirmLabel: tc('delete'), danger: true }))) return false;
      const done = await action.run(async () => {
        await request(`/groups/${group.id}`, { method: 'DELETE' });
        return true;
      });
      return done === true;
    },
    [confirm, request, t, tc],
  );
}

/**
 * A new group, or a quick edit of one made here (the design canvas's board): its name by language, its kind (a group,
 * or an organization customers join by their address's domain; fixed once made), a description, an organization's
 * domains, and the directory it's in (groups are made in the internal one). Beside them, the group as it will be. An
 * edit links to the group's page for its members, and deletes it unless it's AbpGuard's own.
 */
export function GroupDialog({ editing, onClose, onSaved, onDeleted, routes = guardRoutes() }: GroupDialogProps) {
  const t = useGuardNs('groups');
  const td = useGuardNs('groupDetail');
  const tc = useGuardNs('common');
  const written = useWrittenName();
  const request = useAreaRequest('guard');
  const navigate = useNavigate();
  const deleteGroup = useDeleteGroup();
  const dialog = useApiAction();
  // What the dialog last showed: kept while it closes, so its words don't switch mid-animation.
  const [shown, setShown] = useState<GroupEditing>({ mode: 'create' });
  const [form, setForm] = useState<GroupForm>(formOf());
  // The name by language, as TranslatedInput edits it.
  const [names, setNames] = useState<Record<string, string>>({});
  // The fields hold the group's own values (at once for a new one or one the list gave; once it loads for one by id).
  const [ready, setReady] = useState(true);

  const byId = editing?.mode === 'edit' && !editing.group ? editing.id : null;
  const detail = useApiQuery<GroupDetailDto>('guard', byId ? `/groups/${byId}` : null);
  const dirs = useApiQuery<DirectoryDto[]>('guard', editing?.mode === 'create' ? '/directories' : null);
  const group = shown.mode === 'edit' ? (shown.group ?? (detail.data?.group.id === shown.id ? detail.data.group : undefined)) : undefined;

  // Each opening starts afresh, before it's drawn.
  useLayoutEffect(() => {
    if (!editing) return;
    setShown(editing);
    setForm(editing.mode === 'edit' && editing.group ? formOf(editing.group) : formOf());
    setNames(editing.mode === 'edit' && editing.group ? toNamesValue(editing.group.name, editing.group.names) : {});
    setReady(editing.mode === 'create' || !!editing.group);
    dialog.setError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editing]);

  useEffect(() => {
    if (!ready && group) {
      setForm(formOf(group));
      setNames(toNamesValue(group.name, group.names));
      setReady(true);
    }
  }, [ready, group]);

  const set = <K extends keyof GroupForm>(key: K, value: GroupForm[K]) => setForm((f) => ({ ...f, [key]: value }));

  async function save() {
    const saved =
      shown.mode === 'create'
        ? await dialog.run(() => request<GroupDto>('/groups', { method: 'POST', body: createBody(form, fromNamesValue(names)) }))
        : group &&
          (await dialog.run(() => request<GroupDto>(`/groups/${group.id}`, { method: 'PUT', body: updateBody(form, fromNamesValue(names), group) })));
    if (saved) onSaved(saved, shown.mode === 'create');
  }

  async function remove() {
    if (!group) return;
    if (await deleteGroup({ id: group.id, name: written(group.name, group.names) }, dialog)) onDeleted(group);
  }

  const kind = shown.mode === 'edit' && group ? group.kind : form.kind;
  // The preview shows the name as written, or, while only another language's is typed, that one.
  const typed = fromNamesValue(names);
  const name = typed.name || Object.values(typed.names)[0];
  const directory = group ? group.directoryName : dirs.data?.find((d) => d.type === 'internal')?.name;
  const domains = domainList(form.domains);
  const Icon = KIND_ICONS[kind] ?? Users;
  const kindItems = (['standard', 'organization'] as const).map((k) => ({
    value: k,
    label: t(`kinds.${k}`),
    // A group's kind is set when it's made.
    disabled: shown.mode === 'edit' && k !== kind,
    title: shown.mode === 'edit' && k !== kind ? t('kindFixed') : undefined,
  }));

  return (
    <FormDialog
      open={editing !== null}
      onOpenChange={(o) => {
        if (!o) onClose();
      }}
      title={shown.mode === 'edit' ? t('editTitle') : t('newTitle')}
      submitLabel={shown.mode === 'edit' ? t('save') : t('create')}
      onSubmit={save}
      busy={dialog.busy}
      submitDisabled={!ready || !name}
      error={dialog.error ?? detail.error}
      dangerAction={
        shown.mode === 'edit' && group && canDelete(group) ? { label: td('delete'), disabled: dialog.busy, onClick: () => void remove() } : undefined
      }
      preview={
        <PreviewCard
          media={
            <IconTile size="md">
              <Icon />
            </IconTile>
          }
          title={
            name || (
              <Text as="span" color="fg.muted">
                {t('namePreview')}
              </Text>
            )
          }
          subtitle={t(`kinds.${kind}`)}
          items={[
            { label: tc('description'), value: form.description.trim() || undefined, wrap: true },
            ...(kind === 'organization' ? [{ label: t('domains'), value: domains.length ? domains.join(', ') : undefined, wrap: true }] : []),
            { label: tc('directory'), value: directory ?? EMPTY_VALUE },
            // A new group's count isn't known until it's made: no row rather than a 0 that reads as a fact.
            ...(shown.mode === 'edit' ? [{ label: t('members'), value: group ? num(group.directMemberCount) : undefined }] : []),
          ]}
        />
      }
    >
      {/* A group opened by its id is there while it loads, its fields as their ghosts. */}
      <Loading when={!ready}>
        <Stack gap="field">
          <Field label={tc('name')} required>
            <TranslatedInput value={names} onChange={setNames} aria-label={tc('name')} placeholder={t('namePlaceholder')} />
          </Field>
          <Field label={t('kind')} required helperText={shown.mode === 'create' ? t('kindHint') : undefined}>
            <SegmentedControl<MadeKind>
              aria-label={t('kind')}
              items={kindItems}
              value={kind === 'organization' ? 'organization' : 'standard'}
              onValueChange={(v) => set('kind', v)}
            />
          </Field>
          <Field label={tc('description')}>
            <Input value={form.description} onChange={(e) => set('description', e.target.value)} placeholder={t('descriptionPlaceholder')} />
          </Field>
          {kind === 'organization' && (
            <Field label={t('domains')} helperText={t('domainsHint')}>
              <Input value={form.domains} onChange={(e) => set('domains', e.target.value)} dir="ltr" placeholder="acme.com" />
            </Field>
          )}
          {/* Fixed: groups are made in the internal directory. Disabled on the field, whose context the select follows. */}
          <Field label={tc('directory')} disabled helperText={shown.mode === 'create' ? t('directoryInternal') : undefined}>
            <SelectField value="" onChange={() => undefined} options={[{ value: '', label: directory ?? '' }]} />
          </Field>
          {shown.mode === 'edit' && (
            <HStack justify="space-between" gap="3" py="2">
              <Stack gap="0.5" minW="0">
                <Text textStyle="label">{t('members')}</Text>
                <Text textStyle="caption" color="fg.muted">
                  {t('directMemberCount', { count: num(group?.directMemberCount) })}
                </Text>
              </Stack>
              <Button
                size="sm"
                disabled={!group}
                onClick={() => {
                  if (!group) return;
                  onClose();
                  navigate(routes.group(group.id));
                }}
              >
                {t('manageMembers')}
              </Button>
            </HStack>
          )}
        </Stack>
      </Loading>
    </FormDialog>
  );
}
