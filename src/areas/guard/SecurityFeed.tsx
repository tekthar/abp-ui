import { useEffect, useState } from 'react';
import { Box, HStack, Input, Stack, Text } from '@chakra-ui/react';
import {
  AbpApiError,
  Button,
  errorText,
  Field,
  InlineAlert,
  notify,
  Panel,
  PropertyList,
  StatusPill,
  SwitchField,
  useAreaRequest,
  useConfirm,
  useFormatters,
} from '@abpjs/ui';
import { useAuditLabel } from './SecurityAudit';
import { useGuardNs } from './texts';
import type { SecurityAlertDto, SecurityFeedDto, SecurityFeedSecretDto, SecurityFeedSendDto } from './types';

/*
 * Breaches, for site admins: the security log as a feed to a system that watches for them, signed with a secret shown
 * once; and the alerts site admins are told, checked now. A site that turns either feature off answers 404, and its
 * panel isn't shown. Saving the feed and making its secret ask for the password again (the host's step-up).
 */

/** How a receiver knows a request is the site's: the header, and what its signature is of. Not translated: it's code. */
const SIGNATURE = 'X-Guard-Signature: t=<unix seconds>,v1=<hex HMAC-SHA256(secret, t + "." + body)>';

/** The feed as the site has it. A site that turned the feature off answers 404: `off`. */
function useFeed() {
  const request = useAreaRequest('guard');
  const [answer, setAnswer] = useState<{ data: SecurityFeedDto | undefined; error: string | null; off: boolean }>({ data: undefined, error: null, off: false });

  useEffect(() => {
    let current = true;
    request<SecurityFeedDto>('/security/feed').then(
      (data) => current && setAnswer({ data, error: null, off: false }),
      (e: unknown) => current && setAnswer({ data: undefined, error: errorText(e), off: e instanceof AbpApiError && e.status === 404 }),
    );
    return () => {
      current = false;
    };
  }, [request]);

  return { ...answer, setData: (data: SecurityFeedDto) => setAnswer({ data, error: null, off: false }) };
}

/**
 * The security log's feed: an https address that gets each new entry within a minute, as JSON, signed with the feed's
 * secret. The secret is made here and shown once; "Send now" sends what's waiting without waiting for the minute.
 */
export function SecurityFeedPanel() {
  const t = useGuardNs('securityFeed');
  const fmt = useFormatters();
  const confirm = useConfirm();
  const request = useAreaRequest('guard');
  const feed = useFeed();
  // What the admin typed; until then, what's saved.
  const [typed, setTyped] = useState<{ url?: string; enabled?: boolean }>({});
  const [busy, setBusy] = useState<'save' | 'secret' | 'send' | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  // The secret just made: shown until the admin says they have it, never again.
  const [secret, setSecret] = useState<string | null>(null);

  if (feed.off) return null;

  const f = feed.data;
  const url = typed.url ?? f?.url ?? '';
  const enabled = typed.enabled ?? f?.enabled ?? false;
  const changed = !!f && (url.trim() !== (f.url ?? '') || enabled !== f.enabled);

  async function save() {
    setBusy('save');
    setProblem(null);
    try {
      feed.setData(await request<SecurityFeedDto>('/security/feed', { method: 'PUT', body: { url: url.trim() || null, enabled } }));
      setTyped({});
      notify.success(t('saved'));
    } catch (e) {
      setProblem(e instanceof AbpApiError && e.code === 'no_secret' ? t('noSecret') : errorText(e));
    } finally {
      setBusy(null);
    }
  }

  async function makeSecret() {
    const replacing = !!f?.hasSecret;
    const sure = await confirm({
      title: t('secretTitle'),
      description: replacing ? t('secretReplaceHint') : t('secretHint'),
      confirmLabel: t('makeSecret'),
      danger: replacing,
    });
    if (!sure) return;
    setBusy('secret');
    setProblem(null);
    try {
      const made = await request<SecurityFeedSecretDto>('/security/feed/secret', { method: 'POST' });
      setSecret(made.secret);
      if (f) feed.setData({ ...f, hasSecret: true });
    } catch (e) {
      setProblem(errorText(e));
    } finally {
      setBusy(null);
    }
  }

  async function send() {
    setBusy('send');
    setProblem(null);
    try {
      const result = await request<SecurityFeedSendDto>('/security/feed/send', { method: 'POST' });
      feed.setData(result.feed);
      if (result.feed.failingSince && result.sent === 0) notify.warning(t('sendFailed'), result.feed.lastError ?? undefined);
      else notify.success(result.sent === 0 ? t('nothingToSend') : t('sent', { count: result.sent }));
    } catch (e) {
      setProblem(errorText(e));
    } finally {
      setBusy(null);
    }
  }

  async function copy() {
    if (!secret) return;
    try {
      await navigator.clipboard.writeText(secret);
      notify.success(t('copied'));
    } catch {
      notify.error(t('copyFailed'));
    }
  }

  return (
    <Panel title={t('title')} description={t('hint')} loading={!f && !feed.error} data-testid="security-feed">
      <Stack gap="field" maxW="2xl">
        <Field label={t('url')} helperText={t('urlHint')}>
          <Input
            dir="auto"
            type="url"
            inputMode="url"
            value={url}
            maxLength={2000}
            placeholder="https://"
            onChange={(e) => setTyped({ ...typed, url: e.target.value })}
          />
        </Field>
        <Stack gap="1">
          <SwitchField label={t('on')} checked={enabled} onCheckedChange={(c) => setTyped({ ...typed, enabled: c })} />
          {f && !f.hasSecret && (
            <Text textStyle="caption" color="fg.muted">
              {t('noSecretYet')}
            </Text>
          )}
        </Stack>
        {secret && (
          <InlineAlert tone="warning" title={t('secretOnceTitle')} data-testid="security-feed-secret">
            <Stack gap="2" align="flex-start">
              <Text>{t('secretOnce')}</Text>
              <Box as="code" dir="ltr" textAlign="start" fontFamily="mono" fontSize="sm" bg="bg.muted" p="3" rounded="l2" wordBreak="break-all" alignSelf="stretch">
                {secret}
              </Box>
              <HStack gap="2">
                <Button size="sm" onClick={() => void copy()}>
                  {t('copy')}
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setSecret(null)}>
                  {t('done')}
                </Button>
              </HStack>
            </Stack>
          </InlineAlert>
        )}
        <PropertyList
          size="sm"
          items={[
            {
              id: 'secret',
              label: t('secret'),
              value: f && (f.hasSecret ? <StatusPill tone="success">{t('hasSecret')}</StatusPill> : <StatusPill tone="warning">{t('noSecretPill')}</StatusPill>),
            },
            { id: 'lastSent', label: t('lastSent'), value: f && (f.lastSentAt ? fmt.dateTime(f.lastSentAt) : t('neverSent')) },
            ...(f?.failingSince ? [{ id: 'failing', label: t('failingSince'), value: <StatusPill tone="danger">{fmt.dateTime(f.failingSince)}</StatusPill> }] : []),
            ...(f?.lastError
              ? [{ id: 'error', label: t('lastError'), value: <Text as="span" color="fg.danger" wordBreak="break-word">{f.lastError}</Text> }]
              : []),
          ]}
        />
        <Stack gap="1.5">
          <Text textStyle="label">{t('checkTitle')}</Text>
          <Text textStyle="caption" color="fg.muted">
            {t('checkHint')}
          </Text>
          <Box as="code" dir="ltr" textAlign="start" fontFamily="mono" fontSize="xs" bg="bg.muted" p="2" rounded="l2" wordBreak="break-all">
            {SIGNATURE}
          </Box>
        </Stack>
        <InlineAlert tone="danger">{problem ?? feed.error}</InlineAlert>
        <HStack gap="2" wrap="wrap">
          <Button variant="primary" disabled={!changed || busy != null} loading={busy === 'save'} onClick={() => void save()}>
            {t('save')}
          </Button>
          <Button disabled={!f || busy != null} loading={busy === 'secret'} onClick={() => void makeSecret()}>
            {t('makeSecret')}
          </Button>
          <Button disabled={!f?.enabled || changed || busy != null} loading={busy === 'send'} onClick={() => void send()}>
            {t('sendNow')}
          </Button>
        </HStack>
      </Stack>
    </Panel>
  );
}

/**
 * The alerts site admins are told of what may be a breach, checked now instead of in the next five minutes: what was
 * told, or nothing. A site that turned alerts off answers 404, and says so.
 */
export function SecurityAlertsPanel() {
  const t = useGuardNs('securityFeed');
  const fmt = useFormatters();
  const request = useAreaRequest('guard');
  const eventLabel = useAuditLabel();
  const [told, setTold] = useState<SecurityAlertDto[] | null>(null);
  const [off, setOff] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  /** An alert's kind in words: one of the checks', else the event's own name in the log. */
  const kind = (k: string) => {
    const said = t(`alertKinds.${k}`);
    return said === `securityFeed.alertKinds.${k}` ? eventLabel(k) : said;
  };

  async function check() {
    setBusy(true);
    setProblem(null);
    setTold(null);
    try {
      setTold(await request<SecurityAlertDto[]>('/security/alerts/check', { method: 'POST' }));
    } catch (e) {
      if (e instanceof AbpApiError && e.status === 404) setOff(true);
      else setProblem(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Panel title={t('alertsTitle')} description={t('alertsHint')} data-testid="security-alerts">
      <Stack gap="field" align="flex-start">
        {off ? (
          <Text color="fg.muted">{t('alertsOff')}</Text>
        ) : (
          <Button loading={busy} onClick={() => void check()}>
            {t('checkNow')}
          </Button>
        )}
        {told && told.length === 0 && <Text color="fg.muted">{t('nothingToTell')}</Text>}
        {told && told.length > 0 && (
          <InlineAlert tone="warning" title={t('told')} alignSelf="stretch">
            <Stack gap="0.5" as="ul" listStyle="none">
              {told.map((a) => (
                <li key={a.kind}>
                  <Text>
                    {a.kind === 'feed-failing'
                      ? t('feedFailingLine', { since: fmt.dateTime(a.since) })
                      : t('alertLine', { kind: kind(a.kind), count: Number(a.count), since: fmt.dateTime(a.since) })}
                  </Text>
                </li>
              ))}
            </Stack>
          </InlineAlert>
        )}
        <InlineAlert tone="danger" alignSelf="stretch">
          {problem}
        </InlineAlert>
      </Stack>
    </Panel>
  );
}
