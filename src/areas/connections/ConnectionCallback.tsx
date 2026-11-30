import { useEffect, useRef, useState } from 'react';
import { Stack, Text } from '@chakra-ui/react';
import { AppLink, errorText, InlineAlert, Loading, PageHeader, TextSlot, useAreaRequest } from '@abpjs/ui';
import { useConnectionsTexts } from './texts';
import { RETURN_KEY, safeReturn } from './types';

export interface ConnectionCallbackProps {
  /** The address's query, where the provider put its answer: `window.location.search` by default. */
  search?: string;
  /** Where to go when no page was kept: `/` by default. */
  homeHref?: string;
  /** The connections page, linked when signing in fails. */
  listHref?: string;
}

/**
 * The host's sign-in page, where an outside provider sends the browser back after a connection signs in: the code and
 * state go to AbpConnections (`POST complete`), which only finishes a sign-in the same person started, and the person
 * goes back to the page they began on. Only an error stays on this page.
 */
export function ConnectionCallback({ search, homeHref = '/', listHref }: ConnectionCallbackProps) {
  const t = useConnectionsTexts();
  const request = useAreaRequest('connections');
  const [error, setError] = useState<string | null>(null);
  const sent = useRef(false);

  useEffect(() => {
    if (sent.current) return;
    sent.current = true;
    const params = new URLSearchParams(search ?? window.location.search);
    const code = params.get('code');
    const state = params.get('state');
    const refused = params.get('error_description') ?? params.get('error');
    let kept: string | null = null;
    try {
      kept = sessionStorage.getItem(RETURN_KEY);
      sessionStorage.removeItem(RETURN_KEY);
    } catch {
      // home, then
    }
    const target = safeReturn(kept, homeHref);
    const finish = refused || !code || !state
      ? Promise.reject(new Error(refused ?? t('noCode')))
      : request('/complete', { method: 'POST', body: { code, state } });
    finish.then(
      () => window.location.replace(target),
      (e) => setError(errorText(e)),
    );
  }, [search, homeHref, request, t]);

  return (
    <Stack gap="section" data-testid="connection-callback">
      <PageHeader title={t('callbackTitle')} />
      {error ? (
        <Stack gap="field">
          <InlineAlert tone="danger">{error}</InlineAlert>
          {listHref && (
            <Text>
              <AppLink href={listHref}>{t('backToConnections')}</AppLink>
            </Text>
          )}
        </Stack>
      ) : (
        // Signing in goes on to where the person began; only an error stays, so a line is coming while it works.
        <Loading when>
          <Text>
            <TextSlot width={32} />
          </Text>
        </Loading>
      )}
    </Stack>
  );
}
