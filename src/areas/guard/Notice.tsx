import { useCallback, useEffect, useState } from 'react';
import { Box, HStack, Link, Stack, Text } from '@chakra-ui/react';
import { ExternalLink } from 'lucide-react';
import {
  AbpApiError,
  AppLink,
  Button,
  CheckboxField,
  DataTable,
  errorText,
  Field,
  HostSlot,
  InlineAlert,
  notify,
  Panel,
  PropertyList,
  StatusPill,
  TextSlot,
  useAbpLocale,
  useAreaRequest,
  useConfirm,
  useFormatters,
  useOptionalHost,
  type DataTableColumn,
} from '@abpjs/ui';
import { usePrivacyLabels } from './privacyLabels';
import { useGuardNs } from './texts';
import type { ConsentStoreDto, MyPrivacyDto, PrivacyNoticeDto } from './types';

/*
 * The privacy notice and consent: anyone reads the notice on the host's page for it; sign-up and a request form show it
 * and send the version they showed; someone signed in accepts each new version; a person withdraws their consent where
 * it's what the site keeps their data on.
 */

/** Where the notice is read in full, on the host, unless a screen is given another address. */
export const PRIVACY_NOTICE_HREF = '/privacy';

/** The server's refusal when the version a form showed isn't the one now (or none was sent). */
export const ACCEPT_NOTICE = 'accept_notice';

/** Whether an error is the server refusing a notice that isn't the one now. */
/**
 * The server asks for the current notice to be accepted first. By the error's code alone, whatever threw it: the host's
 * own request may throw its own error class.
 */
export const isNoticeRefusal = (e: unknown) => typeof e === 'object' && e !== null && (e as { code?: unknown }).code === ACCEPT_NOTICE;

const DAY: Intl.DateTimeFormatOptions = { dateStyle: 'medium' };

/** Only a web address is a link people follow (the server checks it too). */
const isWebAddress = (link: string | null): link is string => link != null && /^https?:\/\/\S+$/i.test(link);

/**
 * The notice's Markdown: drawn by the host's own renderer (`guard.markdown`, `{ source }`), which keeps its own rules on
 * links and images, as its comments are; as plain text otherwise.
 */
export function NoticeMarkdown({ source }: { source: string }) {
  const drawn = Boolean(useOptionalHost()?.slots?.['guard.markdown']);
  return drawn ? <HostSlot name="guard.markdown" context={{ source }} /> : <Text whiteSpace="pre-wrap">{source}</Text>;
}

interface NoticeAnswer {
  path: string;
  notice: PrivacyNoticeDto | null;
  error: string | null;
}

/**
 * The notice now, in the reader's language. `notice` is undefined while it loads, and null when none is published or
 * the site turned the notice off (404). `reload` asks again, after a form was refused for showing an older version.
 */
export function usePrivacyNotice(enabled = true) {
  const request = useAreaRequest('guard');
  const { locale } = useAbpLocale();
  const [asked, setAsked] = useState(0);
  const path = enabled ? `/privacy-notice?${new URLSearchParams({ language: locale })}` : null;
  const [answer, setAnswer] = useState<NoticeAnswer | null>(null);

  useEffect(() => {
    if (path == null) return undefined;
    let current = true;
    request<PrivacyNoticeDto | undefined>(path).then(
      (notice) => {
        if (current) setAnswer({ path, notice: notice ?? null, error: null });
      },
      (e: unknown) => {
        if (current) setAnswer({ path, notice: null, error: e instanceof AbpApiError && e.status === 404 ? null : errorText(e) });
      },
    );
    return () => {
      current = false;
    };
  }, [request, path, asked]);

  const reload = useCallback(() => setAsked((n) => n + 1), []);
  const mine = answer?.path === path ? answer : null;
  return { notice: mine?.notice, error: mine?.error ?? null, loading: path != null && mine == null, reload };
}

export interface NoticeLinkProps {
  /** The link's words; "Read the privacy notice" by default. */
  label?: string;
  /** The host's page for the notice; `/privacy` by default. */
  href?: string;
}

/** A link to the notice's page, opening in a new tab: the notice stays out of the way of what's being done. */
export function NoticeLink({ label, href = PRIVACY_NOTICE_HREF }: NoticeLinkProps) {
  const t = useGuardNs('privacyNotice');
  return (
    <AppLink href={href} target="_blank" rel="noopener" title={t('opensApart')} data-testid="privacy-notice-link">
      {label ?? t('read')} <ExternalLink size={12} aria-hidden />
    </AppLink>
  );
}

export interface NoticeBodyProps {
  notice: PrivacyNoticeDto;
  /** Adds a link to the notice's own page on the host (for a dialog that shows it). */
  pageHref?: string;
}

/**
 * The notice as people read it: its text (Markdown, drawn by the host's `guard.markdown`), the link to where it's
 * published in full, whom to ask about their data, and its version.
 */
export function NoticeBody({ notice, pageHref }: NoticeBodyProps) {
  const t = useGuardNs('privacyNotice');
  const fmt = useFormatters();
  const contacts = (['officer', 'controller'] as const).filter((who) => notice[who].name || notice[who].contact);
  return (
    <Stack gap="field" data-testid="privacy-notice">
      {notice.markdown && (
        <Box lang={notice.language}>
          <NoticeMarkdown source={notice.markdown} />
        </Box>
      )}
      {isWebAddress(notice.link) && (
        <Text>
          {/* With no text, the link is the notice: its address shows, left to right. */}
          <Link
            href={notice.link}
            target="_blank"
            rel="noopener noreferrer nofollow"
            color="fg.accent"
            title={t('opensApart')}
            dir={notice.markdown ? undefined : 'ltr'}
            wordBreak={notice.markdown ? undefined : 'break-all'}
          >
            {notice.markdown ? t('readFull') : notice.link} <ExternalLink size={12} aria-hidden />
          </Link>
        </Text>
      )}
      {contacts.length > 0 && (
        <PropertyList
          size="sm"
          items={contacts.map((who) => ({
            id: who,
            label: t(who),
            value: (
              <Text as="span" dir="auto" whiteSpace="pre-wrap">
                {[notice[who].name, notice[who].contact].filter(Boolean).join(' · ')}
              </Text>
            ),
          }))}
        />
      )}
      <HStack gap="3" wrap="wrap">
        <Text textStyle="caption" color="fg.muted">
          {t('version', { version: notice.version, at: fmt.dateTime(notice.publishedAt, DAY) })}
        </Text>
        {pageHref && (
          <Text textStyle="caption">
            <NoticeLink label={t('ownPage')} href={pageHref} />
          </Text>
        )}
      </HStack>
    </Stack>
  );
}

export interface NoticeAcceptanceProps {
  accepted: boolean;
  onChange: (accepted: boolean) => void;
  invalid?: boolean;
  /** The host's page for the notice; `/privacy` by default. */
  href?: string;
}

/**
 * A form's acceptance of the notice it shows (sign-up, a request form): a line to read it, in a new tab, and a box the
 * person ticks. The form sends the version it showed; the server refuses any other (`isNoticeRefusal`).
 */
export function NoticeAcceptance({ accepted, onChange, invalid, href }: NoticeAcceptanceProps) {
  const t = useGuardNs('privacyNotice');
  return (
    <Stack gap="1.5" data-testid="notice-acceptance">
      <Text textStyle="body.sm">
        <NoticeLink href={href} />
      </Text>
      <Field required invalid={invalid} errorText={invalid ? t('agreeNeeded') : undefined}>
        <CheckboxField name="noticeAccepted" label={t('agree')} checked={accepted} onCheckedChange={onChange} />
      </Field>
    </Stack>
  );
}

interface MineAnswer {
  data: MyPrivacyDto | undefined;
  error: string | null;
  off: boolean;
}

export interface MyPrivacyPanelProps {
  /** The person is a service account (an agent's), which has no data of its own: the panel draws nothing. */
  isService?: boolean;
  /** The host's page for the notice; `/privacy` by default. */
  noticeHref?: string;
}

/**
 * The person's "Privacy", for their own page: the notice they accepted and when, a link to it, and each store the site
 * keeps on their consent, which they may withdraw (an admin then acts on it). Withdrawing can't be taken back by the
 * person, so it's confirmed and asks for the password again. Draws nothing on a site that turned the notice off.
 */
export function MyPrivacyPanel({ isService = false, noticeHref }: MyPrivacyPanelProps) {
  const t = useGuardNs('privacyNotice');
  const l = usePrivacyLabels();
  const fmt = useFormatters();
  const confirm = useConfirm();
  const request = useAreaRequest('guard');
  const [answer, setAnswer] = useState<MineAnswer>({ data: undefined, error: null, off: false });
  const [busy, setBusy] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    if (isService) return undefined;
    let current = true;
    request<MyPrivacyDto>('/me/privacy').then(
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
  }, [request, isService]);

  if (isService || answer.off) return null;
  const mine = answer.data;

  async function withdraw(store: ConsentStoreDto) {
    const name = l.text(store.name);
    const sure = await confirm({ title: t('withdrawTitle', { name }), description: t('withdrawHint'), confirmLabel: t('withdraw'), danger: true });
    if (!sure) return;
    setBusy(store.key);
    setProblem(null);
    try {
      const data = await request<MyPrivacyDto>('/me/privacy/withdraw', { method: 'POST', body: { store: store.key } });
      setAnswer({ data, error: null, off: false });
      notify.success(t('withdrawn', { name }));
    } catch (e) {
      setProblem(errorText(e));
    } finally {
      setBusy(null);
    }
  }

  const columns: DataTableColumn<ConsentStoreDto>[] = [
    {
      id: 'store',
      header: t('whatsKept'),
      cell: (s) => (
        <Stack gap="0.5" maxW="xl">
          <Text fontWeight="medium">{l.text(s.name)}</Text>
          <Text textStyle="caption" color="fg.muted">
            {l.text(s.purpose)}
          </Text>
        </Stack>
      ),
    },
    {
      id: 'consent',
      header: t('consentState'),
      align: 'end',
      skeleton: 'pill',
      cell: (s) =>
        s.handledAt ? (
          <StatusPill tone="neutral">{t('handledOn', { at: fmt.dateTime(s.handledAt, DAY) })}</StatusPill>
        ) : s.withdrawnAt ? (
          <StatusPill tone="warning">{t('withdrawnOn', { at: fmt.dateTime(s.withdrawnAt, DAY) })}</StatusPill>
        ) : (
          <Button
            size="sm"
            danger
            loading={busy === s.key}
            disabled={busy != null}
            onClick={() => void withdraw(s)}
            aria-label={t('withdrawLabel', { name: l.text(s.name) })}
          >
            {t('withdraw')}
          </Button>
        ),
    },
  ];

  return (
    <Panel title={t('mine')} description={t('mineHint')} loading={!mine && !answer.error} data-testid="my-privacy">
      <Stack gap="field">
        <InlineAlert tone="danger">{answer.error}</InlineAlert>
        <Text>
          <TextSlot width={40}>
            {mine?.currentVersion == null
              ? t('none')
              : mine.acceptedVersion != null && mine.acceptedAt
                ? t('accepted', { version: mine.acceptedVersion, at: fmt.dateTime(mine.acceptedAt, DAY) })
                : t('notAccepted')}
          </TextSlot>
        </Text>
        {mine?.needsAcceptance && mine.acceptedVersion != null && <InlineAlert tone="info">{t('newVersion', { version: mine.currentVersion ?? 0 })}</InlineAlert>}
        {mine?.currentVersion != null && (
          <Text textStyle="body.sm">
            <NoticeLink href={noticeHref} />
          </Text>
        )}
        {(!mine || mine.consent.length > 0) && (
          <Stack gap="2">
            <Text textStyle="label">{t('consent')}</Text>
            <Text textStyle="caption" color="fg.muted">
              {t('consentHint')}
            </Text>
            <DataTable size="sm" aria-label={t('consent')} columns={columns} rows={mine?.consent} skeletonRows={2} getRowId={(s) => s.key} />
          </Stack>
        )}
        <InlineAlert tone="danger">{problem}</InlineAlert>
      </Stack>
    </Panel>
  );
}
