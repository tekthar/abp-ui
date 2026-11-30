import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Box, CloseButton, Dialog, HStack, Portal, Stack, Tabs, Text } from '@chakra-ui/react';
import { ArrowDownLeft, ArrowUpRight, RotateCcw } from 'lucide-react';
import { AppLink, Bone, boneWidth, Button, DataTable, errorText, InlineAlert, Loading, PropertyList, StatusPill, TextBone, useApiQuery, useFormatters } from '@abpjs/ui';
import { useNotifyTexts } from './texts';
import { num, type MailMessage, type MailSummary } from './types';

/** Where a message's subject (the thing it's about, by its key) opens, if the host has a page for it; null for none. */
export type MailSubjectHref = (message: MailSummary) => string | null | undefined;

/** Out: sent, queued (and whether it's being tried again), or failed. In: received, dropped, or failed. */
export function MailStatus({ message }: { message: MailSummary }) {
  const t = useNotifyTexts();
  if (message.status === 'sent') return <StatusPill tone="success">{t('log.statuses.sent')}</StatusPill>;
  if (message.status === 'received') return <StatusPill tone="success">{t('log.statuses.received')}</StatusPill>;
  if (message.status === 'ignored') return <StatusPill tone="neutral">{t('log.statuses.ignored')}</StatusPill>;
  if (message.status === 'failed') return <StatusPill tone="danger">{t('log.statuses.failed')}</StatusPill>;
  const attempts = num(message.attempts);
  return attempts > 0 ? (
    <StatusPill tone="warning">{t('log.retrying', { attempt: attempts + 1, max: num(message.maxAttempts) })}</StatusPill>
  ) : (
    <StatusPill tone="info">{t('log.statuses.queued')}</StatusPill>
  );
}

/** The thing a message is about: its key, linked when the host has a page for it. */
function Subject({ message, href, stop }: { message: MailSummary; href?: MailSubjectHref; stop?: boolean }): ReactNode {
  if (!message.subjectKey) return null;
  const to = href?.(message);
  return to ? (
    <AppLink href={to} onClick={stop ? (e) => e.stopPropagation() : undefined}>{message.subjectKey}</AppLink>
  ) : (
    <Text as="span">{message.subjectKey}</Text>
  );
}

export interface MailLogTableProps {
  rows: MailSummary[] | undefined;
  loading?: boolean;
  /** Show what each message is about (the site's log); off where the list is already about one thing. */
  showSubject?: boolean;
  /** Where a message's subject opens (`subjectKey`), if anywhere. */
  subjectHref?: MailSubjectHref;
  onOpen: (message: MailSummary) => void;
}

/** Two lines coming in a cell (a name and an address, a subject and its template), as tall as the cell will be. */
function TwoLines({ index }: { index: number }) {
  return (
    <Stack gap="0.5">
      <Text fontWeight="medium"><TextBone width={boneWidth(index, 10, 22)} /></Text>
      <Text textStyle="caption"><TextBone width={boneWidth(index + 2, 12, 26)} /></Text>
    </Stack>
  );
}

/** Messages in and out, newest first: when, to or from whom, what (subject and template), about what, and how it went. */
export function MailLogTable({ rows, loading, showSubject, subjectHref, onOpen }: MailLogTableProps) {
  const t = useNotifyTexts();
  const fmt = useFormatters();
  return (
    <DataTable<MailSummary>
      aria-label={t('log.title')}
      rows={rows}
      loading={loading}
      getRowId={(m) => m.id}
      empty={t('log.empty')}
      interactive
      rowProps={(m) => ({ onClick: () => onOpen(m), cursor: 'pointer' })}
      columns={[
        { id: 'when', header: t('log.when'), nowrap: true, cell: (m) => fmt.dateTime(m.createdAt), skeleton: 'date', skeletonWidth: 17 },
        {
          id: 'to',
          header: t('log.who'),
          cell: (m) => (
            <Stack gap="0.5">
              <HStack gap="1.5">
                {m.direction === 'in' ? <ArrowDownLeft size={14} aria-label={t('log.in')} /> : <ArrowUpRight size={14} aria-label={t('log.out')} />}
                <Text fontWeight="medium">{m.name ?? m.address}</Text>
              </HStack>
              {m.name && (
                <Text textStyle="caption" color="fg.muted" dir="ltr" textAlign="start">
                  {m.address}
                </Text>
              )}
            </Stack>
          ),
          skeleton: (i) => <TwoLines index={i} />,
        },
        {
          id: 'subject',
          header: t('log.subject'),
          cell: (m) => (
            <Stack gap="0.5">
              <button type="button" onClick={(e) => { e.stopPropagation(); onOpen(m); }} style={{ textAlign: 'start' }}>
                <Text fontWeight="medium" lineClamp={1}>{m.subject ?? t('log.noSubject')}</Text>
              </button>
              <Text textStyle="caption" color="fg.muted">
                {m.direction === 'in' && m.error ? m.error : [m.template, m.channel !== 'email' ? m.channel : null].filter(Boolean).join(' · ')}
              </Text>
            </Stack>
          ),
          skeleton: (i) => <TwoLines index={i + 5} />,
        },
        ...(showSubject
          ? [{ id: 'about', header: t('log.record'), nowrap: true, cell: (m: MailSummary) => <Subject message={m} href={subjectHref} stop /> }]
          : []),
        { id: 'status', header: t('log.status'), nowrap: true, cell: (m) => <MailStatus message={m} />, skeleton: 'pill' },
      ]}
    />
  );
}

export interface MailMessageDialogProps {
  /** The message's id in the mail log. */
  id: string;
  /**
   * Reads the message from the host's own route instead of the mail log's (a record's mail, under the record's rights).
   * Read once per `id`.
   */
  load?: (id: string) => Promise<MailMessage>;
  onClose: () => void;
  /** Where its subject opens (`subjectKey`), if anywhere. */
  subjectHref?: MailSubjectHref;
  /** Trying a message that hasn't gone again (site admins). */
  onRetry?: (message: MailMessage) => Promise<MailMessage | undefined>;
}

/** The message: from the mail log, or through the host's `load` when given (read once per id). */
function useMessage(id: string, load: MailMessageDialogProps['load']) {
  const fromLog = useApiQuery<MailMessage>('notify', load ? null : `/mail/log/${encodeURIComponent(id)}`);
  const latest = useRef(load);
  latest.current = load;
  const [own, setOwn] = useState<{ data?: MailMessage; error: string | null }>({ error: null });
  const hostLoads = !!load;
  useEffect(() => {
    if (!hostLoads || !latest.current) return;
    let live = true;
    setOwn({ error: null });
    latest.current(id).then(
      (data) => live && setOwn({ data, error: null }),
      (e) => live && setOwn({ error: errorText(e) }),
    );
    return () => {
      live = false;
    };
  }, [id, hostLoads]);
  return hostLoads
    ? { data: own.data, error: own.error, setData: (data: MailMessage) => setOwn({ data, error: null }) }
    : { data: fromLog.data, error: fromLog.error, setData: fromLog.setData };
}

/** One message as the person got it: its details, the HTML in a sandboxed frame, and the plain text. */
export function MailMessageDialog({ id, load, onClose, subjectHref, onRetry }: MailMessageDialogProps) {
  const t = useNotifyTexts();
  const fmt = useFormatters();
  const data = useMessage(id, load);
  const [busy, setBusy] = useState(false);
  const m = data.data;

  async function retry() {
    if (!m || !onRetry) return;
    setBusy(true);
    try {
      const next = await onRetry(m);
      if (next) data.setData(next);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog.Root open onOpenChange={(e) => !e.open && onClose()} size="lg" placement="center" scrollBehavior="inside">
      <Portal>
        <Dialog.Backdrop />
        <Dialog.Positioner>
          <Dialog.Content data-testid="mail-message">
            <Dialog.Header>
              <Dialog.Title>{m?.subject ?? t('log.message')}</Dialog.Title>
            </Dialog.Header>
            <Dialog.Body>
              <InlineAlert tone="danger">{data.error}</InlineAlert>
              {!m ? (
                // While it loads, its details are coming and its body is a block where the mail will be.
                !data.error && (
                  <Loading when>
                    <Stack gap="section">
                      <PropertyList
                        size="sm"
                        items={[
                          { id: 'to', label: t('log.to') },
                          { id: 'status', label: t('log.status'), value: <StatusPill /> },
                          { id: 'template', label: t('log.template') },
                          { id: 'created', label: t('log.created') },
                          { id: 'attempts', label: t('log.attempts') },
                          { id: 'messageId', label: t('log.messageId') },
                        ]}
                      />
                      <Bone height="80" borderRadius="l2" />
                    </Stack>
                  </Loading>
                )
              ) : (
                <Stack gap="section">
                  <PropertyList
                    size="sm"
                    items={[
                      { id: 'to', label: m.direction === 'in' ? t('log.from') : t('log.to'), value: <Text as="span" dir="ltr">{m.name ? `${m.name} <${m.address}>` : m.address}</Text> },
                      { id: 'status', label: t('log.status'), value: <MailStatus message={m} /> },
                      ...(m.error ? [{ id: 'error', label: t('log.error'), value: <Text as="span" color="fg.error">{m.error}</Text> }] : []),
                      ...(m.direction === 'out' ? [{ id: 'template', label: t('log.template'), value: [m.template, m.channel].filter(Boolean).join(' · ') }] : []),
                      ...(m.subjectKey ? [{ id: 'about', label: t('log.record'), value: <Subject message={m} href={subjectHref} /> }] : []),
                      { id: 'created', label: t('log.created'), value: fmt.dateTime(m.createdAt) },
                      ...(m.sentAt && m.direction === 'out' ? [{ id: 'sent', label: t('log.sentAt'), value: fmt.dateTime(m.sentAt) }] : []),
                      ...(m.status === 'queued' && m.nextAttemptAt ? [{ id: 'next', label: t('log.nextAttempt'), value: fmt.dateTime(m.nextAttemptAt) }] : []),
                      ...(m.direction === 'out' ? [{ id: 'attempts', label: t('log.attempts'), value: t('log.attemptsOf', { attempts: num(m.attempts), max: num(m.maxAttempts) }) }] : []),
                      { id: 'messageId', label: t('log.messageId'), value: <Text as="code" fontFamily="mono" fontSize="xs" dir="ltr">{m.messageId}</Text> },
                    ]}
                  />
                  <Tabs.Root defaultValue={m.html ? 'html' : 'text'} size="sm" variant="line" lazyMount>
                    <Tabs.List>
                      {m.html && <Tabs.Trigger value="html">{t('log.html')}</Tabs.Trigger>}
                      <Tabs.Trigger value="text">{t('log.text')}</Tabs.Trigger>
                    </Tabs.List>
                    {m.html && (
                      <Tabs.Content value="html">
                        {/* The mail's own HTML; a sandboxed frame keeps it apart from the page. */}
                        <Box asChild w="full" minH="80" borderWidth="1px" borderColor="border" rounded="l2" bg="white">
                          <iframe title={t('log.html')} sandbox="" srcDoc={m.html} />
                        </Box>
                      </Tabs.Content>
                    )}
                    <Tabs.Content value="text">
                      <Box as="pre" whiteSpace="pre-wrap" fontFamily="mono" fontSize="sm" p="3" bg="bg.muted" rounded="l2" dir="auto">
                        {m.text}
                      </Box>
                    </Tabs.Content>
                  </Tabs.Root>
                </Stack>
              )}
            </Dialog.Body>
            <Dialog.Footer>
              <HStack>
                {onRetry && m && m.direction === 'out' && m.status !== 'sent' && (
                  <Button variant="secondary" onClick={() => void retry()} loading={busy}>
                    <RotateCcw />
                    {t('log.retry')}
                  </Button>
                )}
                <Dialog.ActionTrigger asChild>
                  <Button variant="secondary">{t('close')}</Button>
                </Dialog.ActionTrigger>
              </HStack>
            </Dialog.Footer>
            <Dialog.CloseTrigger asChild>
              <CloseButton size="sm" aria-label={t('close')} />
            </Dialog.CloseTrigger>
          </Dialog.Content>
        </Dialog.Positioner>
      </Portal>
    </Dialog.Root>
  );
}
