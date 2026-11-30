import { useState } from 'react';
import { HStack, Stack, Text } from '@chakra-ui/react';
import { Button, CheckboxField, errorText, InlineAlert, notify, Panel, StatusPill, useApiQuery, useAreaRequest } from '@abpjs/ui';
import { useSenderName } from './SecondFactorParts';
import { useGuardNs } from './texts';
import type { SecondFactorSettingsDto } from './types';

/** A name as a label on its own ("Email"), where a sentence has it in lower case ("by email"). */
const capitalized = (name: string) => name.charAt(0).toLocaleUpperCase() + name.slice(1);

/**
 * For site admins: which ways a second step's code may be sent by, besides the authenticator app: email, and each
 * channel that reaches people one by one (SMS, WhatsApp, a chat, the phone app). One that isn't set up yet can be chosen;
 * nobody gets it until it is. Saving needs a step-up and goes in the security log. A host names its own channels in the
 * texts `secondFactor.sender.{method}`.
 */
export function SecondFactorMethodsPanel() {
  const t = useGuardNs('secondFactor.methods');
  const nameOf = useSenderName();
  const request = useAreaRequest('guard');
  const settings = useApiQuery<SecondFactorSettingsDto>('guard', '/security/second-factor');
  const [chosen, setChosen] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const saved = settings.data?.methods ?? [];
  const methods = chosen ?? saved;
  const changed = chosen !== null && (chosen.length !== saved.length || chosen.some((m) => !saved.includes(m)));

  async function save() {
    setBusy(true);
    setError(null);
    try {
      // In the order the site lists them, so codes are offered the same way every time.
      const ordered = (settings.data?.available ?? []).map((a) => a.method).filter((m) => methods.includes(m));
      await request<SecondFactorSettingsDto>('/security/second-factor', { method: 'PUT', body: { methods: ordered } });
      await settings.reload();
      setChosen(null);
      notify.success(t('saved'));
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Panel title={t('title')} description={t('hint')} data-testid="second-factor-methods">
      <Stack gap="field" maxW="2xl">
        <Stack gap="2">
          {(settings.data?.available ?? []).map((a) => (
            <HStack key={a.method} gap="3">
              <CheckboxField
                label={capitalized(nameOf({ method: a.method, name: a.name, to: '' }))}
                checked={methods.includes(a.method)}
                onCheckedChange={(on) => setChosen(on ? [...methods, a.method] : methods.filter((m) => m !== a.method))}
              />
              {!a.ready && <StatusPill dot={false}>{t('notSetUp')}</StatusPill>}
            </HStack>
          ))}
          {settings.data && methods.length === 0 && (
            <Text textStyle="body.sm" color="fg.muted">
              {t('none')}
            </Text>
          )}
        </Stack>
        <InlineAlert tone="danger">{error ?? settings.error}</InlineAlert>
        <HStack>
          <Button variant="primary" onClick={() => void save()} loading={busy} disabled={!changed}>
            {t('save')}
          </Button>
        </HStack>
      </Stack>
    </Panel>
  );
}
