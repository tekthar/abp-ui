import { useState } from 'react';
import { HStack, Input, SimpleGrid } from '@chakra-ui/react';
import { Button, Field, InlineAlert, notify, Panel, useApiAction, useApiQuery, useAreaRequest } from '@abpjs/ui';
import { useNotifyTexts } from './texts';
import { num, type NoticeSiteSettings } from './types';

/**
 * How the site mails notices: after a mail to someone, how long what follows gathers into one mail; and how many mails
 * a person gets an hour before the rest wait for their digest.
 */
export function NoticeSettingsPanel() {
  const state = useApiQuery<NoticeSiteSettings>('notify', '/settings');
  const [version, setVersion] = useState(0);
  return (
    <>
      <InlineAlert tone="danger">{state.error}</InlineAlert>
      {state.data && (
        <Editor
          key={version}
          settings={state.data}
          onSaved={(next) => {
            state.setData(next);
            setVersion((v) => v + 1);
          }}
        />
      )}
    </>
  );
}

function Editor({ settings, onSaved }: { settings: NoticeSiteSettings; onSaved: (s: NoticeSiteSettings) => void }) {
  const t = useNotifyTexts();
  const request = useAreaRequest('notify');
  const action = useApiAction();
  const [seconds, setSeconds] = useState(String(num(settings.windowSeconds)));
  const [perHour, setPerHour] = useState(String(num(settings.mailsPerHour)));
  const changed = Number(seconds) !== num(settings.windowSeconds) || Number(perHour) !== num(settings.mailsPerHour);

  async function save() {
    const saved = await action.run(() =>
      request<NoticeSiteSettings>('/settings', { method: 'PUT', body: { windowSeconds: Math.round(Number(seconds)), mailsPerHour: Number(perHour) } }));
    if (saved) {
      onSaved(saved);
      notify.success(t('settings.notices.saved'));
    }
  }

  return (
    <Panel title={t('settings.notices.title')} description={t('settings.notices.hint')} data-testid="notice-settings">
      <InlineAlert tone="danger">{action.error}</InlineAlert>
      <SimpleGrid columns={{ base: 1, md: 2 }} gap="3">
        <Field label={t('settings.notices.window')} helperText={t('settings.notices.windowHint')}>
          <Input type="number" min={0} max={3600} value={seconds} onChange={(e) => setSeconds(e.target.value)} />
        </Field>
        <Field label={t('settings.notices.perHour')} helperText={t('settings.notices.perHourHint')}>
          <Input type="number" min={1} max={1000} value={perHour} onChange={(e) => setPerHour(e.target.value)} />
        </Field>
      </SimpleGrid>
      <HStack mt="3">
        <Button onClick={() => void save()} loading={action.busy} disabled={!changed}>{t('settings.notices.save')}</Button>
      </HStack>
    </Panel>
  );
}
