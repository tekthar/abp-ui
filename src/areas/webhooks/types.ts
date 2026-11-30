import type { components } from './api';

type Schemas = components['schemas'];

/** AbpWebhooks.HttpApi's types, as its OpenAPI document gives them (`api.d.ts`). */
export type Webhook = Schemas['WebhookDto'];
export type WebhookInput = Schemas['WebhookInput'];
export type NewWebhook = Schemas['NewWebhookDto'];
export type WebhookAccount = Schemas['WebhookAccountDto'];
export type WebhookDelivery = Schemas['WebhookDeliveryDto'];
export type WebhookDeliveryPage = Schemas['WebhookDeliveryPageDto'];
export type WebhookDeliveryDetail = Schemas['WebhookDeliveryDetailDto'];

/** A count the API may send as a number or a numeric string. */
export const num = (value: number | string | null | undefined): number =>
  typeof value === 'number' ? value : value == null || value === '' ? 0 : Number(value);

/**
 * Where a scope's webhooks are: the host's `paths['webhooks.scope']` with `{scope}` filled in (a host that serves them
 * under its own prefix, such as `/api/projects/{scope}/webhooks`), else the package's `{paths.webhooks}/scopes/{scope}`.
 * The site's are at `paths.webhooks`.
 */
export function webhooksBase(paths: Record<string, string>, scope?: string | null): string {
  const site = paths.webhooks;
  if (site === undefined && !(scope && paths['webhooks.scope'])) throw new Error('The host gives no path for "webhooks" (AbpHost.paths).');
  const trim = (p: string) => p.replace(/\/$/, '');
  if (!scope) return trim(site);
  const template = paths['webhooks.scope'] ?? `${trim(site)}/scopes/{scope}`;
  return trim(template.replace('{scope}', encodeURIComponent(scope)));
}

/** What a save sends: the name as written in `en` (the English one, or the only one given), the address trimmed. */
export function webhookBody(names: Record<string, string>, url: string, events: string[], actAs: string, enabled: boolean): WebhookInput {
  const name = names.en?.trim() || Object.values(names).find((v) => v.trim())?.trim() || '';
  return { name, names: name ? { ...names, en: name } : {}, url: url.trim(), events, actAs, enabled };
}

/** A delivery's payload, laid out to read; as sent when it isn't JSON. */
export function prettyPayload(payload: string): string {
  try {
    return JSON.stringify(JSON.parse(payload), null, 2);
  } catch {
    return payload;
  }
}
