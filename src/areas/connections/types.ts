import type { components } from './api';

type Schemas = components['schemas'];

/** AbpConnections.HttpApi's types, as its OpenAPI document gives them (`api.d.ts`). */
export type Connection = Schemas['ConnectionView'];
export type ConnectionKind = Schemas['ConnectionKindView'];
export type ConnectionSetting = Schemas['ConnectionSetting'];
export type ConnectionChange = Schemas['ConnectionChange'];
export type ConnectionAuthorizeAnswer = Schemas['ConnectionAuthorizeAnswer'];
export type PersonalConnection = Schemas['PersonalConnectionView'];

/** A count the API may send as a number or a numeric string. */
export const num = (value: number | string | null | undefined): number =>
  typeof value === 'number' ? value : value == null || value === '' ? 0 : Number(value);

/** Where the sign-in page sends the person back to, once a sign-in finishes (session storage). */
export const RETURN_KEY = 'abp.connections.return';

/** The query a scope's connections take (`?scopeId=`); the site's take none. */
export const scopeQuery = (scopeId?: string | null): string => (scopeId ? `?scopeId=${encodeURIComponent(scopeId)}` : '');

/**
 * Keeps the page the person is on, then sends the browser to the provider. With no storage, the sign-in page sends the
 * person home instead.
 */
export function goSignIn(url: string): void {
  try {
    sessionStorage.setItem(RETURN_KEY, window.location.pathname + window.location.search);
  } catch {
    // the sign-in page goes home instead
  }
  window.location.assign(url);
}

/** The address the provider sends the browser back to: the host's sign-in page on this origin. */
export const redirectUriOf = (callbackHref: string): string => `${window.location.origin}${callbackHref}`;

/** A page on this site to go back to, from what was kept: a path only, never another origin. */
export function safeReturn(kept: string | null, home: string): string {
  return kept && kept.startsWith('/') && !kept.startsWith('//') && !kept.startsWith('/\\') ? kept : home;
}
