import { useCallback, useEffect, useRef, useState } from 'react';
import { errorText, useHost, type ApiQuery, type HostRequest } from '@abpjs/ui';
import { webhooksBase } from './types';

/**
 * The host's request at the site's webhooks or a scope's (`webhooksBase`): paths are relative to that base. The host's
 * request answers a step-up (a create, a new secret, or a change to the address, events or account) with its dialog.
 */
export function useWebhooksRequest(scope?: string | null): HostRequest {
  const host = useHost();
  const latest = useRef(host);
  latest.current = host;
  const base = webhooksBase(host.paths, scope);
  return useCallback(<T,>(path: string, init?: Parameters<HostRequest>[1]) => latest.current.request<T>(`${base}${path}`, init), [base]) as HostRequest;
}

/** GET a path under the webhooks' base, again when it changes; null waits. The answer to the latest call wins. */
export function useWebhooksQuery<T>(scope: string | null | undefined, path: string | null): ApiQuery<T> {
  const request = useWebhooksRequest(scope);
  const [data, setData] = useState<T | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(path != null);
  const seq = useRef(0);
  const reload = useCallback(async () => {
    if (path == null) return;
    const id = ++seq.current;
    setLoading(true);
    try {
      const result = await request<T>(path);
      if (id === seq.current) {
        setData(result);
        setError(null);
      }
    } catch (e) {
      if (id === seq.current) setError(errorText(e));
    } finally {
      if (id === seq.current) setLoading(false);
    }
  }, [path, request]);
  useEffect(() => {
    void reload();
  }, [reload]);
  return { data, error, loading, reload, setData };
}
