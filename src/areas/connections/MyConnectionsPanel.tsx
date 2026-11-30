import { useState } from 'react';
import { HStack, Stack, Text } from '@chakra-ui/react';
import { Button, DataTable, EMPTY_VALUE, errorText, notify, Panel, StatusPill, useApiQuery, useAreaRequest, useFormatters } from '@abpjs/ui';
import { useConnectionsTexts } from './texts';
import { goSignIn, redirectUriOf, type ConnectionAuthorizeAnswer, type PersonalConnection } from './types';

export interface MyConnectionsPanelProps {
  /** The host's sign-in page, where a provider sends the browser back (`ConnectionCallback`): `/connections/callback` by default. */
  callbackHref?: string;
}

/**
 * Your connected accounts: the outside systems where each person signs in with their own account, such as a design
 * tool's MCP server. What uses one for you uses yours, so it can do there only what you can. Shows nothing until an
 * admin adds one.
 */
export function MyConnectionsPanel({ callbackHref = '/connections/callback' }: MyConnectionsPanelProps) {
  const t = useConnectionsTexts();
  const fmt = useFormatters();
  const request = useAreaRequest('connections');
  const list = useApiQuery<PersonalConnection[]>('connections', '/mine');
  const [busy, setBusy] = useState<string | null>(null);
  if (!list.loading && (list.data ?? []).length === 0) return null;

  async function signIn(c: PersonalConnection) {
    setBusy(c.id);
    try {
      const { url } = await request<ConnectionAuthorizeAnswer>(`/${c.id}/mine/authorize`, { method: 'POST', body: { redirectUri: redirectUriOf(callbackHref) } });
      goSignIn(url);
    } catch (e) {
      notify.error(errorText(e));
      setBusy(null);
    }
  }

  async function signOut(c: PersonalConnection) {
    setBusy(c.id);
    try {
      await request(`/${c.id}/mine`, { method: 'DELETE' });
      notify.success(t('mine.signedOut', { name: c.name }));
      await list.reload();
    } catch (e) {
      notify.error(errorText(e));
    } finally {
      setBusy(null);
    }
  }

  return (
    <Panel title={t('mine.title')} description={t('mine.subtitle')} flush data-testid="my-connections">
      <DataTable<PersonalConnection>
        aria-label={t('mine.title')}
        rows={list.data}
        loading={list.loading}
        getRowId={(c) => c.id}
        size="sm"
        columns={[
          {
            id: 'name',
            header: t('mine.name'),
            cell: (c) => (
              <Stack gap="0.5">
                <Text fontWeight="medium">{c.name}</Text>
                <Text textStyle="caption" color="fg.muted">{c.typeName}</Text>
              </Stack>
            ),
          },
          {
            id: 'state',
            header: t('mine.state'),
            cell: (c) =>
              c.signedIn ? (
                <Stack gap="0.5">
                  <StatusPill tone="success">{t('mine.signedIn')}</StatusPill>
                  {c.account && <Text textStyle="caption" color="fg.muted" dir="ltr">{c.account}</Text>}
                </Stack>
              ) : (
                <StatusPill tone="neutral">{t('mine.notSignedIn')}</StatusPill>
              ),
          },
          { id: 'since', header: t('mine.since'), nowrap: true, cell: (c) => (c.connectedAt ? fmt.dateTime(c.connectedAt) : <Text color="fg.muted">{EMPTY_VALUE}</Text>) },
          {
            id: 'actions',
            header: '',
            cell: (c) => (
              <HStack justify="end">
                {c.signedIn ? (
                  <Button size="sm" variant="secondary" disabled={busy === c.id} onClick={() => void signOut(c)}>{t('mine.signOut')}</Button>
                ) : (
                  <Button size="sm" loading={busy === c.id} onClick={() => void signIn(c)}>{t('mine.signIn')}</Button>
                )}
              </HStack>
            ),
          },
        ]}
      />
    </Panel>
  );
}
