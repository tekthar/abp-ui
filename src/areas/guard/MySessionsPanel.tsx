import { HStack, Stack, Text } from '@chakra-ui/react';
import { Button, DataTable, errorText, InlineAlert, notify, Panel, StatusPill, useApiQuery, useAreaRequest, useConfirm, useFormatters } from '@abpjs/ui';
import { useGuardNs } from './texts';
import type { AccountSessionDto, SessionsEndedDto } from './types';

/** A browser's name and system from its user agent, enough to recognise it ("Firefox · Windows"); the rest is noise. */
export function describeAgent(agent: string | null | undefined): string | null {
  if (!agent) return null;
  const browser = /Edg\//.test(agent) ? 'Edge' : /Firefox\//.test(agent) ? 'Firefox' : /Chrome\//.test(agent) ? 'Chrome' : /Safari\//.test(agent) ? 'Safari' : null;
  const system = /Windows/.test(agent) ? 'Windows' : /iPhone|iPad/.test(agent) ? 'iOS' : /Mac OS X/.test(agent) ? 'macOS' : /Android/.test(agent) ? 'Android' : /Linux/.test(agent) ? 'Linux' : null;
  return browser && system ? `${browser} · ${system}` : (browser ?? system ?? agent.slice(0, 60));
}

export interface MySessionsPanelProps {
  /**
   * Where the browser goes once the person ends this browser's own session, which signs them out: a full load, so
   * nothing of the session stays in the page. The site's root by default.
   */
  signedOutHref?: string;
}

/**
 * Where the person is signed in: browsers, the phone app and scripts, this one marked. Each can be ended, after asking,
 * or all but this one at once. Ending this browser's session is signing out.
 */
export function MySessionsPanel({ signedOutHref = '/' }: MySessionsPanelProps) {
  const t = useGuardNs('sessions');
  const fmt = useFormatters();
  const confirm = useConfirm();
  const request = useAreaRequest('guard');
  const sessions = useApiQuery<AccountSessionDto[]>('guard', '/me/sessions');
  const others = (sessions.data ?? []).filter((s) => !s.current).length;

  async function end(session: AccountSessionDto) {
    if (!(await confirm({ title: t('endTitle'), description: t('endHint'), confirmLabel: t('end'), danger: true }))) return;
    try {
      await request(`/me/sessions/${session.kind}/${encodeURIComponent(session.id)}`, { method: 'DELETE' });
      if (session.current && session.kind === 'browser') {
        window.location.assign(signedOutHref);
        return;
      }
      notify.success(t('ended'));
      await sessions.reload();
    } catch (e) {
      notify.error(errorText(e));
    }
  }

  async function everywhere() {
    if (!(await confirm({ title: t('everywhereTitle'), description: t('everywhereHint'), confirmLabel: t('everywhere'), danger: true }))) return;
    try {
      await request<SessionsEndedDto>('/me/sessions/everywhere', { method: 'POST' });
      notify.success(t('everywhereDone'));
      await sessions.reload();
    } catch (e) {
      notify.error(errorText(e));
    }
  }

  return (
    <Panel
      title={t('title')}
      description={t('hint')}
      actions={
        <Button size="sm" variant="secondary" disabled={others === 0} onClick={() => void everywhere()}>
          {t('everywhere')}
        </Button>
      }
      flush
      data-testid="my-sessions"
    >
      <InlineAlert tone="danger">{sessions.error}</InlineAlert>
      <DataTable
        aria-label={t('title')}
        rows={sessions.data}
        loading={sessions.loading}
        getRowId={(x) => `${x.kind}:${x.id}`}
        empty={t('empty')}
        columns={[
          {
            id: 'where',
            header: t('where'),
            cell: (x) => (
              <Stack gap="0.5">
                <HStack gap="2">
                  <Text fontWeight="medium">{x.kind === 'browser' ? (describeAgent(x.userAgent) ?? t('browser')) : t(x.kind === 'phone' ? 'phone' : 'script')}</Text>
                  {x.current && (
                    <StatusPill tone="success" dot={false}>
                      {t('this')}
                    </StatusPill>
                  )}
                </HStack>
                {x.ip && (
                  <Text textStyle="caption" color="fg.muted" dir="ltr" textAlign="start">
                    {t('from', { ip: x.ip })}
                  </Text>
                )}
              </Stack>
            ),
          },
          { id: 'since', header: t('since'), nowrap: true, cell: (x) => fmt.dateTime(x.createdAt) },
          { id: 'lastSeen', header: t('lastSeen'), nowrap: true, cell: (x) => (x.lastSeenAt ? fmt.dateTime(x.lastSeenAt) : '') },
          {
            id: 'end',
            header: '',
            cell: (x) => (
              <Button size="sm" variant="secondary" onClick={() => void end(x)}>
                {t('end')}
              </Button>
            ),
          },
        ]}
      />
    </Panel>
  );
}
