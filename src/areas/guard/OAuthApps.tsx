import { useState, type FormEvent } from 'react';
import { Box, CloseButton, Dialog, HStack, Input, Portal, Stack, Text, Textarea } from '@chakra-ui/react';
import {
  Button,
  DataTable,
  errorText,
  Field,
  InlineAlert,
  notify,
  Panel,
  StatusPill,
  SwitchField,
  useAbpLabels,
  useApiAction,
  useApiQuery,
  useAreaRequest,
  useConfirm,
  useFormatters,
} from '@abpjs/ui';
import { useGuardNs } from './texts';
import type { NewOAuthAppDto, OAuthAppDto, OAuthGrantDto } from './types';

/** The apps the person has allowed to act for them: which, with what access, since when, last used; each can be taken back. */
export function MyAppsPanel() {
  const t = useGuardNs('oauthApps');
  const fmt = useFormatters();
  const confirm = useConfirm();
  const request = useAreaRequest('guard');
  const grants = useApiQuery<OAuthGrantDto[]>('guard', '/me/apps');

  async function revoke(grant: OAuthGrantDto) {
    if (!(await confirm({ title: t('revokeTitle', { app: grant.appName }), description: t('revokeHint'), confirmLabel: t('revoke'), danger: true }))) return;
    try {
      await request(`/me/apps/${encodeURIComponent(grant.id)}`, { method: 'DELETE' });
      notify.success(t('revoked'));
      await grants.reload();
    } catch (e) {
      notify.error(errorText(e));
    }
  }

  return (
    <Panel title={t('mineTitle')} description={t('mineHint')} flush data-testid="my-apps">
      <InlineAlert tone="danger">{grants.error}</InlineAlert>
      <DataTable
        aria-label={t('mineTitle')}
        rows={grants.data}
        loading={grants.loading}
        getRowId={(x) => x.id}
        empty={t('mineEmpty')}
        columns={[
          { id: 'app', header: t('app'), cell: (x) => <Text fontWeight="medium">{x.appName}</Text> },
          { id: 'access', header: t('access'), cell: (x) => <StatusPill tone={x.access === 'write' ? 'warning' : 'info'}>{t(x.access === 'write' ? 'write' : 'read')}</StatusPill> },
          { id: 'since', header: t('since'), nowrap: true, cell: (x) => (x.grantedAt ? fmt.dateTime(x.grantedAt) : '') },
          // When the app last got a token with this permission: signing in or refreshing (AbpGuard 0.10.0).
          {
            id: 'used',
            header: t('lastUsed'),
            nowrap: true,
            cell: (x) =>
              x.lastUsedAt ? (
                fmt.dateTime(x.lastUsedAt)
              ) : (
                <Text as="span" color="fg.muted">
                  {t('never')}
                </Text>
              ),
          },
          {
            id: 'revoke',
            header: '',
            cell: (x) => (
              <Button size="sm" variant="secondary" onClick={() => void revoke(x)}>
                {t('revoke')}
              </Button>
            ),
          },
        ]}
      />
    </Panel>
  );
}

/**
 * Apps on this site, for site admins: MCP clients that registered themselves, and apps made here for other systems;
 * making one asks for the password again, and a confidential one's secret is shown once. Removing one ends everyone's
 * permission for it.
 */
export function AdminAppsPanel() {
  const t = useGuardNs('oauthApps');
  const confirm = useConfirm();
  const request = useAreaRequest('guard');
  const apps = useApiQuery<OAuthAppDto[]>('guard', '/oauth/apps');
  const [creating, setCreating] = useState(false);

  async function remove(app: OAuthAppDto) {
    if (!(await confirm({ title: t('removeTitle', { app: app.name }), description: t('removeHint'), confirmLabel: t('remove'), danger: true }))) return;
    try {
      await request(`/oauth/apps/${encodeURIComponent(app.clientId)}`, { method: 'DELETE' });
      notify.success(t('removed'));
      await apps.reload();
    } catch (e) {
      notify.error(errorText(e));
    }
  }

  return (
    <Panel
      title={t('adminTitle')}
      description={t('adminHint')}
      actions={
        <Button size="sm" variant="primary" onClick={() => setCreating(true)}>
          {t('new')}
        </Button>
      }
      flush
      data-testid="oauth-apps"
    >
      <InlineAlert tone="danger">{apps.error}</InlineAlert>
      <DataTable
        aria-label={t('adminTitle')}
        rows={apps.data}
        loading={apps.loading}
        getRowId={(x) => x.clientId}
        empty={t('adminEmpty')}
        columns={[
          {
            id: 'app',
            header: t('app'),
            cell: (x) => (
              <Stack gap="0.5">
                <Text fontWeight="medium">{x.name}</Text>
                <Text textStyle="caption" color="fg.muted" fontFamily="mono" dir="ltr" textAlign="start">
                  {x.clientId}
                </Text>
              </Stack>
            ),
          },
          {
            id: 'kind',
            header: t('kind'),
            cell: (x) => (
              <HStack gap="1">
                <StatusPill tone={x.kind === 'registered' ? 'warning' : 'info'} dot={false}>
                  {t(x.kind === 'registered' ? 'registered' : 'made')}
                </StatusPill>
                {x.confidential && (
                  <StatusPill tone="neutral" dot={false}>
                    {t('confidential')}
                  </StatusPill>
                )}
              </HStack>
            ),
          },
          {
            id: 'back',
            header: t('sendsBack'),
            cell: (x) => (
              <Text textStyle="sm" fontFamily="mono" dir="ltr" textAlign="start">
                {x.redirectUris.join(', ')}
              </Text>
            ),
          },
          { id: 'people', header: t('people'), cell: (x) => x.people },
          {
            id: 'remove',
            header: '',
            cell: (x) => (
              <Button size="sm" variant="secondary" onClick={() => void remove(x)}>
                {t('remove')}
              </Button>
            ),
          },
        ]}
      />
      {creating && <NewAppDialog onClose={() => setCreating(false)} onCreated={() => void apps.reload()} />}
    </Panel>
  );
}

function NewAppDialog({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
  const t = useGuardNs('oauthApps');
  const labels = useAbpLabels();
  const request = useAreaRequest('guard');
  const action = useApiAction();
  const [name, setName] = useState('');
  const [uris, setUris] = useState('');
  const [confidential, setConfidential] = useState(true);
  const [made, setMade] = useState<NewOAuthAppDto | null>(null);

  async function create(e: FormEvent) {
    e.preventDefault();
    const result = await action.run(() =>
      request<NewOAuthAppDto>('/oauth/apps', {
        method: 'POST',
        body: { name: name.trim(), redirectUris: uris.split('\n').map((u) => u.trim()).filter(Boolean), confidential },
      }),
    );
    if (result) {
      setMade(result);
      onCreated();
    }
  }

  return (
    <Dialog.Root open onOpenChange={(e) => !e.open && onClose()} size="lg" placement="center">
      <Portal>
        <Dialog.Backdrop />
        <Dialog.Positioner>
          <Dialog.Content data-testid="new-oauth-app">
            <Dialog.Header>
              <Dialog.Title>{made ? t('madeTitle', { app: made.app.name }) : t('newTitle')}</Dialog.Title>
            </Dialog.Header>
            <Dialog.Body>
              {made ? (
                <Stack gap="field">
                  <Field label={t('clientId')}>
                    <Box as="code" fontFamily="mono" dir="ltr" textAlign="start">
                      {made.app.clientId}
                    </Box>
                  </Field>
                  {made.secret && (
                    <>
                      <InlineAlert tone="warning">{t('secretOnce')}</InlineAlert>
                      <Box as="code" data-testid="oauth-secret" fontFamily="mono" fontSize="sm" bg="bg.muted" p="3" rounded="l2" wordBreak="break-all" dir="ltr" textAlign="start">
                        {made.secret}
                      </Box>
                    </>
                  )}
                  <HStack>
                    <Button variant="primary" onClick={onClose}>
                      {t('done')}
                    </Button>
                  </HStack>
                </Stack>
              ) : (
                <form id="new-oauth-app-form" onSubmit={(e) => void create(e)}>
                  <Stack gap="field">
                    <Field label={t('name')}>
                      <Input value={name} maxLength={100} onChange={(e) => setName(e.target.value)} autoFocus />
                    </Field>
                    <Field label={t('redirects')} helperText={t('redirectsHint')}>
                      <Textarea value={uris} rows={3} dir="ltr" onChange={(e) => setUris(e.target.value)} placeholder="https://app.example/callback" />
                    </Field>
                    <SwitchField label={t('confidentialLong')} checked={confidential} onCheckedChange={setConfidential} />
                    <InlineAlert tone="danger">{action.error}</InlineAlert>
                  </Stack>
                </form>
              )}
            </Dialog.Body>
            {!made && (
              <Dialog.Footer>
                <HStack>
                  <Button variant="cancel" onClick={onClose} disabled={action.busy}>
                    {labels.cancel}
                  </Button>
                  <Button type="submit" variant="primary" form="new-oauth-app-form" loading={action.busy} disabled={!name.trim() || !uris.trim()}>
                    {t('create')}
                  </Button>
                </HStack>
              </Dialog.Footer>
            )}
            <Dialog.CloseTrigger asChild>
              <CloseButton size="sm" aria-label={labels.close} />
            </Dialog.CloseTrigger>
          </Dialog.Content>
        </Dialog.Positioner>
      </Portal>
    </Dialog.Root>
  );
}
