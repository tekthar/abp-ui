import { useEffect, useState, type FormEvent } from 'react';
import { Box, CloseButton, Dialog, HStack, Input, Portal, Stack, Text } from '@chakra-ui/react';
import {
  AppLink,
  Button,
  CheckboxField,
  DataTable,
  errorText,
  Field,
  InlineAlert,
  notify,
  Panel,
  SegmentedControl,
  SelectField,
  StatusPill,
  useAbpLabels,
  useApiAction,
  useApiQuery,
  useAreaRequest,
  useConfirm,
  useFormatters,
} from '@abpjs/ui';
import { useGuardNs } from './texts';
import type { NewPersonalTokenDto, PersonalTokenDto, TokenLimitsDto } from './types';

/** A place of the host's a token may be limited to (a project): its id, and how the person knows it. */
export interface TokenProjectOption {
  id: string;
  label: string;
}

/** A tool of the host's a token may be limited to, by name; a read-only token is offered only those that read. */
export interface TokenToolOption {
  name: string;
  title: string;
  readOnly: boolean;
}

/** What the host knows that AbpGuard doesn't: its places and its tools, offered when a token is made. */
export interface TokenChoices {
  /** The places a token may be limited to; without it, a token is for everywhere the person may go. */
  projects?: () => Promise<TokenProjectOption[]>;
  /** The tools a token may be limited to (the ones switched on); without it, a token may use every tool. */
  tools?: () => Promise<TokenToolOption[]>;
}

export interface TokenTableProps {
  rows: PersonalTokenDto[] | undefined;
  loading?: boolean;
  /** Show whose each token is (the site's list). */
  showAccount?: boolean;
  /** Where revoking goes, by token, as a path of AbpGuard.HttpApi: the person's own, or an admin's. */
  revokePath: (token: PersonalTokenDto) => string;
  onRevoked: () => void;
  /** Where regenerating goes, by token (AbpGuard 0.10.0): only the person's own tokens are; none for the site's list. */
  regeneratePath?: (token: PersonalTokenDto) => string;
}

/** Tokens, newest first: name and prefix, what it may do, where, until when, and when it was last used. Live ones can be revoked. */
export function TokenTable({ rows, loading, showAccount, revokePath, onRevoked, regeneratePath }: TokenTableProps) {
  const t = useGuardNs('tokens');
  const fmt = useFormatters();
  const confirm = useConfirm();
  const request = useAreaRequest('guard');
  const [made, setMade] = useState<NewPersonalTokenDto | null>(null);
  const [regenerating, setRegenerating] = useState<string | null>(null);

  // A new secret with the same name, access, places and tools, for as long as the old one lived; the old one stops at once.
  async function regenerate(token: PersonalTokenDto) {
    if (!regeneratePath) return;
    if (!(await confirm({ title: t('regenerateTitle', { name: token.name }), description: t('regenerateHint'), confirmLabel: t('regenerate'), danger: true }))) return;
    setRegenerating(token.id);
    try {
      setMade(await request<NewPersonalTokenDto>(regeneratePath(token), { method: 'POST', body: {} }));
      onRevoked();
    } catch (e) {
      notify.error(errorText(e));
    } finally {
      setRegenerating(null);
    }
  }

  async function revoke(token: PersonalTokenDto) {
    if (!(await confirm({ title: t('revokeTitle', { name: token.name }), description: t('revokeHint'), confirmLabel: t('revoke'), danger: true }))) return;
    try {
      await request(revokePath(token), { method: 'DELETE' });
      notify.success(t('revoked'));
      onRevoked();
    } catch (e) {
      notify.error(errorText(e));
    }
  }

  return (
    <>
      <DataTable
        aria-label={t('title')}
        rows={rows}
        loading={loading}
        getRowId={(x) => x.id}
        empty={t('empty')}
        columns={[
          ...(showAccount ? [{ id: 'account', header: t('account'), cell: (x: PersonalTokenDto) => x.username }] : []),
          {
            id: 'name',
            header: t('name'),
            cell: (x) => (
              <Stack gap="0.5">
                <Text fontWeight="medium">{x.name}</Text>
                <Text textStyle="caption" color="fg.muted" fontFamily="mono" dir="ltr" textAlign="start">
                  {x.prefix}…
                </Text>
              </Stack>
            ),
          },
          {
            id: 'access',
            header: t('access'),
            cell: (x) => <StatusPill tone={x.access === 'write' ? 'warning' : 'info'}>{t(`accessLabels.${x.access}`)}</StatusPill>,
          },
          {
            id: 'projects',
            header: t('projects'),
            cell: (x) =>
              x.projects?.length ? (
                <Text>
                  {x.projects.map((p, i) => (
                    <span key={p.id}>
                      {i > 0 && ', '}
                      {p.href ? <AppLink href={p.href}>{p.label}</AppLink> : p.label}
                    </span>
                  ))}
                </Text>
              ) : (
                <Text color="fg.muted">{t('allProjects')}</Text>
              ),
          },
          {
            id: 'tools',
            header: t('tools'),
            cell: (x) =>
              x.tools?.length ? (
                <Text fontFamily="mono" textStyle="sm" dir="ltr" textAlign="start">
                  {x.tools.join(', ')}
                </Text>
              ) : (
                <Text color="fg.muted">{t('allTools')}</Text>
              ),
          },
          { id: 'expires', header: t('expires'), nowrap: true, cell: (x) => fmt.dateTime(x.expiresAt) },
          {
            id: 'used',
            header: t('lastUsed'),
            nowrap: true,
            cell: (x) => (x.lastUsedAt ? fmt.dateTime(x.lastUsedAt) : <Text color="fg.muted">{t('never')}</Text>),
          },
          {
            id: 'state',
            header: '',
            cell: (x) =>
              x.active ? (
                <HStack gap="2" justify="end">
                  {regeneratePath && (
                    <Button size="sm" variant="secondary" loading={regenerating === x.id} onClick={() => void regenerate(x)}>
                      {t('regenerate')}
                    </Button>
                  )}
                  <Button size="sm" variant="secondary" onClick={() => void revoke(x)}>
                    {t('revoke')}
                  </Button>
                </HStack>
              ) : (
                <StatusPill tone="neutral">{x.revokedAt ? t('revokedLabel') : t('expired')}</StatusPill>
              ),
          },
        ]}
      />
      {made && <TokenSecretDialog made={made} onClose={() => setMade(null)} />}
    </>
  );
}

/** A token's secret, shown once, with a way to copy it. */
function TokenSecret({ made, onDone }: { made: NewPersonalTokenDto; onDone: () => void }) {
  const t = useGuardNs('tokens');

  async function copy() {
    try {
      await navigator.clipboard.writeText(made.secret);
      notify.success(t('copied'));
    } catch {
      notify.error(t('copyFailed'));
    }
  }

  return (
    <Stack gap="field">
      <InlineAlert tone="warning">{t('shownOnce')}</InlineAlert>
      <Box as="code" data-testid="token-secret" dir="ltr" textAlign="start" fontFamily="mono" fontSize="sm" bg="bg.muted" p="3" rounded="l2" wordBreak="break-all">
        {made.secret}
      </Box>
      <HStack>
        <Button variant="primary" onClick={() => void copy()}>
          {t('copy')}
        </Button>
        <Button variant="secondary" onClick={onDone}>
          {t('done')}
        </Button>
      </HStack>
    </Stack>
  );
}

/** The new secret of a regenerated token. */
function TokenSecretDialog({ made, onClose }: { made: NewPersonalTokenDto; onClose: () => void }) {
  const t = useGuardNs('tokens');
  const labels = useAbpLabels();
  return (
    <Dialog.Root open onOpenChange={(e) => !e.open && onClose()} size="lg" placement="center">
      <Portal>
        <Dialog.Backdrop />
        <Dialog.Positioner>
          <Dialog.Content data-testid="regenerated-token">
            <Dialog.Header>
              <Dialog.Title>{t('madeTitle', { name: made.token.name })}</Dialog.Title>
            </Dialog.Header>
            <Dialog.Body>
              <TokenSecret made={made} onDone={onClose} />
            </Dialog.Body>
            <Dialog.CloseTrigger asChild>
              <CloseButton size="sm" aria-label={labels.close} />
            </Dialog.CloseTrigger>
          </Dialog.Content>
        </Dialog.Positioner>
      </Portal>
    </Dialog.Root>
  );
}

export interface NewTokenDialogProps extends TokenChoices {
  /** Where the token is made, as a path of AbpGuard.HttpApi: the person's own (`/me/tokens`), or a service account's. */
  path: string;
  onClose: () => void;
  onCreated: () => void;
}

/** How long a new token lives, as offered first; any other number of days under "Other". */
const LIFETIMES = [30, 90, 365];

/** The host's list, loaded once the dialog opens; none when the host gives no loader. */
function useChoices<T>(load: (() => Promise<T[]>) | undefined): T[] | null {
  const [items, setItems] = useState<T[] | null>(null);
  useEffect(() => {
    if (!load) return;
    let live = true;
    load().then(
      (found) => live && setItems(found),
      () => live && setItems([]),
    );
    return () => {
      live = false;
    };
    // Once: a host's loader written inline is new each draw.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return load ? items : null;
}

/**
 * Makes a token: a name, read or read and write, everywhere or some of the host's places, the tools it may use (none
 * for all; only tools that read for a read-only token), and how long it lives (30, 90 or 365 days, or another number),
 * within the site's limit. Its secret is shown once, here; making one asks for the password again.
 */
export function NewTokenDialog({ path, onClose, onCreated, projects: loadProjects, tools: loadTools }: NewTokenDialogProps) {
  const t = useGuardNs('tokens');
  const labels = useAbpLabels();
  const request = useAreaRequest('guard');
  const limits = useApiQuery<TokenLimitsDto>('guard', '/me/tokens/limits');
  const projects = useChoices(loadProjects);
  const tools = useChoices(loadTools);
  const action = useApiAction();
  const [name, setName] = useState('');
  const [access, setAccess] = useState('read');
  const [days, setDays] = useState('30');
  const [lifetime, setLifetime] = useState('30');
  const [some, setSome] = useState(false);
  const [chosen, setChosen] = useState<string[]>([]);
  const [chosenTools, setChosenTools] = useState<string[]>([]);
  // A read-only token can only use tools that read: the others aren't offered, and leave the choice when it's narrowed.
  const offered = (tools ?? []).filter((x) => access === 'write' || x.readOnly);
  const toolsChosen = chosenTools.filter((x) => offered.some((o) => o.name === x));
  const [made, setMade] = useState<NewPersonalTokenDto | null>(null);
  const maxDays = Number(limits.data?.maxDays ?? 90);
  const lifetimes = LIFETIMES.filter((d) => d <= maxDays);
  const lifeDays = lifetime === 'other' ? days : lifetime;

  async function create(e: FormEvent) {
    e.preventDefault();
    const result = await action.run(() =>
      request<NewPersonalTokenDto>(path, {
        method: 'POST',
        body: { name: name.trim(), access, projectIds: some && chosen.length ? chosen : null, tools: toolsChosen.length ? toolsChosen : null, days: Number(lifeDays) },
      }),
    );
    if (result) {
      setMade(result);
      onCreated();
    }
  }

  return (
    <Dialog.Root open onOpenChange={(e) => !e.open && onClose()} size="lg" placement="center" scrollBehavior="inside">
      <Portal>
        <Dialog.Backdrop />
        <Dialog.Positioner>
          <Dialog.Content data-testid="new-token">
            <Dialog.Header>
              <Dialog.Title>{made ? t('madeTitle', { name: made.token.name }) : t('newTitle')}</Dialog.Title>
            </Dialog.Header>
            <Dialog.Body>
              {made ? (
                <TokenSecret made={made} onDone={onClose} />
              ) : (
                <form id="new-token-form" onSubmit={(e) => void create(e)}>
                  <Stack gap="field">
                    <Field label={t('name')} helperText={t('nameHint')}>
                      <Input value={name} maxLength={100} onChange={(e) => setName(e.target.value)} autoFocus />
                    </Field>
                    <Stack gap="1.5">
                      <Text textStyle="sm" fontWeight="medium">
                        {t('access')}
                      </Text>
                      <SegmentedControl
                        aria-label={t('access')}
                        fitted
                        value={access}
                        onValueChange={setAccess}
                        items={[
                          { value: 'read', label: t('accessLabels.read') },
                          { value: 'write', label: t('accessLabels.write') },
                        ]}
                      />
                    </Stack>
                    {projects && (
                      <Stack gap="1.5">
                        <Text textStyle="sm" fontWeight="medium">
                          {t('projects')}
                        </Text>
                        <SegmentedControl
                          aria-label={t('projects')}
                          fitted
                          value={some ? 'some' : 'all'}
                          onValueChange={(v) => setSome(v === 'some')}
                          items={[
                            { value: 'all', label: t('projectsAll') },
                            { value: 'some', label: t('projectsSome') },
                          ]}
                        />
                      </Stack>
                    )}
                    {/* A group, not one Field: inside a Field every checkbox would take the field's id, and each label would tick the first. */}
                    {projects && some && (
                      <Stack gap="1.5" role="group" aria-labelledby="new-token-projects">
                        <Text id="new-token-projects" textStyle="sm" fontWeight="medium">
                          {t('whichProjects')}
                        </Text>
                        <Stack gap="1" maxH="48" overflowY="auto">
                          {projects.map((p) => (
                            <CheckboxField
                              key={p.id}
                              label={p.label}
                              checked={chosen.includes(p.id)}
                              onCheckedChange={(c) => setChosen(c ? [...chosen, p.id] : chosen.filter((x) => x !== p.id))}
                            />
                          ))}
                        </Stack>
                      </Stack>
                    )}
                    {tools && (
                      <Stack gap="1.5" role="group" aria-labelledby="new-token-tools">
                        <Text id="new-token-tools" textStyle="sm" fontWeight="medium">
                          {t('tools')}
                        </Text>
                        <Stack gap="1" maxH="48" overflowY="auto">
                          {offered.map((x) => (
                            <CheckboxField
                              key={x.name}
                              label={`${x.title} · ${x.name}`}
                              checked={toolsChosen.includes(x.name)}
                              onCheckedChange={(c) => setChosenTools((prev) => (c ? [...prev, x.name] : prev.filter((n) => n !== x.name)))}
                            />
                          ))}
                        </Stack>
                        <Text textStyle="caption" color="fg.muted">
                          {t('toolsHint')}
                        </Text>
                      </Stack>
                    )}
                    <HStack gap="3" align="start">
                      <Field label={t('expiresAfter')} helperText={t('daysHint', { max: maxDays })}>
                        <SelectField
                          value={lifetimes.includes(Number(lifetime)) ? lifetime : 'other'}
                          onChange={(e) => setLifetime(e.target.value)}
                          options={[
                            ...lifetimes.map((d) => ({ value: String(d), label: d === 365 ? t('oneYear') : t('lifetimeDays', { count: d }) })),
                            { value: 'other', label: t('otherDays') },
                          ]}
                        />
                      </Field>
                      {(lifetime === 'other' || !lifetimes.includes(Number(lifetime))) && (
                        <Field label={t('days')} width="auto" flex="none">
                          <Input type="number" width="28" min={1} max={maxDays} value={days} onChange={(e) => setDays(e.target.value)} />
                        </Field>
                      )}
                    </HStack>
                    <InlineAlert tone="danger">{action.error}</InlineAlert>
                  </Stack>
                </form>
              )}
            </Dialog.Body>
            {!made && (
              <Dialog.Footer>
                <HStack>
                  <Button variant="cancel" onClick={onClose} disabled={action.busy}>
                    {labels.cancel}
                  </Button>
                  <Button type="submit" variant="primary" form="new-token-form" loading={action.busy} disabled={!name.trim() || (some && chosen.length === 0)}>
                    {t('create')}
                  </Button>
                </HStack>
              </Dialog.Footer>
            )}
            <Dialog.CloseTrigger asChild>
              <CloseButton size="sm" aria-label={labels.close} />
            </Dialog.CloseTrigger>
          </Dialog.Content>
        </Dialog.Positioner>
      </Portal>
    </Dialog.Root>
  );
}

export type MyTokensPanelProps = TokenChoices;

/** The person's own tokens, for scripts and agents that act as them: made, regenerated and revoked here. */
export function MyTokensPanel({ projects, tools }: MyTokensPanelProps) {
  const t = useGuardNs('tokens');
  const list = useApiQuery<PersonalTokenDto[]>('guard', '/me/tokens');
  const [creating, setCreating] = useState(false);
  return (
    <Panel
      title={t('title')}
      description={t('subtitle')}
      actions={
        <Button size="sm" variant="primary" onClick={() => setCreating(true)} data-testid="token-new">
          {t('new')}
        </Button>
      }
      flush
      data-testid="my-tokens"
    >
      <InlineAlert tone="danger">{list.error}</InlineAlert>
      <TokenTable
        rows={list.data}
        loading={list.loading}
        revokePath={(x) => `/me/tokens/${x.id}`}
        onRevoked={() => void list.reload()}
        regeneratePath={(x) => `/me/tokens/${x.id}/regenerate`}
      />
      {creating && (
        <NewTokenDialog path="/me/tokens" projects={projects} tools={tools} onClose={() => setCreating(false)} onCreated={() => void list.reload()} />
      )}
    </Panel>
  );
}
