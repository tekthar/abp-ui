import { createContext, useCallback, useContext, useEffect, useInsertionEffect, useMemo, useRef, useState, type ComponentType, type ReactNode } from 'react';
import { errorText } from './errors';
import type { HostEventHandler, HostEvents } from './events';
import type { HostFile, HostRequest, HostRequestInit } from './request';

/** A scope as a host knows it: a project, an org unit. */
export interface HostScope {
  id: string;
  name: string;
  /** Its short code (a project's key), when the host has one. */
  code?: string;
  parentId?: string | null;
}

/** One of the site's languages, for names by language. */
export interface HostLanguage {
  code: string;
  /** Its name in itself ("العربية"). */
  name: string;
  /** Its name in English, shown beside `name` where they differ. */
  englishName?: string;
  direction?: 'ltr' | 'rtl';
}

/** A name someone already translated (a text of the host's, a setting's name): every language at once. */
export interface NameSuggestion {
  names: Record<string, string>;
  /** Where it comes from, as the host words it ("Status · FIN"). */
  source?: string;
}

/**
 * What a host gives the screens (ADR 0109 amendment): how to call its server, where each package's API is, how to
 * move, what the person may do, its scopes and people, its languages, its words for any text, and the slots it fills.
 */
export interface AbpHost {
  /** The host's request: same origin, its session, anti-forgery header, sign-in and step-up (`createHostRequest`). */
  request: HostRequest;
  /** The host's reader for server-sent events (`createHostEvents`); without it, a live screen asks again every few seconds. */
  events?: HostEvents;
  /** The person signed in: their account's id, for "you" and for what's theirs. */
  me?: { accountId: string };
  /** Each package's base path on this host: `{ ai: '/api/platform/ai', guard: '/api/guard', agent: '/api/agent' }`. */
  paths: Record<string, string>;
  /** Go to an address in the host's router. */
  navigate?: (href: string) => void;
  /** Whether the person may: a right in the package's own terms (`ai.scope.admin`), for one scope when given. */
  can?: (right: string, scopeId?: string) => boolean;
  /** The host's scopes, for pickers and for naming the ids a screen shows. */
  scopes?: {
    search: (text: string) => Promise<HostScope[]>;
    name?: (ids: string[]) => Promise<Record<string, string>>;
  };
  /** People's names for rows that carry only an id. */
  names?: (accountIds: string[]) => Promise<Record<string, string>>;
  /** The site's languages, the first the default. */
  languages?: HostLanguage[];
  /** Names already translated that start with what's typed, so a name is translated the same way everywhere. */
  suggestNames?: (text: string, signal: AbortSignal) => Promise<NameSuggestion[]>;
  /** The host's words for any area's text, by area then language then key: `{ ai: { en: { 'models.title': 'AI models' } } }`. */
  texts?: Record<string, Record<string, Record<string, string>>>;
  /**
   * Whether `AbpProvider` draws the step-up dialog (on `paths.guard`), which `createHostRequest` asks by default. On
   * when the host gives `paths.guard`; false for a host that has its own dialog.
   */
  stepUpDialog?: boolean;
  /** What the host draws in a screen's named places (`guard.account.panels`, `guard.directory.panel`). */
  slots?: Record<string, ComponentType<Record<string, unknown>>>;
  /**
   * pdf.js, for a PDF the documents viewer draws itself: the host's own `import('pdfjs-dist')`, so a host without it still
   * builds (the viewer then shows the browser's own PDF viewer). Its worker: `workerSrc` (an address the host serves it
   * at), else `loadWorker` (the worker's module, run on the page: slower, no setup).
   */
  pdf?: HostPdf;
}

/** pdf.js as the host gives it (`AbpHost.pdf`). */
export interface HostPdf {
  load: () => Promise<unknown>;
  workerSrc?: string;
  loadWorker?: () => Promise<unknown>;
}

const HostContext = createContext<AbpHost | null>(null);

export function HostProvider({ value, children }: { value?: AbpHost; children: ReactNode }) {
  return <HostContext.Provider value={value ?? null}>{children}</HostContext.Provider>;
}

/** The host, for a screen that needs it; a screen rendered without one says so. */
export function useHost(): AbpHost {
  const host = useContext(HostContext);
  if (!host) throw new Error('A screen needs AbpProvider with a host (ADR 0109).');
  return host;
}

/** The host when there is one: for parts that also work without (a slot that draws nothing). */
export function useOptionalHost(): AbpHost | null {
  return useContext(HostContext);
}

/**
 * The host as it is now, for callbacks that must not change with it: a host built afresh on each render (an object
 * literal, no `useMemo`) would otherwise make every query ask again on every render, a tab switch included.
 */
function useLatest<T>(value: T): { readonly current: T } {
  const ref = useRef(value);
  useInsertionEffect(() => {
    ref.current = value;
  });
  return ref;
}

/**
 * A package's calls on this host: its base path in front of each path. The same function while the area's path stays
 * the same, whatever the host object is; each call goes through the host's current `request`.
 */
export function useAreaRequest(area: string): HostRequest {
  const host = useHost();
  const latest = useLatest(host);
  const base = host.paths[area];
  if (base === undefined) throw new Error(`The host gives no path for "${area}" (AbpHost.paths).`);
  return useCallback(<T,>(path: string, init?: HostRequestInit) => latest.current.request<T>(`${base.replace(/\/$/, '')}${path}`, init), [latest, base]) as HostRequest;
}

export interface ApiQuery<T> {
  data: T | undefined;
  error: string | null;
  loading: boolean;
  reload: () => Promise<void>;
  setData: (value: T) => void;
}

/** GET a package's path on this host, again when the path changes; null waits. The answer to the latest call wins. */
export function useApiQuery<T>(area: string, path: string | null): ApiQuery<T> {
  const request = useAreaRequest(area);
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

/** An action's busy state and error: `run` gives what the action returns, or undefined when it failed. */
export function useApiAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = useCallback(async <R,>(fn: () => Promise<R>): Promise<R | undefined> => {
    setBusy(true);
    setError(null);
    try {
      return await fn();
    } catch (e) {
      setError(errorText(e));
      return undefined;
    } finally {
      setBusy(false);
    }
  }, []);
  return { busy, error, setError, run };
}

/** A file a package's path answers with, saved in the browser under the name the server gives (or the fallback). */
export function useApiDownload(area: string) {
  const request = useAreaRequest(area);
  return useCallback(async (path: string, init: HostRequestInit = {}, fallbackName = 'download') => {
    const file = await request<HostFile>(path, { ...init, as: 'file' });
    const url = URL.createObjectURL(file.blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = file.name ?? fallbackName;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 0);
    return file;
  }, [request]);
}

/**
 * A package's stream of server-sent events on this host, or null when the host reads none (the screen then asks again
 * every few seconds). Resolves with the last event's id, for resuming.
 */
export function useAreaEvents(area: string): ((path: string, onEvent: HostEventHandler, options?: { lastEventId?: string | null; signal?: AbortSignal }) => Promise<string | null>) | null {
  const host = useHost();
  const latest = useLatest(host);
  const base = host.paths[area];
  const has = Boolean(host.events);
  return useMemo(() => {
    if (!has || base === undefined) return null;
    return (path: string, onEvent: HostEventHandler, options?: { lastEventId?: string | null; signal?: AbortSignal }) =>
      latest.current.events!(`${base.replace(/\/$/, '')}${path}`, onEvent, options);
  }, [has, latest, base]);
}

/** The person signed in, when the host says. */
export function useMe(): { accountId: string } | null {
  return useOptionalHost()?.me ?? null;
}

/** Go somewhere in the host's router (a link is `AppLink`). */
export function useNavigate(): (href: string) => void {
  const host = useHost();
  return useCallback((href: string) => (host.navigate ? host.navigate(href) : window.location.assign(href)), [host]);
}

/** Whether the person may: false when the host says nothing (the server decides anyway). */
export function useCan(): (right: string, scopeId?: string) => boolean {
  const host = useOptionalHost();
  return useCallback((right: string, scopeId?: string) => host?.can?.(right, scopeId) ?? false, [host]);
}

/** The site's languages, or none. */
export function useHostLanguages(): HostLanguage[] {
  return useOptionalHost()?.languages ?? [];
}

/**
 * Names for ids a screen shows (people, scopes): those the server named already stay; the host names the rest, once
 * per set of ids.
 */
export function useNames(kind: 'people' | 'scopes', ids: readonly string[]): Record<string, string> {
  const host = useOptionalHost();
  const latest = useLatest(host);
  const can = Boolean(kind === 'people' ? host?.names : host?.scopes?.name);
  const [names, setNames] = useState<Record<string, string>>({});
  const key = useMemo(() => [...new Set(ids)].sort().join(','), [ids]);
  useEffect(() => {
    const wanted = key ? key.split(',') : [];
    const h = latest.current;
    const resolve = kind === 'people' ? h?.names : h?.scopes?.name;
    if (!resolve || wanted.length === 0) return;
    let alive = true;
    resolve(wanted).then((found) => alive && setNames(found), () => undefined);
    return () => {
      alive = false;
    };
  }, [can, latest, kind, key]);
  return names;
}

/** What the host draws in a screen's named place, given the screen's context; nothing when the host fills none. */
export function HostSlot({ name, context }: { name: string; context?: Record<string, unknown> }) {
  const Filled = useOptionalHost()?.slots?.[name];
  return Filled ? <Filled {...context} /> : null;
}
