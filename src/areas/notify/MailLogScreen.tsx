import { useEffect, useState } from 'react';
import { HStack, Stack, Text } from '@chakra-ui/react';
import { Button, errorText, InlineAlert, notify, PageHeader, Panel, SearchInput, SelectField, useApiQuery, useAreaRequest } from '@abpjs/ui';
import { MailLogTable, MailMessageDialog, type MailSubjectHref } from './MailLog';
import { useNotifyTexts } from './texts';
import { MAIL_LOG_PAGE, mailLogQuery, num, type MailLogPage, type MailMessage, type MailSummary } from './types';

export interface MailLogScreenProps {
  /** The mail settings page, for the breadcrumb; none without it. */
  settingsHref?: string;
  /** Where a message's subject opens (`subjectKey`), if anywhere. */
  subjectHref?: MailSubjectHref;
}

/**
 * The mail log, for site admins: every message in and out, newest first, by status and by text in the address, name,
 * subject or key. A message opens as the person got it; one that hasn't gone yet can be tried again.
 */
export function MailLogScreen({ settingsHref, subjectHref }: MailLogScreenProps) {
  const t = useNotifyTexts();
  const request = useAreaRequest('notify');
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  const [skip, setSkip] = useState(0);
  const [open, setOpen] = useState<MailSummary | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => { setQ(search.trim()); setSkip(0); }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  const page = useApiQuery<MailLogPage>('notify', mailLogQuery({ skip, status, q }));
  const total = num(page.data?.total);

  async function retry(message: MailMessage): Promise<MailMessage | undefined> {
    try {
      const next = await request<MailMessage>(`/mail/log/${encodeURIComponent(message.id)}/retry`, { method: 'POST' });
      if (next.status === 'sent') notify.success(t('log.retried'));
      else notify.error(next.error ?? t('log.statuses.failed'));
      void page.reload();
      return next;
    } catch (e) {
      notify.error(errorText(e));
      return undefined;
    }
  }

  return (
    <>
      <PageHeader
        breadcrumbs={settingsHref ? [{ label: t('settings.title'), href: settingsHref }, { label: t('log.title') }] : undefined}
        title={t('log.title')}
        description={t('log.subtitle')}
      />
      <Stack gap="section" data-testid="mail-log">
        <HStack gap="3" wrap="wrap">
          <SearchInput maxW="md" placeholder={t('log.search')} aria-label={t('log.search')} value={search} onChange={(e) => setSearch(e.target.value)} />
          <SelectField
            aria-label={t('log.status')}
            width="48"
            value={status}
            onChange={(e) => { setStatus(e.target.value); setSkip(0); }}
            options={[{ value: '', label: t('log.allStatuses') }, ...(['queued', 'sent', 'failed'] as const).map((s) => ({ value: s, label: t(`log.statuses.${s}`) }))]}
          />
        </HStack>
        <InlineAlert tone="danger">{page.error}</InlineAlert>
        {/* Refused or failed: only the reason, not a table that never arrives. */}
        {!page.error && (
          <Panel flush>
            <MailLogTable rows={page.data?.items} loading={page.loading} showSubject subjectHref={subjectHref} onOpen={setOpen} />
          </Panel>
        )}
        {total > MAIL_LOG_PAGE && (
          <HStack justify="space-between">
            <Text textStyle="caption" color="fg.muted">
              {t('log.range', { from: skip + 1, to: Math.min(skip + MAIL_LOG_PAGE, total), total })}
            </Text>
            <HStack>
              <Button variant="secondary" size="sm" disabled={skip === 0} onClick={() => setSkip(Math.max(0, skip - MAIL_LOG_PAGE))}>{t('log.newer')}</Button>
              <Button variant="secondary" size="sm" disabled={skip + MAIL_LOG_PAGE >= total} onClick={() => setSkip(skip + MAIL_LOG_PAGE)}>{t('log.older')}</Button>
            </HStack>
          </HStack>
        )}
      </Stack>
      {open && <MailMessageDialog id={open.id} subjectHref={subjectHref} onClose={() => setOpen(null)} onRetry={retry} />}
    </>
  );
}
