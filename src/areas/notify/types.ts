import type { components } from './api';

type Schemas = components['schemas'];

/** AbpNotify.HttpApi's types, as its OpenAPI document gives them (`api.d.ts`). */
export type MailSettings = Schemas['MailSettingsDto'];
export type MailSettingsInput = Schemas['MailSettingsInput'];
export type MailSummary = Schemas['MailLogSummaryDto'];
export type MailMessage = Schemas['MailLogDto'];
export type MailLogPage = Schemas['MailLogPageDto'];
export type NoticeSiteSettings = Schemas['NoticeSiteSettingsDto'];

/** A count the API may send as a number or a numeric string. */
export const num = (value: number | string | null | undefined): number =>
  typeof value === 'number' ? value : value == null || value === '' ? 0 : Number(value);

/** The mail log's page size. */
export const MAIL_LOG_PAGE = 50;

/** The mail log's query: a page of `MAIL_LOG_PAGE`, by status and text when given. */
export function mailLogQuery({ skip, status, q }: { skip: number; status?: string; q?: string }): string {
  const params = new URLSearchParams({ skip: String(Math.max(0, skip)), take: String(MAIL_LOG_PAGE) });
  if (status) params.set('status', status);
  if (q?.trim()) params.set('q', q.trim());
  return `/mail/log?${params}`;
}

/** What a save sends: the port a number (587 when blank), a password only when one was typed. */
export function mailSettingsBody(form: {
  enabled: boolean; host: string; port: string; security: string; username: string; password: string; clearPassword: boolean;
  fromAddress: string; fromName: string;
}): MailSettingsInput {
  return {
    enabled: form.enabled,
    host: form.host.trim() || null,
    port: Number(form.port) || 587,
    security: form.security,
    username: form.username.trim() || null,
    password: form.password || null,
    clearPassword: form.clearPassword,
    fromAddress: form.fromAddress.trim() || null,
    fromName: form.fromName.trim() || null,
  };
}

/** What the mode line says: the server switched off, else SMTP, a pickup folder, or off. */
export function mailModeText(settings: Pick<MailSettings, 'mode' | 'disabledByServer'>):
  'modeDisabledPickup' | 'modeDisabledOff' | 'modeSmtp' | 'modePickup' | 'modeOff' {
  if (settings.disabledByServer) return settings.mode === 'pickup' ? 'modeDisabledPickup' : 'modeDisabledOff';
  return settings.mode === 'smtp' ? 'modeSmtp' : settings.mode === 'pickup' ? 'modePickup' : 'modeOff';
}
