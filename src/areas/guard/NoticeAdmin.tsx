import { useCallback, useEffect, useId, useState, type FormEvent } from 'react';
import { CloseButton, Dialog, HStack, Input, Link, Portal, Stack, Tabs, Text, Textarea } from '@chakra-ui/react';
import { ExternalLink } from 'lucide-react';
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
  StatusPill,
  TextSlot,
  useAbpLabels,
  useApiAction,
  useAreaRequest,
  useConfirm,
  useFormatters,
  useHostLanguages,
  type DataTableColumn,
} from '@abpjs/ui';
import { NoticeMarkdown } from './Notice';
import { usePrivacyLabels } from './privacyLabels';
import { guardRoutes, type GuardRoutes } from './routes';
import { useGuardNs } from './texts';
import type { ConsentWithdrawalDto, LocalizedText, PrivacyNoticeVersionDto } from './types';

/*
 * The notice and consent, for site admins: the notice in each of the site's languages, published as a new version that
 * everyone signed in is then asked to accept; and the consent people withdrew, for an admin to act on and mark handled.
 * Publishing asks for the password again (the host's step-up).
 */

/** The notice's longest text in one language, as the server allows. */
const MARKDOWN_LENGTH = 50_000;

/** A web address, as the server checks a notice's link. */
const WEB_ADDRESS = /^https?:\/\/\S+$/i;

const DAY: Intl.DateTimeFormatOptions = { dateStyle: 'medium' };

/** A store as the withdrawals name it: its key, and its name in English and Arabic (the data map's stores have both). */
export interface PrivacyStoreName {
  key: string;
  name: LocalizedText;
}

/** A language's text as it's typed. */
interface Draft {
  markdown: string;
  link: string;
}

interface Answer<T> {
  data: T | undefined;
  error: string | null;
  off: boolean;
}

/** A GET of the notice's feature. A site that turned it off answers 404: `off`, and the section isn't shown. */
function useNoticeApi<T>(path: string) {
  const request = useAreaRequest('guard');
  const [answer, setAnswer] = useState<Answer<T>>({ data: undefined, error: null, off: false });

  useEffect(() => {
    let current = true;
    request<T>(path).then(
      (data) => {
        if (current) setAnswer({ data, error: null, off: false });
      },
      (e: unknown) => {
        if (current) setAnswer({ data: undefined, error: errorText(e), off: e instanceof AbpApiError && e.status === 404 });
      },
    );
    return () => {
      current = false;
    };
  }, [request, path]);

  /** What the page changed itself (a version published, a row handled), without asking again. */
  const setData = useCallback((update: (data: T | undefined) => T) => setAnswer((a) => ({ ...a, data: update(a.data) })), []);
  return { ...answer, setData };
}

/** A language's name as the host lists it, else its code. */
function useLanguageName() {
  const languages = useHostLanguages();
  return (code: string) => languages.find((l) => l.code.toLowerCase() === code)?.name ?? code;
}

/** One version's texts, language by language: the Markdown as people read it, and the link. */
function VersionTexts({ version }: { version: PrivacyNoticeVersionDto }) {
  const languageName = useLanguageName();
  return (
    <Stack gap="field" maxW="3xl">
      {Object.entries(version.texts).map(([code, text]) => (
        <Stack key={code} gap="2">
          <Text textStyle="label">{languageName(code)}</Text>
          {text.markdown && (
            <Stack lang={code} borderInlineStartWidth="3px" borderColor="border" ps="3">
              <NoticeMarkdown source={text.markdown} />
            </Stack>
          )}
          {text.link && (
            <Link href={text.link} target="_blank" rel="noopener noreferrer nofollow" color="fg.accent" dir="ltr" wordBreak="break-all" textStyle="body.sm">
              {text.link} <ExternalLink size={12} aria-hidden />
            </Link>
          )}
        </Stack>
      ))}
    </Stack>
  );
}

/** A language's text and link, with a preview drawn as people will read it. */
function LanguageEditor({ code, text, onChange }: { code: string; text: Draft; onChange: (change: Partial<Draft>) => void }) {
  const t = useGuardNs('privacyNotice');
  const previewId = useId();
  const [preview, setPreview] = useState(false);
  const link = text.link.trim();
  const badLink = link !== '' && !WEB_ADDRESS.test(link);
  return (
    <Stack gap="field">
      <Field label={t('text')} helperText={t('textHint')}>
        <Textarea dir="auto" lang={code} rows={12} maxLength={MARKDOWN_LENGTH} value={text.markdown} onChange={(e) => onChange({ markdown: e.target.value })} />
      </Field>
      <Field label={t('link')} helperText={t('linkHint')} errorText={badLink ? t('linkInvalid') : undefined}>
        <Input type="url" dir="ltr" maxLength={2000} placeholder="https://" value={text.link} onChange={(e) => onChange({ link: e.target.value })} />
      </Field>
      {text.markdown.trim() && (
        <Stack gap="2">
          <HStack>
            <Button size="xs" variant="ghost" aria-expanded={preview} aria-controls={previewId} onClick={() => setPreview(!preview)}>
              {preview ? t('hidePreview') : t('preview')}
            </Button>
          </HStack>
          <Collapse open={preview} id={previewId}>
            <Stack lang={code} borderWidth="1px" borderColor="border" rounded="l2" p="3">
              <NoticeMarkdown source={text.markdown} />
            </Stack>
          </Collapse>
        </Stack>
      )}
    </Stack>
  );
}

/**
 * The notice: the version people see now, an editor for each of the site's languages (Markdown, a link, or both)
 * starting from it, "Publish as a new version", and every version with how many times it was accepted.
 */
function NoticePanel({ versions, error, onPublished }: {
  versions: PrivacyNoticeVersionDto[] | undefined;
  error: string | null;
  onPublished: (version: PrivacyNoticeVersionDto) => void;
}) {
  const t = useGuardNs('privacyNotice');
  const fmt = useFormatters();
  const confirm = useConfirm();
  const request = useAreaRequest('guard');
  const action = useApiAction();
  const languageName = useLanguageName();
  const languages = useHostLanguages();
  // What's typed in each language, over the current version's text.
  const [edits, setEdits] = useState<Record<string, Draft>>({});
  const [open, setOpen] = useState<number | null>(null);
  const current = versions?.[0];
  // The site's languages, then any other the current version has (kept when it's published again). The server keeps
  // their codes in lower case.
  const site = languages.map((l) => l.code.toLowerCase());
  const codes = [...site, ...Object.keys(current?.texts ?? {}).filter((c) => !site.includes(c)).sort()];

  const shown = (code: string): Draft => edits[code] ?? { markdown: current?.texts[code]?.markdown ?? '', link: current?.texts[code]?.link ?? '' };
  const texts = Object.fromEntries(
    codes
      .map((code) => [code, { markdown: shown(code).markdown.trim() || null, link: shown(code).link.trim() || null }] as const)
      .filter(([, text]) => text.markdown != null || text.link != null),
  );
  const changed = codes.some(
    (code) =>
      (texts[code]?.markdown ?? null) !== (current?.texts[code]?.markdown ?? null) || (texts[code]?.link ?? null) !== (current?.texts[code]?.link ?? null),
  );
  const badLink = Object.values(texts).some((text) => text.link != null && !WEB_ADDRESS.test(text.link));
  const canPublish = versions != null && Object.keys(texts).length > 0 && changed && !badLink;

  async function publish() {
    const sure = await confirm({ title: t('publishTitle'), description: t('publishHint'), confirmLabel: t('publish') });
    if (!sure) return;
    const published = await action.run(() => request<PrivacyNoticeVersionDto>('/privacy/notices', { method: 'POST', body: { texts } }));
    if (published) {
      onPublished(published);
      setEdits({});
      notify.success(t('published', { version: published.version }));
    }
  }

  const columns: DataTableColumn<PrivacyNoticeVersionDto>[] = [
    {
      id: 'version',
      header: t('versionColumn'),
      skeleton: 'number',
      cell: (v) => (
        <HStack gap="2">
          <Text as="span" fontWeight="medium">{`#${v.version}`}</Text>
          {v.version === current?.version && <StatusPill tone="success">{t('current')}</StatusPill>}
        </HStack>
      ),
    },
    { id: 'published', header: t('publishedAt'), nowrap: true, skeleton: 'date', cell: (v) => fmt.dateTime(v.publishedAt) },
    { id: 'languages', header: t('languages'), cell: (v) => Object.keys(v.texts).map(languageName).join(', ') },
    { id: 'accepted', header: t('acceptedColumn'), numeric: true, skeleton: 'number', cell: (v) => v.accepted },
    {
      id: 'actions',
      header: '',
      align: 'end',
      skeleton: 'none',
      cell: (v) => (
        <Button
          size="xs"
          variant="ghost"
          aria-expanded={open === Number(v.version)}
          onClick={() => setOpen(open === Number(v.version) ? null : Number(v.version))}
          aria-label={t(open === Number(v.version) ? 'hideTextsOf' : 'showTextsOf', { version: v.version })}
        >
          {open === Number(v.version) ? t('hideTexts') : t('showTexts')}
        </Button>
      ),
    },
  ];

  return (
    <Panel title={t('adminTitle')} description={t('adminHint')} loading={!versions && !error} data-testid="privacy-notice-admin">
      <Stack gap="section">
        <InlineAlert tone="danger">{error}</InlineAlert>
        {versions && !current ? (
          <InlineAlert tone="info">{t('noneYet')}</InlineAlert>
        ) : (
          <Text>
            <TextSlot width={50}>{current && t('currentIs', { version: current.version, at: fmt.dateTime(current.publishedAt, DAY), count: current.accepted })}</TextSlot>
          </Text>
        )}
        <Stack gap="field">
          <Text textStyle="heading.section" as="h3">
            {t('editTitle')}
          </Text>
          <Text textStyle="caption" color="fg.muted">
            {t('editHint')}
          </Text>
          <Tabs.Root defaultValue={codes[0]} variant="line" size="sm" lazyMount>
            <Tabs.List>
              {codes.map((code) => (
                <Tabs.Trigger key={code} value={code}>
                  {languageName(code)}
                </Tabs.Trigger>
              ))}
            </Tabs.List>
            {codes.map((code) => (
              <Tabs.Content key={code} value={code} pt="3">
                <LanguageEditor code={code} text={shown(code)} onChange={(change) => setEdits({ ...edits, [code]: { ...shown(code), ...change } })} />
              </Tabs.Content>
            ))}
          </Tabs.Root>
          <InlineAlert tone="danger">{action.error}</InlineAlert>
          <HStack gap="2" wrap="wrap">
            <Button variant="primary" disabled={!canPublish} loading={action.busy} onClick={() => void publish()}>
              {t('publishNew')}
            </Button>
            {Object.keys(edits).length > 0 && (
              <Button variant="ghost" disabled={action.busy} onClick={() => setEdits({})}>
                {t('discard')}
              </Button>
            )}
            {versions != null && !changed && current && (
              <Text textStyle="caption" color="fg.muted">
                {t('unchanged')}
              </Text>
            )}
          </HStack>
        </Stack>
        <Stack gap="2">
          <Text textStyle="heading.section" as="h3">
            {t('versions')}
          </Text>
          <DataTable
            size="sm"
            aria-label={t('versions')}
            columns={columns}
            rows={versions}
            skeletonRows={2}
            getRowId={(v) => String(v.version)}
            empty={t('noVersions')}
            renderSubRow={(v) => (open === Number(v.version) ? <VersionTexts version={v} /> : null)}
          />
        </Stack>
      </Stack>
    </Panel>
  );
}

/** Marking a withdrawal handled: what was done, if the admin likes; the person sees that it was handled. */
function HandleButton({ withdrawal, who, onChange }: { withdrawal: ConsentWithdrawalDto; who: string; onChange: (row: ConsentWithdrawalDto) => void }) {
  const t = useGuardNs('privacyNotice');
  const tc = useGuardNs('common');
  const labels = useAbpLabels();
  const formId = useId();
  const request = useAreaRequest('guard');
  const action = useApiAction();
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState('');

  async function handle(e: FormEvent) {
    e.preventDefault();
    const handled = await action.run(() =>
      request<ConsentWithdrawalDto>(`/privacy/consent-withdrawals/${encodeURIComponent(withdrawal.id)}/handled`, {
        method: 'POST',
        body: { note: note.trim() || null },
      }),
    );
    if (handled) {
      setOpen(false);
      setNote('');
      onChange(handled);
      notify.success(t('handledToast', { who }));
    }
  }

  return (
    <>
      <Button size="sm" onClick={() => setOpen(true)} aria-label={t('markHandledLabel', { who })}>
        {t('markHandled')}
      </Button>
      {open && (
        <Dialog.Root open onOpenChange={(e) => !e.open && setOpen(false)} size="md" placement="center">
          <Portal>
            <Dialog.Backdrop />
            <Dialog.Positioner>
              <Dialog.Content data-testid="consent-handled">
                <Dialog.Header>
                  <Dialog.Title>{t('handleTitle', { who })}</Dialog.Title>
                </Dialog.Header>
                <Dialog.Body>
                  <form id={formId} onSubmit={(e) => void handle(e)}>
                    <Stack gap="field">
                      <Text>{t('handleHint')}</Text>
                      <Field label={t('note')} optionalText={tc('optional')} helperText={t('noteHint')}>
                        <Textarea dir="auto" rows={3} maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} autoFocus />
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
                    <Button type="submit" form={formId} variant="primary" loading={action.busy}>
                      {t('markHandled')}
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

/**
 * Consent withdrawn: who withdrew it from which store, and when. An admin stops using their data there, then marks it
 * handled, with a note if they like; the person sees it on their own page. Waiting ones first, as the server lists them.
 */
function ConsentWithdrawalsPanel({ rows, error, stores, routes, onChange }: {
  rows: ConsentWithdrawalDto[] | undefined;
  error: string | null;
  stores: PrivacyStoreName[] | undefined;
  routes: GuardRoutes;
  onChange: (row: ConsentWithdrawalDto) => void;
}) {
  const t = useGuardNs('privacyNotice');
  const l = usePrivacyLabels();
  const fmt = useFormatters();
  const storeName = (key: string) => {
    const store = stores?.find((s) => s.key === key);
    return store ? l.text(store.name) : null;
  };
  const whoOf = (w: ConsentWithdrawalDto) => w.username ?? w.accountId;

  const columns: DataTableColumn<ConsentWithdrawalDto>[] = [
    {
      id: 'who',
      header: t('who'),
      skeleton: 'person',
      cell: (w) => (
        <AppLink href={routes.account(w.accountId)} fontWeight="medium">
          {whoOf(w)}
        </AppLink>
      ),
    },
    {
      id: 'store',
      header: t('store'),
      cell: (w) => (
        <Stack gap="0.5" align="flex-start">
          {storeName(w.store) && <Text>{storeName(w.store)}</Text>}
          <RecordKey value={w.store} variant="muted" size="xs" />
        </Stack>
      ),
    },
    { id: 'at', header: t('withdrawnAt'), nowrap: true, skeleton: 'date', cell: (w) => fmt.dateTime(w.at) },
    {
      id: 'state',
      header: t('state'),
      skeleton: 'pill',
      cell: (w) =>
        w.handledAt ? (
          <Stack gap="0.5" align="flex-start" maxW="md">
            <StatusPill tone="neutral">{t('handledOn', { at: fmt.dateTime(w.handledAt, DAY) })}</StatusPill>
            {w.note && (
              <Text textStyle="caption" color="fg.muted" dir="auto" whiteSpace="pre-wrap">
                {w.note}
              </Text>
            )}
          </Stack>
        ) : (
          <StatusPill tone="warning">{t('waiting')}</StatusPill>
        ),
    },
    {
      id: 'actions',
      header: '',
      align: 'end',
      skeleton: 'none',
      cell: (w) => (w.handledAt ? null : <HandleButton withdrawal={w} who={whoOf(w)} onChange={onChange} />),
    },
  ];

  return (
    <Panel title={t('withdrawals')} description={t('withdrawalsHint')} flush data-testid="privacy-consent-withdrawals">
      <DataTable size="sm" aria-label={t('withdrawals')} columns={columns} rows={rows} error={error ?? undefined} getRowId={(w) => w.id} empty={t('noWithdrawals')} />
    </Panel>
  );
}

export interface PrivacyNoticeAdminPanelsProps {
  /** The stores the site keeps personal data in (the host's data map), to name the store each withdrawal is from; without them, its key shows. */
  stores?: PrivacyStoreName[];
  /** Where an account's page opens, for the withdrawals' links; `guardRoutes()` by default. */
  routes?: GuardRoutes;
}

/**
 * The notice and consent sections of the host's privacy page, for site admins: the notice's versions and editor, and
 * the consent people withdrew. A site that turned the notice off has neither.
 */
export function PrivacyNoticeAdminPanels({ stores, routes = guardRoutes() }: PrivacyNoticeAdminPanelsProps) {
  const versions = useNoticeApi<PrivacyNoticeVersionDto[]>('/privacy/notices');
  const withdrawals = useNoticeApi<ConsentWithdrawalDto[]>('/privacy/consent-withdrawals');
  if (versions.off || withdrawals.off) return null;

  return (
    <>
      <NoticePanel versions={versions.data} error={versions.error} onPublished={(v) => versions.setData((rows) => [v, ...(rows ?? [])])} />
      <ConsentWithdrawalsPanel
        rows={withdrawals.data}
        error={withdrawals.error}
        stores={stores}
        routes={routes}
        // The answer doesn't name the account again: the row keeps the name it had.
        onChange={(row) => withdrawals.setData((rows) => (rows ?? []).map((w) => (w.id === row.id ? { ...row, username: row.username ?? w.username } : w)))}
      />
    </>
  );
}
