import { useState } from 'react';
import { Box, CloseButton, Dialog, HStack, Input, Portal, Stack, Text } from '@chakra-ui/react';
import { Plus } from 'lucide-react';
import {
  Button,
  CheckboxField,
  DataTable,
  EmptyState,
  errorText,
  Field,
  FormDialog,
  HostSlot,
  InlineAlert,
  notify,
  Panel,
  SelectField,
  StatusPill,
  TranslatedInput,
  useApiAction,
  useConfirm,
  useFormatters,
  type StatusTone,
} from '@abpjs/ui';
import { useWebhooksQuery, useWebhooksRequest } from './request';
import { useWebhooksTexts } from './texts';
import {
  num,
  prettyPayload,
  webhookBody,
  type NewWebhook,
  type Webhook,
  type WebhookAccount,
  type WebhookDelivery,
  type WebhookDeliveryDetail,
  type WebhookDeliveryPage,
} from './types';

const TONES: Record<string, StatusTone> = { sent: 'success', queued: 'warning', failed: 'danger' };

export interface WebhooksScreenProps {
  /** A scope's webhooks (the host's key for it, as its routes take it); the site's without one. */
  scope?: string | null;
  /** Told after a change the server has taken (one made, changed, removed, or given a new secret). */
  onChanged?: () => void | Promise<void>;
}

/** An event's name: the host's words `eventNames.<event>`, else the event itself. */
function useEventName() {
  const t = useWebhooksTexts();
  return (event: string) => {
    const key = `eventNames.${event}`;
    const text = t(key);
    return text !== key ? text : event;
  };
}

/**
 * Outgoing webhooks (AbpWebhooks): the host's events sent to an outside address, signed with a secret shown once, and
 * read as a service account so a payload holds only what it may read. Deliveries are kept, tried again, and can be sent
 * again. The events and the accounts a webhook may act as come from the server. Making one, a new secret, and changing
 * its address, events or account take the host's step-up, which its request answers. The host's own buttons go in the
 * `webhooks.list.actions` slot.
 */
export function WebhooksScreen({ scope, onChanged }: WebhooksScreenProps) {
  const t = useWebhooksTexts();
  const eventName = useEventName();
  const fmt = useFormatters();
  const confirm = useConfirm();
  const request = useWebhooksRequest(scope);
  const list = useWebhooksQuery<Webhook[]>(scope, '');
  const [editing, setEditing] = useState<Webhook | 'new' | null>(null);
  const [secret, setSecret] = useState<NewWebhook | null>(null);
  const [watching, setWatching] = useState<Webhook | null>(null);

  async function changed() {
    await list.reload();
    await onChanged?.();
  }

  async function rotate(w: Webhook) {
    if (!(await confirm({ title: t('rotateTitle', { name: w.name }), description: t('rotateHint'), confirmLabel: t('rotate'), danger: true }))) return;
    try {
      setSecret(await request<NewWebhook>(`/${w.id}/secret`, { method: 'POST' }));
      await onChanged?.();
    } catch (e) {
      notify.error(errorText(e));
    }
  }

  async function remove(w: Webhook) {
    if (!(await confirm({ title: t('removeTitle', { name: w.name }), description: t('removeHint'), confirmLabel: t('remove'), danger: true }))) return;
    try {
      await request(`/${w.id}`, { method: 'DELETE' });
      await changed();
    } catch (e) {
      notify.error(errorText(e));
    }
  }

  return (
    <Panel
      title={t('title')}
      description={t('subtitle')}
      actions={
        <HStack gap="2">
          <HostSlot name="webhooks.list.actions" context={{ scope: scope ?? null }} />
          <Button size="sm" onClick={() => setEditing('new')}>{t('new')}</Button>
        </HStack>
      }
      flush
      data-testid="webhooks"
    >
      <InlineAlert tone="danger">{list.error}</InlineAlert>
      {/* Refused (a scope the person doesn't manage): only the reason, not a list that never arrives. */}
      {!list.error && (
        <DataTable<Webhook>
          aria-label={t('title')}
          rows={list.data}
          loading={list.loading}
          getRowId={(w) => w.id}
          empty={
            <EmptyState variant="page" size="md" illustration="queue" kind="first-use" title={t('empty.title')} description={t('empty.hint')}
              action={
                <Button size="sm" variant="primary" onClick={() => setEditing('new')}>
                  <Plus />
                  {t('empty.action')}
                </Button>
              } />
          }
          columns={[
            {
              id: 'name',
              header: t('name'),
              cell: (w) => (
                <Stack gap="0.5">
                  <Text fontWeight="medium">{w.name}</Text>
                  <Text textStyle="caption" color="fg.muted" dir="ltr" textAlign="start" wordBreak="break-all">{w.url}</Text>
                </Stack>
              ),
            },
            { id: 'events', header: t('events'), cell: (w) => <Text textStyle="sm">{w.events.map(eventName).join(', ')}</Text> },
            { id: 'actAs', header: t('actAs'), cell: (w) => w.actAsName },
            {
              id: 'state',
              header: t('state'),
              cell: (w) => (
                <Stack gap="0.5">
                  {!w.enabled ? <StatusPill tone="neutral">{t('off')}</StatusPill>
                    : num(w.failedLastDay) > 0 ? <StatusPill tone="danger">{t('failing', { count: num(w.failedLastDay) })}</StatusPill>
                    : num(w.queued) > 0 ? <StatusPill tone="warning">{t('queued', { count: num(w.queued) })}</StatusPill>
                    : <StatusPill tone="success">{t('on')}</StatusPill>}
                  <Text textStyle="caption" color="fg.muted">{w.lastSentAt ? t('lastSent', { when: fmt.dateTime(w.lastSentAt) }) : t('neverSent')}</Text>
                </Stack>
              ),
            },
            {
              id: 'actions',
              header: '',
              cell: (w) => (
                <HStack gap="1.5" justify="end" wrap="wrap">
                  <Button size="sm" variant="secondary" onClick={() => setWatching(w)}>{t('deliveries')}</Button>
                  <Button size="sm" variant="secondary" onClick={() => setEditing(w)}>{t('edit')}</Button>
                  <Button size="sm" variant="ghost" onClick={() => void rotate(w)}>{t('rotate')}</Button>
                  <Button size="sm" variant="ghost" onClick={() => void remove(w)}>{t('remove')}</Button>
                </HStack>
              ),
            },
          ]}
        />
      )}
      {editing && (
        <WebhookDialog
          scope={scope}
          webhook={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={(made) => {
            setEditing(null);
            if (made) setSecret(made);
            void changed();
          }}
        />
      )}
      {secret && <SecretDialog made={secret} onClose={() => setSecret(null)} />}
      {watching && (
        <DeliveriesDialog
          scope={scope}
          webhook={watching}
          onClose={() => {
            setWatching(null);
            void list.reload();
          }}
        />
      )}
    </Panel>
  );
}

function WebhookDialog({ scope, webhook, onClose, onSaved }: {
  scope?: string | null; webhook: Webhook | null; onClose: () => void; onSaved: (made: NewWebhook | null) => void;
}) {
  const t = useWebhooksTexts();
  const eventName = useEventName();
  const request = useWebhooksRequest(scope);
  const action = useApiAction();
  const events = useWebhooksQuery<string[]>(scope, '/events');
  const accounts = useWebhooksQuery<WebhookAccount[]>(scope, '/accounts');
  // By language, `en` the name as written: the English one, or the only one given.
  const [names, setNames] = useState<Record<string, string>>(() => (webhook ? { en: webhook.name, ...(webhook.names ?? {}) } : {}));
  const [url, setUrl] = useState(webhook?.url ?? '');
  const [picked, setPicked] = useState<string[] | null>(webhook?.events ?? null);
  const [actAs, setActAs] = useState(webhook?.actAs ?? '');
  const [enabled, setEnabled] = useState(webhook?.enabled ?? true);
  const offered = events.data ?? [];
  // A new webhook starts on the first event offered; one being changed keeps its own, even one no longer offered.
  const chosen = picked ?? offered.slice(0, 1);
  const shown = [...offered, ...chosen.filter((e) => !offered.includes(e))];
  const people = accounts.data ?? [];
  const account = actAs || people[0]?.id || '';

  async function save() {
    const body = webhookBody(names, url, chosen, account, enabled);
    if (webhook) {
      if ((await action.run(() => request<Webhook>(`/${webhook.id}`, { method: 'PUT', body }))) !== undefined) onSaved(null);
    } else {
      const made = await action.run(() => request<NewWebhook>('', { method: 'POST', body }));
      if (made) onSaved(made);
    }
  }

  return (
    <FormDialog open onOpenChange={(open) => !open && onClose()} title={webhook ? t('editTitle', { name: webhook.name }) : t('newTitle')}
      submitLabel={t('save')} onSubmit={save} busy={action.busy} error={action.error ?? events.error ?? accounts.error} size="lg">
      <Field label={t('name')}>
        <TranslatedInput value={names} onChange={setNames} aria-label={t('name')} autoFocus />
      </Field>
      <Field label={t('url')} helperText={t('urlHint')}>
        <Input value={url} dir="ltr" placeholder="https://example.com/webhooks" onChange={(e) => setUrl(e.target.value)} />
      </Field>
      {/* A group, not one Field: inside a Field every checkbox would share the field's id. */}
      <Stack gap="1.5" role="group" aria-labelledby="webhook-events" data-testid="webhook-events">
        <Text id="webhook-events" textStyle="sm" fontWeight="medium">{t('events')}</Text>
        {shown.map((e) => (
          <CheckboxField key={e} label={eventName(e)} checked={chosen.includes(e)}
            onCheckedChange={(c) => setPicked(c ? [...chosen, e] : chosen.filter((x) => x !== e))} />
        ))}
      </Stack>
      <Field label={t('actAs')} helperText={people.length ? t('actAsHint') : t('noAccounts')}>
        <SelectField value={account} onChange={(e) => setActAs(e.target.value)}
          options={people.map((a) => ({ value: a.id, label: `${a.displayName} (${a.username})` }))} />
      </Field>
      <CheckboxField label={t('enabled')} checked={enabled} onCheckedChange={setEnabled} />
    </FormDialog>
  );
}

/** The signing secret, shown once, with how a receiver checks a delivery. */
function SecretDialog({ made, onClose }: { made: NewWebhook; onClose: () => void }) {
  const t = useWebhooksTexts();
  async function copy() {
    try {
      await navigator.clipboard.writeText(made.secret);
      notify.success(t('copied'));
    } catch {
      notify.error(t('copyFailed'));
    }
  }
  return (
    <Dialog.Root open onOpenChange={(e) => !e.open && onClose()} size="lg" placement="center">
      <Portal>
        <Dialog.Backdrop />
        <Dialog.Positioner>
          <Dialog.Content data-testid="webhook-secret">
            <Dialog.Header><Dialog.Title>{t('secretTitle', { name: made.webhook.name })}</Dialog.Title></Dialog.Header>
            <Dialog.Body>
              <Stack gap="field">
                <InlineAlert tone="warning">{t('secretOnce')}</InlineAlert>
                <Box as="code" dir="ltr" textAlign="start" fontFamily="mono" fontSize="sm" bg="bg.muted" p="3" rounded="l2" wordBreak="break-all">{made.secret}</Box>
                <Text textStyle="sm" color="fg.muted">{t('howToCheck')}</Text>
                <HStack>
                  <Button onClick={() => void copy()}>{t('copy')}</Button>
                  <Button variant="secondary" onClick={onClose}>{t('done')}</Button>
                </HStack>
              </Stack>
            </Dialog.Body>
            <Dialog.CloseTrigger asChild><CloseButton size="sm" aria-label={t('close')} /></Dialog.CloseTrigger>
          </Dialog.Content>
        </Dialog.Positioner>
      </Portal>
    </Dialog.Root>
  );
}

/** A webhook's deliveries, newest first: each with how it went, its payload, and sending it again; and a ping. */
function DeliveriesDialog({ scope, webhook, onClose }: { scope?: string | null; webhook: Webhook; onClose: () => void }) {
  const t = useWebhooksTexts();
  const eventName = useEventName();
  const fmt = useFormatters();
  const request = useWebhooksRequest(scope);
  const base = `/${webhook.id}`;
  const page = useWebhooksQuery<WebhookDeliveryPage>(scope, `${base}/deliveries?take=50`);
  const [open, setOpen] = useState<WebhookDelivery | null>(null);
  const detail = useWebhooksQuery<WebhookDeliveryDetail>(scope, open ? `${base}/deliveries/${open.id}` : null);

  async function act(path: string) {
    try {
      await request(path, { method: 'POST' });
      notify.success(t('queuedToast'));
      setTimeout(() => void page.reload(), 1500);
    } catch (e) {
      notify.error(errorText(e));
    }
  }

  return (
    <Dialog.Root open onOpenChange={(e) => !e.open && onClose()} size="xl" placement="center" scrollBehavior="inside">
      <Portal>
        <Dialog.Backdrop />
        <Dialog.Positioner>
          <Dialog.Content data-testid="webhook-deliveries">
            <Dialog.Header><Dialog.Title>{t('deliveriesOf', { name: webhook.name })}</Dialog.Title></Dialog.Header>
            <Dialog.Body>
              <Stack gap="field">
                <HStack>
                  <Button size="sm" onClick={() => void act(`${base}/ping`)}>{t('ping')}</Button>
                  <Button size="sm" variant="secondary" onClick={() => void page.reload()}>{t('refresh')}</Button>
                </HStack>
                <InlineAlert tone="danger">{page.error}</InlineAlert>
                {!page.error && (
                  <DataTable<WebhookDelivery>
                    aria-label={t('deliveries')}
                    rows={page.data?.items}
                    loading={page.loading}
                    getRowId={(d) => d.id}
                    empty={t('noDeliveries')}
                    interactive
                    rowProps={(d) => ({ onClick: () => setOpen(d), cursor: 'pointer' })}
                    columns={[
                      { id: 'when', header: t('when'), nowrap: true, cell: (d) => fmt.dateTime(d.createdAt) },
                      { id: 'event', header: t('event'), cell: (d) => <Text>{eventName(d.event)}{d.subject ? ` · ${d.subject}` : ''}</Text> },
                      {
                        id: 'status',
                        header: t('state'),
                        cell: (d) => (
                          <Stack gap="0.5">
                            <StatusPill tone={TONES[d.status] ?? 'neutral'}>{t(`statuses.${d.status}`)}{d.lastStatusCode ? ` · ${d.lastStatusCode}` : ''}</StatusPill>
                            {d.lastError && <Text textStyle="caption" color="fg.error" lineClamp={2}>{d.lastError}</Text>}
                            {d.status === 'queued' && d.nextAttemptAt && <Text textStyle="caption" color="fg.muted">{t('nextTry', { when: fmt.dateTime(d.nextAttemptAt) })}</Text>}
                          </Stack>
                        ),
                      },
                      { id: 'attempts', header: t('attempts'), cell: (d) => num(d.attempts) },
                      {
                        id: 'again',
                        header: '',
                        cell: (d) => (
                          <Button size="xs" variant="ghost" onClick={(e) => { e.stopPropagation(); void act(`${base}/deliveries/${d.id}/redeliver`); }}>{t('redeliver')}</Button>
                        ),
                      },
                    ]}
                  />
                )}
                {open && (
                  <Box as="pre" dir="ltr" textAlign="start" fontFamily="mono" fontSize="xs" bg="bg.muted" p="3" rounded="l2" overflowX="auto" whiteSpace="pre-wrap" maxH="64">
                    {detail.data ? prettyPayload(detail.data.payload) : detail.error ?? '…'}
                  </Box>
                )}
              </Stack>
            </Dialog.Body>
            <Dialog.CloseTrigger asChild><CloseButton size="sm" aria-label={t('close')} /></Dialog.CloseTrigger>
          </Dialog.Content>
        </Dialog.Positioner>
      </Portal>
    </Dialog.Root>
  );
}
