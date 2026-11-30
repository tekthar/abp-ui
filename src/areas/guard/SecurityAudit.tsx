import { useEffect, useState } from 'react';
import { Box, CloseButton, Dialog, HStack, Portal, Spacer, Stack, Text } from '@chakra-ui/react';
import { Download } from 'lucide-react';
import {
  AppLink,
  Button,
  DataTable,
  InlineAlert,
  Panel,
  PropertyList,
  SearchInput,
  SelectField,
  StatusPill,
  useAbpLabels,
  useApiAction,
  useApiDownload,
  useApiQuery,
  useFormatters,
  type StatusTone,
} from '@abpjs/ui';
import { useGuardNs } from './texts';
import type { SecurityEventDto, SecurityEventPageDto } from './types';

const PAGE = 50;

/** The kinds of event the filter offers by default: each a prefix of the event types. */
export const AUDIT_KINDS = ['auth.', 'grant.', 'role.', 'group.', 'directory.', 'account.', 'token.', 'connection.', 'webhook.', 'oauth.', 'plugin.', 'query.', 'settings.', 'privacy.', 'security.'];

function tone(type: string): StatusTone {
  if (type === 'auth.login.failed' || type === 'auth.login.blocked') return 'danger';
  if (type.startsWith('auth.')) return 'neutral';
  if (type.endsWith('.removed') || type.endsWith('.deleted') || type.endsWith('.locked') || type === 'plugin.uninstalled') return 'warning';
  return 'info';
}

/** The event's details as JSON, when they are JSON; sign-ins keep a plain reason. */
function parsed(detail: string | null | undefined): unknown {
  if (!detail) return null;
  try {
    return JSON.parse(detail);
  } catch {
    return detail;
  }
}

/** A line about what changed: the role and where for a grant, the group for a membership, the reason for a sign-in. */
function summary(e: SecurityEventDto): string {
  const d = parsed(e.detail) as Record<string, unknown> | string | null;
  if (d == null) return '';
  if (typeof d === 'string') return d;
  const role = d.role as { name?: string } | undefined;
  const group = d.group as { name?: string } | undefined;
  const parts = [
    role?.name,
    e.scopeLabel ?? (typeof d.scopeKey === 'string' ? d.scopeKey : null),
    group?.name,
    typeof d.entity === 'string' ? `${d.entity}${typeof d.project === 'string' ? ` · ${d.project}` : ''}` : null,
    typeof d.email === 'string' ? d.email : null,
    typeof d.version === 'string' ? d.version : null,
    typeof d.directory === 'string' ? d.directory : null,
  ].filter(Boolean);
  return parts.join(' · ');
}

/** Who the event counts as, and who acted for them when that was someone else. */
function Who({ event }: { event: SecurityEventDto }) {
  const t = useGuardNs('securityAudit');
  const who = event.username ?? t('product');
  if (!event.actingAccountId) return <Text>{who}</Text>;
  return (
    <Text>
      {event.actingMode === 'delegation'
        ? t('onBehalfOf', { actor: event.actingUsername ?? event.actingAccountId, subject: who })
        : t('as', { actor: event.actingUsername ?? event.actingAccountId, subject: who })}
    </Text>
  );
}

/** A word in the security log's words, or null when there's none (an event type the host added without a name). */
function useAuditWord(): (key: string) => string | null {
  const t = useGuardNs('securityAudit');
  return (key) => {
    const said = t(key);
    return said === `securityAudit.${key}` ? null : said;
  };
}

/** An event type's name in the reader's language, or the type itself when it has none. */
export function useAuditLabel(): (type: string) => string {
  const word = useAuditWord();
  return (type) => word(`types.${type.replaceAll('.', '_')}`) ?? type;
}

export interface SecurityAuditProps {
  /** Only what this account did, what was done to it, and what was done acting for it. */
  account?: string | null;
  /** The kinds the filter offers, each a prefix of the event types (`auth.`); AbpGuard's and a host's usual ones by default. */
  kinds?: string[];
}

/**
 * The site's security log, newest first: sign-ins, exports, and every change to who may do what. Filtered by kind and
 * by text in the person, what was changed or the details; an entry opens with all it recorded. What the filters keep
 * downloads as CSV, oldest first, for a spreadsheet or an investigation; the download is logged.
 */
export function SecurityAudit({ account, kinds = AUDIT_KINDS }: SecurityAuditProps) {
  const t = useGuardNs('securityAudit');
  const word = useAuditWord();
  const fmt = useFormatters();
  const label = useAuditLabel();
  const downloadFile = useApiDownload('guard');
  const [kind, setKind] = useState('');
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  const [skip, setSkip] = useState(0);
  const [open, setOpen] = useState<SecurityEventDto | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setQ(search.trim());
      setSkip(0);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  const params = new URLSearchParams({ skip: String(skip), take: String(PAGE) });
  if (kind) params.set('type', kind);
  if (q) params.set('q', q);
  if (account) params.set('account', account);
  const page = useApiQuery<SecurityEventPageDto>('guard', `/security-events?${params}`);
  const total = Number(page.data?.total ?? 0);
  const download = useApiAction();

  /** The entries the list's filters keep now, every page of them, as CSV. */
  async function downloadCsv() {
    const filters = new URLSearchParams();
    if (kind) filters.set('type', kind);
    if (q) filters.set('q', q);
    if (account) filters.set('account', account);
    await download.run(() => downloadFile(`/security-events/export?${filters}`, undefined, 'security-log.csv'));
  }

  return (
    <Stack gap="section" data-testid="security-audit">
      <HStack gap="3" wrap="wrap">
        <SearchInput maxW="md" placeholder={t('search')} aria-label={t('search')} value={search} onChange={(e) => setSearch(e.target.value)} />
        <SelectField
          aria-label={t('kind')}
          width="56"
          value={kind}
          onChange={(e) => {
            setKind(e.target.value);
            setSkip(0);
          }}
          options={[{ value: '', label: t('allKinds') }, ...kinds.map((k) => ({ value: k, label: word(`kinds.${k.replace(/\.$/, '')}`) ?? k }))]}
        />
        <Spacer />
        <Button variant="secondary" loading={download.busy} disabled={total === 0} onClick={() => void downloadCsv()}>
          <Download /> {t('downloadCsv')}
        </Button>
      </HStack>
      <InlineAlert tone="danger">{download.error ?? page.error}</InlineAlert>
      <Panel flush>
        <DataTable
          aria-label={t('title')}
          rows={page.data?.items}
          loading={page.loading}
          getRowId={(e) => e.id}
          empty={t('empty')}
          interactive
          rowProps={(e) => ({ onClick: () => setOpen(e), cursor: 'pointer' })}
          columns={[
            { id: 'when', header: t('when'), nowrap: true, cell: (e) => fmt.dateTime(e.time) },
            { id: 'type', header: t('kind'), cell: (e) => <StatusPill tone={tone(e.type)}>{label(e.type)}</StatusPill> },
            { id: 'who', header: t('who'), cell: (e) => <Who event={e} /> },
            {
              id: 'target',
              header: t('target'),
              cell: (e) =>
                e.targetName || e.targetType ? (
                  <Stack gap="0.5">
                    <Text fontWeight="medium">{e.targetName ?? e.targetId}</Text>
                    {e.targetType && (
                      <Text textStyle="caption" color="fg.muted">
                        {word(`targets.${e.targetType}`) ?? e.targetType}
                      </Text>
                    )}
                  </Stack>
                ) : null,
            },
            {
              id: 'detail',
              header: t('detail'),
              cell: (e) => (
                <Text lineClamp={2} color="fg.muted">
                  {summary(e)}
                </Text>
              ),
            },
            {
              id: 'ip',
              header: t('ip'),
              nowrap: true,
              cell: (e) => (
                <Text dir="ltr" fontFamily="mono" fontSize="xs">
                  {e.ip}
                </Text>
              ),
            },
          ]}
        />
      </Panel>
      {total > PAGE && (
        <HStack justify="space-between">
          <Text textStyle="caption" color="fg.muted">
            {t('range', { from: skip + 1, to: Math.min(skip + PAGE, total), total })}
          </Text>
          <HStack>
            <Button variant="secondary" size="sm" disabled={skip === 0} onClick={() => setSkip(Math.max(0, skip - PAGE))}>
              {t('newer')}
            </Button>
            <Button variant="secondary" size="sm" disabled={skip + PAGE >= total} onClick={() => setSkip(skip + PAGE)}>
              {t('older')}
            </Button>
          </HStack>
        </HStack>
      )}
      {open && <SecurityEventDialog event={open} onClose={() => setOpen(null)} />}
    </Stack>
  );
}

/** One entry with all it recorded; the details as they were stored. */
function SecurityEventDialog({ event, onClose }: { event: SecurityEventDto; onClose: () => void }) {
  const t = useGuardNs('securityAudit');
  const labels = useAbpLabels();
  const fmt = useFormatters();
  const label = useAuditLabel();
  const detail = parsed(event.detail);
  return (
    <Dialog.Root open onOpenChange={(e) => !e.open && onClose()} size="lg" placement="center" scrollBehavior="inside">
      <Portal>
        <Dialog.Backdrop />
        <Dialog.Positioner>
          <Dialog.Content data-testid="security-event">
            <Dialog.Header>
              <Dialog.Title>{label(event.type)}</Dialog.Title>
            </Dialog.Header>
            <Dialog.Body>
              <Stack gap="section">
                <PropertyList
                  size="sm"
                  items={[
                    { id: 'when', label: t('when'), value: fmt.dateTime(event.time) },
                    { id: 'who', label: t('who'), value: <Who event={event} /> },
                    ...(event.targetName || event.targetId ? [{ id: 'target', label: t('target'), value: event.targetName ?? event.targetId }] : []),
                    ...(event.scopeLabel
                      ? [{ id: 'scope', label: t('scope'), value: event.scopeHref ? <AppLink href={event.scopeHref}>{event.scopeLabel}</AppLink> : event.scopeLabel }]
                      : []),
                    ...(event.sessionId
                      ? [{ id: 'session', label: t('session'), value: <Text as="code" fontFamily="mono" fontSize="xs" dir="ltr">{event.sessionId}</Text> }]
                      : []),
                    ...(event.ip ? [{ id: 'ip', label: t('ip'), value: <Text as="span" dir="ltr">{event.ip}</Text> }] : []),
                    { id: 'type', label: t('type'), value: <Text as="code" fontFamily="mono" fontSize="xs" dir="ltr">{event.type}</Text> },
                  ]}
                />
                {detail != null && (
                  <Box as="pre" dir="ltr" textAlign="start" fontFamily="mono" fontSize="xs" bg="bg.muted" p="3" rounded="l2" overflowX="auto" whiteSpace="pre-wrap">
                    {typeof detail === 'string' ? detail : JSON.stringify(detail, null, 2)}
                  </Box>
                )}
              </Stack>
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
