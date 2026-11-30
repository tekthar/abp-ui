import { useCallback, useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { CloseButton, Dialog, HStack, Input, Portal, Stack, Text, Textarea, Wrap } from '@chakra-ui/react';
import {
  AbpApiError,
  AppLink,
  Button,
  Collapse,
  DataTable,
  errorText,
  Field,
  InlineAlert,
  notify,
  Panel,
  RecordKey,
  SearchPicker,
  SelectField,
  StatusPill,
  useAbpLabels,
  useApiAction,
  useAreaRequest,
  useConfirm,
  useFormatters,
  type DataTableColumn,
  type StatusTone,
} from '@abpjs/ui';
import { guardRoutes, type GuardRoutes } from './routes';
import { useGuardNs } from './texts';
import type { AccountDto, ErasureDto, ErasurePreviewDto, ErasureState, LegalHoldDto } from './types';

/*
 * Erasure: a person asks from their own page; a site admin erases an account, or someone known only by an address, or
 * declines a request with a reason; a legal hold stops any of them until it's released. Erasing, resuming and releasing
 * a hold ask for the password again (the host's step-up).
 */

/** A store's outcome when it's erased; anything else says why not. */
const DONE = 'done';

/** How an account reads once it's erased: "Former person {n}", inactive, with this reason (`statusReason`). */
export const ERASED_REASON = 'Erased';

const DAY: Intl.DateTimeFormatOptions = { dateStyle: 'medium' };

const STATE_TONES: Record<ErasureState, StatusTone> = { requested: 'info', withdrawn: 'neutral', declined: 'neutral', running: 'warning', done: 'success' };

/** The refusals said plainly above the server's own message. */
const REFUSALS = new Set(['legal_hold', 'directory_owned', 'not_a_person']);

interface Answer<T> {
  path: string;
  data: T | null | undefined;
  error: string | null;
  off: boolean;
}

/**
 * A GET of the Erasure feature. A site that turns it off has no such endpoint and answers 404: `off`, and the section
 * isn't shown. A person with no request gets no body: null. Loading until the path given has its answer.
 */
function useErasureApi<T>(path: string | null) {
  const request = useAreaRequest('guard');
  const [answer, setAnswer] = useState<Answer<T> | null>(null);

  useEffect(() => {
    if (path == null) return undefined;
    let current = true;
    request<T>(path).then(
      (data) => {
        if (current) setAnswer({ path, data: data ?? null, error: null, off: false });
      },
      (e: unknown) => {
        if (current) setAnswer({ path, data: undefined, error: errorText(e), off: e instanceof AbpApiError && e.status === 404 });
      },
    );
    return () => {
      current = false;
    };
  }, [request, path]);

  /** What the page changed itself (a request made, a row replaced), without asking again. */
  const setData = useCallback((update: (data: T | null | undefined) => T | null) => {
    setAnswer((a) => (a ? { ...a, data: update(a.data) } : a));
  }, []);

  const mine = answer?.path === path ? answer : null;
  return {
    data: mine?.data,
    setData,
    off: mine?.off ?? false,
    error: mine && !mine.off ? mine.error : null,
    loading: path != null && mine == null,
  };
}

interface Problem {
  title: string | null;
  message: string;
}

/** Like useApiAction, keeping what the server refused with: a plain title for its code, above its message. */
function useErasureAction() {
  const t = useGuardNs('erasure');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  const run = useCallback(
    async <R,>(fn: () => Promise<R>): Promise<R | undefined> => {
      setBusy(true);
      setProblem(null);
      try {
        return await fn();
      } catch (e) {
        const code = e instanceof AbpApiError ? e.code : null;
        setProblem({ title: code && REFUSALS.has(code) ? t(`refused.${code}`) : null, message: errorText(e) });
        return undefined;
      } finally {
        setBusy(false);
      }
    },
    [t],
  );
  return { busy, problem, run };
}

function ProblemAlert({ problem }: { problem: Problem | null }) {
  return (
    <InlineAlert tone="danger" title={problem?.title ?? undefined}>
      {problem?.message}
    </InlineAlert>
  );
}

function ErasureStatePill({ state }: { state: ErasureState }) {
  const t = useGuardNs('erasure');
  return <StatusPill tone={STATE_TONES[state] ?? 'neutral'}>{t(`states.${state}`)}</StatusPill>;
}

/** A line, and a list behind a toggle. */
function Expandable({ summary, defaultOpen = false, children }: { summary: ReactNode; defaultOpen?: boolean; children: ReactNode }) {
  const t = useGuardNs('erasure');
  const id = useId();
  const [open, setOpen] = useState(defaultOpen);
  return (
    <Stack gap="2">
      <HStack gap="2" wrap="wrap">
        <Text as="span">{summary}</Text>
        <Button size="xs" variant="ghost" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
          {open ? t('hide') : t('show')}
        </Button>
      </HStack>
      <Collapse open={open} id={id}>
        {children}
      </Collapse>
    </Stack>
  );
}

/** Store keys, each with what's said about it, and what may be done about it. */
function StoreList({ stores, action }: { stores: [string, string | null][]; action?: (store: string, why: string | null) => ReactNode }) {
  return (
    <Stack as="ul" gap="1" listStyleType="none" maxH="60" overflowY="auto">
      {stores.map(([store, why]) => (
        <HStack as="li" key={store} gap="2" align="baseline" wrap="wrap">
          <RecordKey value={store} size="xs" variant="muted" />
          {why && (
            <Text as="span" textStyle="caption" color="fg.muted">
              {why}
            </Text>
          )}
          {action?.(store, why)}
        </HStack>
      ))}
    </Stack>
  );
}

/** A store waiting for its plugin (off, uninstalled, or not running): the server's words for it all begin so. */
const waitsForPlugin = (why: string | null) => why?.startsWith('its plugin ') === true;

const notDone = (erasure: ErasureDto): [string, string][] => Object.entries(erasure.stores).filter(([, why]) => why !== DONE);

/** Runs again the stores an erasure hasn't finished: one failed, or its plugin was off. Asks for the password again. */
function ResumeButton({ erasure, size, onChange }: { erasure: ErasureDto; size?: 'sm' | 'md'; onChange: (erasure: ErasureDto) => void }) {
  const t = useGuardNs('erasure');
  const request = useAreaRequest('guard');
  const [busy, setBusy] = useState(false);

  async function resume() {
    setBusy(true);
    try {
      const resumed = await request<ErasureDto>(`/privacy/erasures/${encodeURIComponent(erasure.id)}/resume`, { method: 'POST' });
      onChange(resumed);
      if (resumed.state === 'done') notify.success(t('resumed', { number: resumed.number }));
      else notify.warning(t('stillRunning', { number: resumed.number }));
    } catch (e) {
      notify.error(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Button size={size} onClick={() => void resume()} loading={busy}>
      {t('resume')}
    </Button>
  );
}

/** What an erasure did: done, or not finished, with each store that isn't and why, and a way to run those again. */
function ErasureOutcome({ erasure, onChange }: { erasure: ErasureDto; onChange: (erasure: ErasureDto) => void }) {
  const t = useGuardNs('erasure');
  const left = notDone(erasure);
  return (
    <Stack gap="field">
      {erasure.state === 'done' ? (
        <InlineAlert tone="success">{t('doneHint', { pseudonym: erasure.pseudonym })}</InlineAlert>
      ) : (
        <InlineAlert tone="warning" title={t('runningTitle')}>
          {t('runningHint')}
        </InlineAlert>
      )}
      {left.length > 0 && (
        <Expandable summary={t('notDone', { count: left.length })} defaultOpen={erasure.state !== 'done'}>
          <StoreList
            stores={left}
            action={(store, why) => (erasure.state === 'running' && waitsForPlugin(why) ? <SkipStoreButton erasure={erasure} store={store} onChange={onChange} /> : null)}
          />
        </Expandable>
      )}
      {erasure.state === 'running' && (
        <HStack>
          <ResumeButton erasure={erasure} onChange={onChange} />
        </HStack>
      )}
    </Stack>
  );
}

interface ErasureDialogProps {
  preview: ErasurePreviewDto;
  /** Someone known only by an address, not an account. */
  outside?: boolean;
  /** Erases: the account, or the addresses previewed. */
  erase: () => Promise<ErasureDto>;
  /** Closed, with what it did (null when nothing was erased). */
  onClose: (erasure: ErasureDto | null) => void;
}

/**
 * Erasing someone, confirmed: who, the accounts merged into theirs that go too, the stores it goes through, and what
 * stops it (a legal hold; an outside directory that still has them, whose next sync would bring them back). Then what
 * it did: the pseudonym left, and any store not done, with why and a way to resume.
 */
function ErasureDialog({ preview, outside, erase, onClose }: ErasureDialogProps) {
  const t = useGuardNs('erasure');
  const labels = useAbpLabels();
  const fmt = useFormatters();
  const action = useErasureAction();
  const cancelRef = useRef<HTMLButtonElement>(null);
  const [result, setResult] = useState<ErasureDto | null>(null);
  const holds = preview.holds.filter((h) => h.active);
  const blocked = holds.length > 0 || preview.directory != null;

  async function confirm() {
    const erased = await action.run(erase);
    if (erased) setResult(erased);
  }

  return (
    <Dialog.Root
      role="alertdialog"
      open
      onOpenChange={(e) => !e.open && onClose(result)}
      initialFocusEl={() => cancelRef.current}
      size="md"
      placement="center"
      scrollBehavior="inside"
    >
      <Portal>
        <Dialog.Backdrop />
        <Dialog.Positioner>
          <Dialog.Content data-testid="erasure-dialog">
            <Dialog.Header>
              <Dialog.Title>{result ? t('erasedTitle', { pseudonym: result.pseudonym }) : t('eraseTitle', { about: preview.about })}</Dialog.Title>
            </Dialog.Header>
            <Dialog.Body>
              {result ? (
                <ErasureOutcome erasure={result} onChange={setResult} />
              ) : (
                <Stack gap="field">
                  <Text>{outside ? t('eraseOutsideHint') : t('eraseHint')}</Text>
                  {preview.merged.length > 0 && (
                    <Stack gap="1">
                      <Text textStyle="label">{t('mergedToo', { count: preview.merged.length })}</Text>
                      <Wrap gap="2">
                        {preview.merged.map((username) => (
                          <RecordKey key={username} value={username} size="xs" />
                        ))}
                      </Wrap>
                    </Stack>
                  )}
                  <Expandable summary={t('stores', { count: preview.stores.length })}>
                    <StoreList stores={preview.stores.map((s) => [s, null])} />
                  </Expandable>
                  {holds.length > 0 && (
                    <InlineAlert tone="warning" title={t('heldTitle')} data-testid="erasure-held">
                      <Stack gap="1">
                        {holds.map((h) => (
                          <Text key={h.id} dir="auto">
                            {h.until ? t('heldUntil', { reason: h.reason, until: fmt.dateTime(h.until, DAY) }) : h.reason}
                          </Text>
                        ))}
                        <Text>{t('heldHint')}</Text>
                      </Stack>
                    </InlineAlert>
                  )}
                  {preview.directory && (
                    <InlineAlert tone="warning" title={t('directoryTitle', { directory: preview.directory })} data-testid="erasure-directory">
                      {t('directoryHint', { directory: preview.directory })}
                    </InlineAlert>
                  )}
                  <ProblemAlert problem={action.problem} />
                </Stack>
              )}
            </Dialog.Body>
            <Dialog.Footer>
              {result ? (
                <Button variant="secondary" onClick={() => onClose(result)}>
                  {labels.close}
                </Button>
              ) : (
                <HStack>
                  <Button ref={cancelRef} variant="cancel" onClick={() => onClose(null)} disabled={action.busy}>
                    {labels.cancel}
                  </Button>
                  <Button variant="primary" danger disabled={blocked} loading={action.busy} onClick={() => void confirm()}>
                    {t('eraseConfirm')}
                  </Button>
                </HStack>
              )}
            </Dialog.Footer>
            <Dialog.CloseTrigger asChild>
              <CloseButton size="sm" aria-label={labels.close} />
            </Dialog.CloseTrigger>
          </Dialog.Content>
        </Dialog.Positioner>
      </Portal>
    </Dialog.Root>
  );
}

export interface EraseAccountButtonProps {
  accountId: string;
  size?: 'sm' | 'md';
  /** The button's words; "Erase this person" by default. */
  label?: ReactNode;
  /** The dialog closed after erasing: the host shows the account as erased. */
  onErased: (erasure: ErasureDto) => void;
}

/**
 * "Erase this person", for a site admin: on an account's page (the host's `guard.account.actions.end`), and on a request
 * in the admins' list. What it would do loads first, into the dialog that confirms it. The page hears of the erasure
 * once the dialog closes, so the dialog stays while the page shows the account as erased.
 */
export function EraseAccountButton({ accountId, size, label, onErased }: EraseAccountButtonProps) {
  const t = useGuardNs('erasure');
  const request = useAreaRequest('guard');
  const [preview, setPreview] = useState<ErasurePreviewDto | null>(null);
  const [busy, setBusy] = useState(false);
  const account = `/accounts/${encodeURIComponent(accountId)}`;

  // In a page's header or a table's row, where an alert has no room: what went wrong is a toast.
  async function open() {
    setBusy(true);
    try {
      setPreview(await request<ErasurePreviewDto>(`${account}/erasure/preview`));
    } catch (e) {
      notify.error(e instanceof AbpApiError && e.status === 404 ? t('off') : errorText(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Button size={size} danger onClick={() => void open()} loading={busy}>
        {label ?? t('erase')}
      </Button>
      {preview && (
        <ErasureDialog
          preview={preview}
          erase={() => request<ErasureDto>(`${account}/erasure`, { method: 'POST' })}
          onClose={(erasure) => {
            setPreview(null);
            if (erasure) onErased(erasure);
          }}
        />
      )}
    </>
  );
}

export interface MyErasurePanelProps {
  /** The person is a service account (an agent's), which has no data of its own: the panel draws nothing. */
  isService?: boolean;
}

/**
 * "Erase your data", for the person's own page: they ask, with a reason if they like, and an admin decides. Their latest
 * request shows: waiting (they may take it back), declined with the admin's reason (they may ask again), or running.
 * Folded while there's no request. Draws nothing on a site that turned Erasure off.
 */
export function MyErasurePanel({ isService = false }: MyErasurePanelProps) {
  const t = useGuardNs('erasure');
  const tc = useGuardNs('common');
  const fmt = useFormatters();
  const confirm = useConfirm();
  const request = useAreaRequest('guard');
  const latest = useErasureApi<ErasureDto>(isService ? null : '/me/erasure-request');
  const action = useErasureAction();
  const [reason, setReason] = useState('');
  // Folded while there's no request, open while one is waiting, declined or running; the person's own toggle wins.
  const [open, setOpen] = useState<boolean | null>(null);

  if (isService || latest.off) return null;
  const mine = latest.data ?? null;
  // One open request at a time; after a decline, or once they took it back, the person may ask again.
  const canAsk = mine == null || mine.state === 'declined' || mine.state === 'withdrawn';

  async function ask() {
    const sure = await confirm({ title: t('askTitle'), description: t('askHint'), confirmLabel: t('askConfirm'), danger: true });
    if (!sure) return;
    const made = await action.run(() => request<ErasureDto>('/me/erasure-request', { method: 'POST', body: { reason: reason.trim() || null } }));
    if (made) {
      latest.setData(() => made);
      setReason('');
      notify.success(t('asked'));
    }
  }

  // Taking back a waiting request keeps their data, so it asks for no password; one that started can't be (erasure_started).
  async function withdraw() {
    const sure = await confirm({ title: t('withdrawTitle'), description: t('withdrawHint'), confirmLabel: t('withdraw') });
    if (!sure) return;
    const done = await action.run(async () => {
      await request('/me/erasure-request', { method: 'DELETE' });
      return true;
    });
    if (done) {
      latest.setData((r) => (r ? { ...r, state: 'withdrawn' } : null));
      notify.success(t('withdrawn'));
    }
  }

  return (
    <Panel
      title={t('mine')}
      description={t('mineHint')}
      loading={latest.loading}
      data-testid="my-erasure"
      collapsible
      collapsed={open == null ? mine == null : !open}
      onCollapsedChange={(folded) => setOpen(!folded)}
      summary={mine == null ? t('noRequest') : undefined}
    >
      <Stack gap="field">
        <InlineAlert tone="danger">{latest.error}</InlineAlert>
        {mine?.state === 'requested' && (
          <>
            <InlineAlert tone="info" title={t('waiting', { at: fmt.dateTime(mine.createdAt) })}>
              {mine.reason && t('yourReason', { reason: mine.reason })}
            </InlineAlert>
            <HStack>
              <Button variant="secondary" onClick={() => void withdraw()} loading={action.busy}>
                {t('withdraw')}
              </Button>
            </HStack>
          </>
        )}
        {mine?.state === 'declined' && (
          <InlineAlert tone="warning" title={t('declined', { at: fmt.dateTime(mine.createdAt) })}>
            {mine.declinedReason}
          </InlineAlert>
        )}
        {mine?.state === 'running' && <InlineAlert tone="info">{t('running')}</InlineAlert>}
        {canAsk && (
          <>
            <Field label={t('reason')} optionalText={tc('optional')} helperText={t('reasonHint')} maxW="2xl">
              <Textarea dir="auto" rows={3} maxLength={2000} value={reason} onChange={(e) => setReason(e.target.value)} />
            </Field>
            <HStack>
              <Button danger onClick={() => void ask()} loading={action.busy}>
                {t('ask')}
              </Button>
            </HStack>
          </>
        )}
        <ProblemAlert problem={action.problem} />
      </Stack>
    </Panel>
  );
}

/**
 * Going on without a plugin's store the erasure waits for: when the plugin won't be back, an admin says why; it's kept
 * with the erasure and in the security log. Asks for the password again.
 */
function SkipStoreButton({ erasure, store, onChange }: { erasure: ErasureDto; store: string; onChange: (erasure: ErasureDto) => void }) {
  const t = useGuardNs('erasure');
  const labels = useAbpLabels();
  const formId = useId();
  const request = useAreaRequest('guard');
  const action = useApiAction();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');

  async function skip(e: FormEvent) {
    e.preventDefault();
    const skipped = await action.run(() =>
      request<ErasureDto>(`/privacy/erasures/${encodeURIComponent(erasure.id)}/stores/${encodeURIComponent(store)}/skip`, {
        method: 'POST',
        body: { reason: reason.trim() },
      }),
    );
    if (skipped) {
      setOpen(false);
      setReason('');
      onChange(skipped);
      notify.success(t('skippedToast', { number: skipped.number, store }));
    }
  }

  return (
    <>
      <Button size="xs" variant="ghost" onClick={() => setOpen(true)}>
        {t('skipStore')}
      </Button>
      {open && (
        <Dialog.Root open onOpenChange={(e) => !e.open && setOpen(false)} size="md" placement="center">
          <Portal>
            <Dialog.Backdrop />
            <Dialog.Positioner>
              <Dialog.Content data-testid="erasure-skip">
                <Dialog.Header>
                  <Dialog.Title>{t('skipTitle', { store })}</Dialog.Title>
                </Dialog.Header>
                <Dialog.Body>
                  <form id={formId} onSubmit={(e) => void skip(e)}>
                    <Stack gap="field">
                      <InlineAlert tone="warning">{t('skipHint')}</InlineAlert>
                      <Field label={t('skipReason')} helperText={t('skipReasonHint')} required>
                        <Textarea dir="auto" rows={3} maxLength={1000} value={reason} onChange={(e) => setReason(e.target.value)} autoFocus />
                      </Field>
                      <InlineAlert tone="danger">{action.error}</InlineAlert>
                    </Stack>
                  </form>
                </Dialog.Body>
                <Dialog.Footer>
                  <HStack>
                    <Button variant="cancel" onClick={() => setOpen(false)} disabled={action.busy}>
                      {labels.cancel}
                    </Button>
                    <Button type="submit" form={formId} variant="primary" danger loading={action.busy} disabled={!reason.trim()}>
                      {t('skipConfirm')}
                    </Button>
                  </HStack>
                </Dialog.Footer>
                <Dialog.CloseTrigger asChild>
                  <CloseButton size="sm" aria-label={labels.close} />
                </Dialog.CloseTrigger>
              </Dialog.Content>
            </Dialog.Positioner>
          </Portal>
        </Dialog.Root>
      )}
    </>
  );
}

/** Declining a request: a reason is required, and the person is told it. */
function DeclineButton({ erasure, onChange }: { erasure: ErasureDto; onChange: (erasure: ErasureDto) => void }) {
  const t = useGuardNs('erasure');
  const labels = useAbpLabels();
  const formId = useId();
  const request = useAreaRequest('guard');
  const action = useApiAction();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');

  async function decline(e: FormEvent) {
    e.preventDefault();
    const declined = await action.run(() =>
      request<ErasureDto>(`/privacy/erasures/${encodeURIComponent(erasure.id)}/decline`, { method: 'POST', body: { reason: reason.trim() } }),
    );
    if (declined) {
      setOpen(false);
      setReason('');
      onChange(declined);
      notify.success(t('declinedToast', { number: declined.number }));
    }
  }

  return (
    <>
      <Button size="sm" onClick={() => setOpen(true)}>
        {t('decline')}
      </Button>
      {open && (
        <Dialog.Root open onOpenChange={(e) => !e.open && setOpen(false)} size="md" placement="center">
          <Portal>
            <Dialog.Backdrop />
            <Dialog.Positioner>
              <Dialog.Content data-testid="erasure-decline">
                <Dialog.Header>
                  <Dialog.Title>{t('declineTitle', { about: erasure.about ?? erasure.pseudonym })}</Dialog.Title>
                </Dialog.Header>
                <Dialog.Body>
                  <form id={formId} onSubmit={(e) => void decline(e)}>
                    <Stack gap="field">
                      {erasure.reason && (
                        <Text textStyle="caption" color="fg.muted" dir="auto" whiteSpace="pre-wrap">
                          {t('theirReason', { reason: erasure.reason })}
                        </Text>
                      )}
                      <Field label={t('declineReason')} helperText={t('declineHint')} required>
                        <Textarea dir="auto" rows={4} maxLength={2000} value={reason} onChange={(e) => setReason(e.target.value)} autoFocus />
                      </Field>
                      <InlineAlert tone="danger">{action.error}</InlineAlert>
                    </Stack>
                  </form>
                </Dialog.Body>
                <Dialog.Footer>
                  <HStack>
                    <Button variant="cancel" onClick={() => setOpen(false)} disabled={action.busy}>
                      {labels.cancel}
                    </Button>
                    <Button type="submit" form={formId} variant="primary" loading={action.busy} disabled={!reason.trim()}>
                      {t('declineConfirm')}
                    </Button>
                  </HStack>
                </Dialog.Footer>
                <Dialog.CloseTrigger asChild>
                  <CloseButton size="sm" aria-label={labels.close} />
                </Dialog.CloseTrigger>
              </Dialog.Content>
            </Dialog.Positioner>
          </Portal>
        </Dialog.Root>
      )}
    </>
  );
}

/** Who an erasure is about: the person while it runs, their pseudonym once it's done. */
const whoOf = (e: ErasureDto) => (e.state === 'done' ? e.pseudonym : (e.about ?? e.pseudonym));

/**
 * The requests people made from their own page, and every erasure since, newest first. A waiting request is erased
 * (through the same preview as an account's page) or declined with a reason; an erasure not finished is resumed, its
 * stores not done listed under it with why.
 */
function ErasureRequestsPanel({ erasures, error, routes, onChange }: {
  erasures: ErasureDto[] | undefined;
  error: string | null;
  routes: GuardRoutes;
  onChange: (erasure: ErasureDto) => void;
}) {
  const t = useGuardNs('erasure');
  const fmt = useFormatters();

  const columns: DataTableColumn<ErasureDto>[] = [
    { id: 'number', header: t('number'), numeric: true, sortValue: (e) => Number(e.number), cell: (e) => `#${e.number}`, skeleton: 'number' },
    {
      id: 'who',
      header: t('who'),
      sortValue: whoOf,
      cell: (e) =>
        e.accountId ? (
          <AppLink href={routes.account(e.accountId)} fontWeight="medium">
            {whoOf(e)}
          </AppLink>
        ) : (
          <Text as="span" dir="auto" wordBreak="break-all">
            {whoOf(e)}
          </Text>
        ),
      skeleton: 'person',
    },
    { id: 'state', header: t('state'), sortValue: (e) => e.state, cell: (e) => <ErasureStatePill state={e.state} />, skeleton: 'pill' },
    {
      id: 'asked',
      header: t('askedAt'),
      nowrap: true,
      sortValue: (e) => new Date(e.createdAt),
      cell: (e) => fmt.dateTime(e.createdAt),
      skeleton: 'date',
    },
    {
      id: 'reason',
      header: t('reasonColumn'),
      cell: (e) => (
        <Stack gap="0.5" maxW="md">
          {e.reason && (
            <Text textStyle="caption" dir="auto" whiteSpace="pre-wrap">
              {e.reason}
            </Text>
          )}
          {e.declinedReason && (
            <Text textStyle="caption" color="fg.muted" dir="auto" whiteSpace="pre-wrap">
              {t('declinedBecause', { reason: e.declinedReason })}
            </Text>
          )}
        </Stack>
      ),
    },
    {
      id: 'actions',
      header: '',
      align: 'end',
      skeleton: 'none',
      cell: (e) =>
        e.state === 'requested' && e.accountId ? (
          <HStack gap="2" justify="flex-end">
            <EraseAccountButton accountId={e.accountId} size="sm" label={t('eraseShort')} onErased={onChange} />
            <DeclineButton erasure={e} onChange={onChange} />
          </HStack>
        ) : e.state === 'running' ? (
          <ResumeButton erasure={e} size="sm" onChange={onChange} />
        ) : null,
    },
  ];

  return (
    <Panel title={t('requests')} description={t('requestsHint')} flush data-testid="privacy-erasures">
      <DataTable
        aria-label={t('requests')}
        size="sm"
        columns={columns}
        rows={erasures}
        error={error ?? undefined}
        getRowId={(e) => e.id}
        defaultSort={{ columnId: 'asked', direction: 'desc' }}
        empty={t('none')}
        renderSubRow={(e) => (e.state === 'running' && notDone(e).length > 0 ? <StoreList stores={notDone(e)} /> : null)}
      />
    </Panel>
  );
}

/** Someone the site knows only by an address (a requester, a mail sender, a customer): erased by email or phone. */
function OutsideErasurePanel({ onErased }: { onErased: (erasure: ErasureDto) => void }) {
  const t = useGuardNs('erasure');
  const request = useAreaRequest('guard');
  const action = useErasureAction();
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  // What's previewed is what's erased, even if the fields change behind the dialog.
  const [checked, setChecked] = useState<{ preview: ErasurePreviewDto; body: { email: string | null; phone: string | null } } | null>(null);
  const given = email.trim() !== '' || phone.trim() !== '';

  async function check() {
    const body = { email: email.trim() || null, phone: phone.trim() || null };
    const preview = await action.run(() => request<ErasurePreviewDto>('/privacy/people/erasure/preview', { method: 'POST', body }));
    if (preview) setChecked({ preview, body });
  }

  return (
    <Panel title={t('outside')} description={t('outsideHint')} data-testid="privacy-outside-erasure">
      <Stack gap="field">
        <Wrap gap="4">
          <Field label={t('email')} minW="xs" flex="1">
            <Input type="email" dir="ltr" value={email} maxLength={320} onChange={(e) => setEmail(e.target.value)} />
          </Field>
          <Field label={t('phone')} minW="xs" flex="1">
            <Input type="tel" dir="ltr" value={phone} maxLength={40} onChange={(e) => setPhone(e.target.value)} />
          </Field>
        </Wrap>
        <HStack>
          <Button danger disabled={!given} loading={action.busy} onClick={() => void check()}>
            {t('outsideCheck')}
          </Button>
        </HStack>
        <ProblemAlert problem={action.problem} />
      </Stack>
      {checked && (
        <ErasureDialog
          preview={checked.preview}
          outside
          erase={() => request<ErasureDto>('/privacy/people/erasure', { method: 'POST', body: checked.body })}
          onClose={(erasure) => {
            setChecked(null);
            if (erasure) {
              setEmail('');
              setPhone('');
              onErased(erasure);
            }
          }}
        />
      )}
    </Panel>
  );
}

/** Who a hold is on: an account's username, or an address. */
const whoHeld = (h: LegalHoldDto) => h.username ?? h.address ?? h.accountId ?? '';

/** The end of the day picked, where the person is: a hold until a day lasts through it. */
const endOfDay = (day: string) => new Date(`${day}T23:59:59.999`).toISOString();

/** A new hold: on an account, picked by search, or on an email address or phone number; a reason; until a day, or released. */
function HoldForm({ onAdded, onCancel }: { onAdded: (hold: LegalHoldDto) => void; onCancel: () => void }) {
  const t = useGuardNs('erasure');
  const tc = useGuardNs('common');
  const request = useAreaRequest('guard');
  const action = useApiAction();
  const [kind, setKind] = useState<'account' | 'address'>('account');
  const [account, setAccount] = useState<AccountDto | null>(null);
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [reason, setReason] = useState('');
  const [until, setUntil] = useState('');
  const who = kind === 'account' ? account != null : email.trim() !== '' || phone.trim() !== '';

  async function add(e: FormEvent) {
    e.preventDefault();
    const hold = await action.run(() =>
      request<LegalHoldDto>('/privacy/holds', {
        method: 'POST',
        body: {
          accountId: kind === 'account' ? (account?.id ?? null) : null,
          email: kind === 'address' ? email.trim() || null : null,
          phone: kind === 'address' ? phone.trim() || null : null,
          reason: reason.trim(),
          until: until ? endOfDay(until) : null,
        },
      }),
    );
    if (hold) {
      onAdded(hold);
      notify.success(t('holdSaved'));
    }
  }

  const search = async (text: string) =>
    (await request<AccountDto[]>(`/accounts?${new URLSearchParams({ search: text })}`)).filter((a) => !a.mergedIntoId && !a.isService);

  return (
    <form onSubmit={(e) => void add(e)} data-testid="legal-hold-form">
      <Stack gap="field" maxW="2xl">
        <Field label={t('holdKind')}>
          <SelectField
            value={kind}
            onChange={(e) => setKind(e.target.value as 'account' | 'address')}
            options={[
              { value: 'account', label: t('holdKinds.account') },
              { value: 'address', label: t('holdKinds.address') },
            ]}
          />
        </Field>
        {kind === 'account' ? (
          <Field label={t('holdAccount')} required>
            <SearchPicker<AccountDto>
              aria-label={t('holdAccount')}
              value={account}
              onChange={setAccount}
              search={search}
              known={[]}
              getId={(a) => a.id}
              label={(a) => `${a.displayName} (@${a.username})`}
              renderOption={(a) => (
                <>
                  <Text as="span" textStyle="body.sm" fontWeight="medium">
                    {a.displayName}
                  </Text>{' '}
                  <Text as="span" textStyle="caption" color="fg.muted" dir="ltr">
                    @{a.username} · {a.directoryName}
                  </Text>
                </>
              )}
              messages={{ placeholder: t('searchAccount'), searching: t('searching'), noMatches: t('noMatches'), noKnown: t('noMatches') }}
            />
          </Field>
        ) : (
          <Wrap gap="4">
            <Field label={t('email')} minW="xs" flex="1">
              <Input type="email" dir="ltr" value={email} maxLength={320} onChange={(e) => setEmail(e.target.value)} />
            </Field>
            <Field label={t('phone')} minW="xs" flex="1">
              <Input type="tel" dir="ltr" value={phone} maxLength={40} onChange={(e) => setPhone(e.target.value)} />
            </Field>
          </Wrap>
        )}
        <Field label={t('holdReason')} helperText={t('holdReasonHint')} required>
          <Textarea dir="auto" rows={3} maxLength={1000} value={reason} onChange={(e) => setReason(e.target.value)} />
        </Field>
        <Field label={t('holdUntil')} optionalText={tc('optional')} helperText={t('holdUntilHint')} width="auto">
          <Input type="date" width="auto" value={until} onChange={(e) => setUntil(e.target.value)} />
        </Field>
        <InlineAlert tone="danger">{action.error}</InlineAlert>
        <HStack>
          <Button type="submit" variant="primary" loading={action.busy} disabled={!who || !reason.trim()}>
            {t('saveHold')}
          </Button>
          <Button variant="cancel" onClick={onCancel} disabled={action.busy}>
            {t('cancel')}
          </Button>
        </HStack>
      </Stack>
    </form>
  );
}

/**
 * Legal holds: the law or a case needs a person's data kept, so no one can erase them while one is on. Each is on an
 * account or an address, says why, and lasts until its day or until it's released; releasing asks for the password
 * again, since it lets the person be erased.
 */
function LegalHoldsPanel({ holds, error, routes, onChange }: {
  holds: LegalHoldDto[] | undefined;
  error: string | null;
  routes: GuardRoutes;
  onChange: (update: (holds: LegalHoldDto[]) => LegalHoldDto[]) => void;
}) {
  const t = useGuardNs('erasure');
  const fmt = useFormatters();
  const confirm = useConfirm();
  const request = useAreaRequest('guard');
  const action = useApiAction();
  const [adding, setAdding] = useState(false);

  async function release(hold: LegalHoldDto) {
    const sure = await confirm({ title: t('releaseTitle', { who: whoHeld(hold) }), description: t('releaseHint'), confirmLabel: t('release') });
    if (!sure) return;
    const released = await action.run(() => request<LegalHoldDto>(`/privacy/holds/${encodeURIComponent(hold.id)}/release`, { method: 'POST' }));
    if (released) {
      // The answer doesn't name the account again: the row keeps the name it had.
      onChange((rows) => rows.map((h) => (h.id === released.id ? { ...released, username: released.username ?? h.username } : h)));
      notify.success(t('releasedToast'));
    }
  }

  const columns: DataTableColumn<LegalHoldDto>[] = [
    {
      id: 'who',
      header: t('holdWho'),
      sortValue: whoHeld,
      cell: (h) =>
        h.accountId ? (
          <AppLink href={routes.account(h.accountId)} fontWeight="medium">
            {h.username ?? h.accountId}
          </AppLink>
        ) : (
          <Text as="span" dir="ltr" wordBreak="break-all">
            {h.address}
          </Text>
        ),
      skeleton: 'person',
    },
    {
      id: 'reason',
      header: t('holdReason'),
      cell: (h) => (
        <Text textStyle="caption" dir="auto" whiteSpace="pre-wrap" maxW="md">
          {h.reason}
        </Text>
      ),
    },
    {
      id: 'until',
      header: t('holdUntil'),
      nowrap: true,
      sortValue: (h) => (h.until ? new Date(h.until) : null),
      cell: (h) => (h.until ? fmt.dateTime(h.until, DAY) : t('untilReleased')),
      skeleton: 'date',
    },
    { id: 'added', header: t('holdAdded'), nowrap: true, sortValue: (h) => new Date(h.createdAt), cell: (h) => fmt.dateTime(h.createdAt), skeleton: 'date' },
    {
      id: 'state',
      header: t('state'),
      sortValue: (h) => (h.active ? 0 : 1),
      skeleton: 'pill',
      cell: (h) =>
        h.active ? (
          <StatusPill tone="warning">{t('holdActive')}</StatusPill>
        ) : h.releasedAt ? (
          <Stack gap="0.5" align="flex-start">
            <StatusPill tone="neutral">{t('holdReleased')}</StatusPill>
            <Text textStyle="caption" color="fg.muted">
              {fmt.dateTime(h.releasedAt)}
            </Text>
          </Stack>
        ) : (
          <StatusPill tone="neutral">{t('holdEnded')}</StatusPill>
        ),
    },
    {
      id: 'actions',
      header: '',
      align: 'end',
      skeleton: 'none',
      cell: (h) =>
        h.active ? (
          <Button size="sm" onClick={() => void release(h)} disabled={action.busy} aria-label={t('releaseLabel', { who: whoHeld(h) })}>
            {t('release')}
          </Button>
        ) : null,
    },
  ];

  return (
    <Panel
      title={t('holds')}
      description={t('holdsHint')}
      data-testid="privacy-holds"
      actions={
        adding ? undefined : (
          <Button size="sm" onClick={() => setAdding(true)}>
            {t('addHold')}
          </Button>
        )
      }
    >
      <Stack gap="field">
        <InlineAlert tone="danger">{action.error}</InlineAlert>
        {adding && (
          <HoldForm
            onAdded={(hold) => {
              onChange((rows) => [hold, ...rows]);
              setAdding(false);
            }}
            onCancel={() => setAdding(false)}
          />
        )}
        <DataTable
          aria-label={t('holds')}
          size="sm"
          columns={columns}
          rows={holds}
          error={error ?? undefined}
          getRowId={(h) => h.id}
          defaultSort={{ columnId: 'added', direction: 'desc' }}
          empty={t('noHolds')}
        />
      </Stack>
    </Panel>
  );
}

export interface ErasureAdminPanelsProps {
  /** Where an account's page opens, for the requests' and holds' links; `guardRoutes()` by default. */
  routes?: GuardRoutes;
}

/**
 * The erasure sections of the host's privacy page, for site admins: erasing someone without an account (beside their
 * export, `OutsideDataExportPanel`), the requests and erasures, and legal holds. A site that turned Erasure off has none
 * of them.
 */
export function ErasureAdminPanels({ routes = guardRoutes() }: ErasureAdminPanelsProps) {
  const erasures = useErasureApi<ErasureDto[]>('/privacy/erasures');
  const holds = useErasureApi<LegalHoldDto[]>('/privacy/holds');
  if (erasures.off || holds.off) return null;

  // An erasure replaces its row (a request becomes its erasure), or comes first.
  const put = (erasure: ErasureDto) =>
    erasures.setData((rows) => (rows?.some((r) => r.id === erasure.id) ? rows.map((r) => (r.id === erasure.id ? erasure : r)) : [erasure, ...(rows ?? [])]));

  return (
    <>
      <OutsideErasurePanel onErased={put} />
      <ErasureRequestsPanel erasures={erasures.data ?? undefined} error={erasures.error} routes={routes} onChange={put} />
      <LegalHoldsPanel holds={holds.data ?? undefined} error={holds.error} routes={routes} onChange={(update) => holds.setData((rows) => update(rows ?? []))} />
    </>
  );
}
