import { useEffect, useState } from 'react';
import { HStack, Input, SimpleGrid, Stack, Text } from '@chakra-ui/react';
import { ScrollText, Send } from 'lucide-react';
import {
  AppLink,
  Button,
  CheckboxField,
  errorText,
  Field,
  HostSlot,
  InlineAlert,
  Loading,
  notify,
  PageHeader,
  Panel,
  SelectField,
  SwitchField,
  TextSlot,
  useApiQuery,
  useAreaRequest,
  useProductName,
} from '@abpjs/ui';
import { NoticeSettingsPanel } from './NoticeSettingsPanel';
import { useNotifyTexts } from './texts';
import { mailModeText, mailSettingsBody, num, type MailMessage, type MailSettings } from './types';

export interface MailSettingsScreenProps {
  /** The mail log's page, linked from the header; no link without it. */
  logHref?: string;
  /** The notification settings panel under the mail server's: shown unless false. */
  showNotices?: boolean;
}

const EMPTY = { enabled: false, host: '', port: '587', security: 'startTls', username: '', password: '', clearPassword: false, fromAddress: '', fromName: '' };

/**
 * The site's mail server, for site admins (AbpNotify mail): SMTP settings (the password is stored encrypted and never
 * shown), a test message, and the way to the mail log. Without SMTP a server may keep mail in a pickup folder; a server
 * can switch mail servers off whatever is saved here (`Mail:Disabled`), and settings read from the configuration are
 * read-only. The page says which. Saving a password takes the host's step-up, which its request answers.
 */
export function MailSettingsScreen({ logHref, showNotices = true }: MailSettingsScreenProps) {
  const t = useNotifyTexts();
  const product = useProductName();
  const request = useAreaRequest('notify');
  const data = useApiQuery<MailSettings>('notify', '/mail/settings');
  const [form, setForm] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const [to, setTo] = useState('');

  useEffect(() => {
    const d = data.data;
    if (d) setForm({ enabled: d.enabled, host: d.host ?? '', port: String(num(d.port)), security: d.security, username: d.username ?? '', password: '', clearPassword: false,
      fromAddress: d.fromAddress ?? '', fromName: d.fromName ?? '' });
  }, [data.data]);

  if (data.error) return <InlineAlert tone="danger">{data.error}</InlineAlert>;
  const set = (change: Partial<typeof form>) => setForm((f) => ({ ...f, ...change }));
  const readOnly = !!data.data?.readOnly;

  async function save() {
    setBusy(true);
    try {
      data.setData(await request<MailSettings>('/mail/settings', { method: 'PUT', body: mailSettingsBody(form) }));
      notify.success(t('settings.saved'));
    } catch (e) {
      notify.error(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  async function test() {
    try {
      const sent = await request<MailMessage>('/mail/test', { method: 'POST', body: { to: to.trim() } });
      if (sent.status === 'sent') notify.success(t('settings.testSent', { to: to.trim() }));
      else notify.error(t('settings.testFailed', { error: sent.error ?? '' }));
    } catch (e) {
      notify.error(errorText(e));
    }
  }

  // While the settings load, the page is drawn as it will be: its fields as their ghosts, the mode's line coming.
  const mode = data.data?.mode;
  return (
    <Loading when={!data.data}>
      <Stack gap="section" data-testid="mail-settings">
        <PageHeader
          title={t('settings.title')}
          description={t('settings.description')}
          actions={
            <HStack gap="2">
              <HostSlot name="notify.mail.actions" />
              {logHref && (
                <Button asChild variant="secondary">
                  <AppLink href={logHref}>
                    <ScrollText />
                    {t('settings.log')}
                  </AppLink>
                </Button>
              )}
            </HStack>
          }
        />
        <InlineAlert tone={mode === 'off' || data.data?.disabledByServer ? 'warning' : 'info'}>
          <TextSlot width={t('settings.modeSmtp').length}>
            {data.data && t(`settings.${mailModeText(data.data)}`, { folder: data.data.pickupFolder ?? '' })}
          </TextSlot>
        </InlineAlert>
        <Panel title={t('settings.smtp')}>
          <Stack gap="4">
            {readOnly && <InlineAlert tone="info">{t('settings.readOnly')}</InlineAlert>}
            <SwitchField label={t('settings.enabled')} checked={form.enabled} disabled={readOnly} onCheckedChange={(c) => set({ enabled: c })} />
            <SimpleGrid columns={{ base: 1, md: 3 }} gap="3">
              <Field label={t('settings.host')}><Input value={form.host} readOnly={readOnly} onChange={(e) => set({ host: e.target.value })} dir="ltr" placeholder="smtp.example.com" /></Field>
              <Field label={t('settings.port')}><Input type="number" value={form.port} readOnly={readOnly} onChange={(e) => set({ port: e.target.value })} /></Field>
              <Field label={t('settings.security')}>
                <SelectField value={form.security} disabled={readOnly} onChange={(e) => set({ security: e.target.value })}
                  options={(['startTls', 'tls', 'none'] as const).map((x) => ({ value: x, label: t(`settings.securities.${x}`) }))} />
              </Field>
              <Field label={t('settings.username')}><Input value={form.username} readOnly={readOnly} onChange={(e) => set({ username: e.target.value })} dir="ltr" autoComplete="off" /></Field>
              <Field label={t('settings.password')} helperText={data.data?.hasPassword ? t('settings.passwordKept') : undefined}>
                <Input type="password" value={form.password} readOnly={readOnly} onChange={(e) => set({ password: e.target.value })} autoComplete="new-password" />
              </Field>
              <Stack justify="end">
                {data.data?.hasPassword && !readOnly && (
                  <CheckboxField label={t('settings.clearPassword')} checked={form.clearPassword} onCheckedChange={(c) => set({ clearPassword: c })} />
                )}
              </Stack>
              <Field label={t('settings.fromAddress')}><Input value={form.fromAddress} readOnly={readOnly} onChange={(e) => set({ fromAddress: e.target.value })} dir="ltr" placeholder="notices@example.com" /></Field>
              <Field label={t('settings.fromName')}><Input value={form.fromName} readOnly={readOnly} onChange={(e) => set({ fromName: e.target.value })} placeholder={product} /></Field>
            </SimpleGrid>
            {!readOnly && <HStack><Button onClick={save} loading={busy}>{t('settings.save')}</Button></HStack>}
          </Stack>
        </Panel>
        <Panel title={t('settings.test')} description={t('settings.testHelp')}>
          <HStack gap="2" align="end">
            <Field label={t('settings.testTo')} maxW="md"><Input value={to} onChange={(e) => setTo(e.target.value)} dir="ltr" placeholder="you@example.com" /></Field>
            <Button variant="secondary" onClick={test} disabled={!to.trim() || mode === 'off'}><Send />{t('settings.sendTest')}</Button>
          </HStack>
          {mode === 'off' && <Text textStyle="caption" color="fg.muted" mt="2">{t('settings.testOff')}</Text>}
        </Panel>
        {showNotices && <NoticeSettingsPanel />}
      </Stack>
    </Loading>
  );
}
