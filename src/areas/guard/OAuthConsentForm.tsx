import { useState } from 'react';
import { Box, Card, HStack, Stack, Text } from '@chakra-ui/react';
import { Button, Field, InlineAlert, Loading, SelectField, StatusPill, TextSlot, useApiQuery } from '@abpjs/ui';
import { useGuardNs } from './texts';
import type { OAuthClientDto } from './types';

export interface OAuthConsentFormProps {
  /** The app's authorization request as it reached the page, every parameter in order, passed back whole with the answer. */
  query: [string, string][];
  /**
   * The read-only scope's name (AbpGuard's `GuardNames.ReadScope`): an app that asks only for it may only read. AbpGuard's
   * own default, `api.read`, unless the host renamed it.
   */
  readScope?: string;
  /**
   * The anti-forgery cookie's name (AbpGuard's session cookies, `guard_csrf` by default): its value goes back in a form
   * field of the same name, which AbpGuard checks against the session, since a form can't carry a header.
   */
  csrfCookie?: string;
  /** Where the answer is posted: AbpGuard's authorization endpoint. */
  action?: string;
}

function readCookie(name: string): string {
  if (typeof document === 'undefined') return '';
  const found = document.cookie.split(/;\s*/).find((c) => c.startsWith(`${name}=`));
  return found ? decodeURIComponent(found.slice(name.length + 1)) : '';
}

/**
 * The consent page's form: an app asks the person signed in to let it act for them. They choose reading only, or
 * reading and changing things (never more than they may do themselves), and their answer goes back to the
 * authorization endpoint as a form, which sends them on to the app.
 */
export function OAuthConsentForm({ query, readScope = 'api.read', csrfCookie = 'guard_csrf', action = '/connect/authorize' }: OAuthConsentFormProps) {
  const t = useGuardNs('oauthConsent');
  const params = new URLSearchParams(query);
  const clientId = params.get('client_id') ?? '';
  const client = useApiQuery<OAuthClientDto>('guard', clientId ? `/oauth/clients/${encodeURIComponent(clientId)}` : null);
  const readOnly = (params.get('scope') ?? '').split(' ').includes(readScope);
  const [access, setAccess] = useState<'read' | 'write'>('read');
  const fields = [...params.entries()].filter(([name]) => name !== 'decision' && name !== 'access' && name !== csrfCookie);

  if (!clientId) return <InlineAlert tone="danger">{t('noApp')}</InlineAlert>;
  if (!client.loading && (client.error || !client.data)) return <InlineAlert tone="danger">{client.error ?? t('noApp')}</InlineAlert>;
  // While the app loads, the card is drawn as it will be, its name and addresses coming.
  const app = client.data;

  return (
    <Loading when={!app}>
      <Card.Root maxW="lg" w="full" data-testid="oauth-consent">
        <Card.Body>
          {/* The session's anti-forgery value goes in the form, which can't carry a header; read as it's sent. */}
          <form
            method="post"
            action={action}
            onSubmit={(e) => {
              (e.currentTarget.elements.namedItem(csrfCookie) as HTMLInputElement).value = readCookie(csrfCookie);
            }}
          >
            {fields.map(([name, value]) => (
              <input key={name} type="hidden" name={name} value={value} />
            ))}
            <input type="hidden" name="access" value={readOnly ? 'read' : access} />
            <input type="hidden" name={csrfCookie} defaultValue="" />
            <Stack gap="field">
              <Stack gap="1">
                <Text textStyle="lg" fontWeight="semibold">
                  <TextSlot width={t('title', { app: '' }).length + 10}>{app && t('title', { app: app.name })}</TextSlot>
                </Text>
                <HStack gap="2">
                  <StatusPill tone={app?.kind === 'registered' ? 'warning' : 'info'} dot={false}>
                    {app && t(app.kind === 'registered' ? 'registered' : 'madeByAdmins')}
                  </StatusPill>
                </HStack>
              </Stack>
              <Text color="fg.muted">{t('explain')}</Text>
              <Field label={t('accessLabel')} helperText={(readOnly ? 'read' : access) === 'write' ? t('writeHint') : t('readHint')}>
                <SelectField
                  value={readOnly ? 'read' : access}
                  disabled={readOnly}
                  onChange={(e) => setAccess(e.target.value === 'write' ? 'write' : 'read')}
                  options={[
                    { value: 'read', label: t('read') },
                    { value: 'write', label: t('write') },
                  ]}
                />
              </Field>
              {readOnly && (
                <Text textStyle="sm" color="fg.muted">
                  {t('askedRead')}
                </Text>
              )}
              <Box>
                <Text textStyle="sm" fontWeight="medium">
                  {t('sendsBack')}
                </Text>
                <Text textStyle="sm" color="fg.muted" dir="ltr" textAlign="start">
                  <TextSlot width={24}>{app?.redirectHosts.join(', ')}</TextSlot>
                </Text>
              </Box>
              <Text textStyle="sm" color="fg.muted">
                {t('takeBack')}
              </Text>
              <HStack justify="flex-end" gap="2">
                <Button type="submit" name="decision" value="deny" variant="secondary">
                  {t('deny')}
                </Button>
                <Button type="submit" name="decision" value="allow" variant="primary">
                  {t('allow')}
                </Button>
              </HStack>
            </Stack>
          </form>
        </Card.Body>
      </Card.Root>
    </Loading>
  );
}
