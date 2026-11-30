import { useEffect, useRef, useState } from 'react';
import { Box, HStack, Input, Stack, Text } from '@chakra-ui/react';
import { Download, X } from 'lucide-react';
import {
  AddButton,
  Button,
  DataTable,
  EmptyState,
  Field,
  HostSlot,
  IconButton,
  InlineAlert,
  notify,
  PageHeader,
  Panel,
  SelectField,
  StatusPill,
  SwitchField,
  useApiAction,
  useApiQuery,
  useAreaRequest,
  useFormatters,
  useHost,
  type DataTableColumn,
} from '@abpjs/ui';
import { useClusterTexts } from './texts';
import type { BackupDownloadLink, BackupOverview, BackupRun } from './types';

export interface BackupsScreenProps {
  /** Told after a change the server has taken: the schedule saved, a backup asked for, one that finished. */
  onChanged?: () => void | Promise<void>;
}

const STATE_TONES: Record<string, 'success' | 'danger' | 'accent' | 'neutral'> = { done: 'success', failed: 'danger', running: 'accent', queued: 'neutral' };

/** How long after each answer the list is read again while a backup waits or runs. */
const POLL_MS = 3000;

/** A path set apart from the sentence around it (U+2068 … U+2069), so it keeps its order in right-to-left text. */
const isolate = (text: string) => `⁨${text}⁩`;

/**
 * The site's backups (AbpCluster.Backups): on or off, the times of day in the site's time zone, how long they're kept,
 * and where among the places the server names; one now; and the latest runs, with their logs. A backup holds the
 * database's keys, so this offers only the places the server's configuration names. Where the server allows it, a
 * finished backup's dump downloads through a link that works once; saving the schedule and asking for a link are the
 * sensitive actions, which a host's step-up answers through its request. The host's own links go in the
 * `cluster.backups.actions` slot.
 */
export function BackupsScreen({ onChanged }: BackupsScreenProps) {
  const t = useClusterTexts();
  const fmt = useFormatters();
  const request = useAreaRequest('backups');
  const host = useHost();
  // The package's root route: the base path itself, with no slash after it.
  const overview = useApiQuery<BackupOverview>('backups', '');
  const saving = useApiAction();
  const asking = useApiAction();
  const fetching = useApiAction();
  const [form, setForm] = useState({ enabled: true, times: ['02:00', '14:00'], keepDays: '7', destination: 'site' });
  const [open, setOpen] = useState<string | null>(null);
  const [fetchingId, setFetchingId] = useState<string | null>(null);

  const o = overview.data;
  useEffect(() => {
    if (o) setForm({ enabled: o.enabled, times: o.times.length > 0 ? o.times : ['02:00'], keepDays: String(Number(o.keepDays)), destination: o.destination });
  }, [o]);

  // While a backup waits or runs, the list follows it: read again a few seconds after each answer, and the host hears
  // when it's over.
  const working = Boolean(o?.runs.some((r) => r.state === 'queued' || r.state === 'running'));
  const { reload } = overview;
  useEffect(() => {
    if (!working) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const next = () => {
      timer = setTimeout(async () => {
        await reload();
        if (!stopped) next();
      }, POLL_MS);
    };
    next();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [working, reload]);
  const wasWorking = useRef(false);
  useEffect(() => {
    if (wasWorking.current && !working) void onChanged?.();
    wasWorking.current = working;
  }, [working, onChanged]);

  async function save() {
    const saved = await saving.run(() =>
      request<BackupOverview>('', {
        method: 'PUT',
        body: { enabled: form.enabled, times: form.times.filter((x) => x.trim()), keepDays: Number(form.keepDays), destination: form.destination },
      }),
    );
    if (saved) {
      overview.setData(saved);
      notify.success(t('saved'));
      await onChanged?.();
    }
  }

  async function backUpNow() {
    const run = await asking.run(() => request<BackupRun>('/runs', { method: 'POST' }));
    if (run) {
      await reload();
      await onChanged?.();
    }
  }

  /**
   * A backup's dump, where the server allows it: a link asked for (the host's step-up first, when it asks for one),
   * then followed by the browser, which sends the session with it and streams the file to disk under the server's
   * name. A dump can be gigabytes, so it's never held in the page. The link works once, for five minutes.
   */
  async function download(run: BackupRun) {
    setFetchingId(run.id);
    const link = await fetching.run(() => request<BackupDownloadLink>(`/runs/${run.id}/downloads`, { method: 'POST', body: {} }));
    setFetchingId(null);
    if (!link) return;
    const a = document.createElement('a');
    a.href = `${host.paths.backups.replace(/\/$/, '')}/downloads/${encodeURIComponent(link.token)}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  // The site's own storage in the page's language; another place by the label the server's configuration gives it.
  const label = (d: { key: string; label: string }) => (d.key === 'site' ? t('siteStorage') : d.label);
  const where = (key: string) => {
    const place = o?.destinations.find((d) => d.key === key);
    return place ? label(place) : key === 'site' ? t('siteStorage') : key;
  };
  const size = (bytes: number | string | null | undefined) => {
    if (bytes == null) return '';
    const b = Number(bytes);
    const [value, unit] = b >= 1e9 ? [b / 1e9, 'gigabyte'] : b >= 1e6 ? [b / 1e6, 'megabyte'] : [b / 1e3, 'kilobyte'];
    return fmt.number(value, { style: 'unit', unit, maximumFractionDigits: 1 });
  };
  const stateName = (state: string) => {
    const key = `states.${state}`;
    const text = t(key);
    return text !== key ? text : state;
  };

  const columns: DataTableColumn<BackupRun>[] = [
    { id: 'when', header: t('when'), nowrap: true, skeleton: 'date', cell: (r) => fmt.dateTime(r.startedAt ?? r.createdAt) },
    { id: 'trigger', header: t('trigger'), cell: (r) => (r.trigger === 'schedule' ? t('scheduled') : t('manual')) },
    {
      id: 'state',
      header: t('state'),
      skeleton: 'pill',
      cell: (r) => (
        <Stack gap="0.5" align="flex-start">
          <StatusPill tone={STATE_TONES[r.state] ?? 'neutral'}>{stateName(r.state)}</StatusPill>
          {r.deleted && (
            <Text textStyle="caption" color="fg.muted">
              {t('deleted')}
            </Text>
          )}
        </Stack>
      ),
    },
    {
      id: 'where',
      header: t('where'),
      cell: (r) => (
        <Stack gap="0">
          <Text>{where(r.destination)}</Text>
          {r.folder && (
            <Text textStyle="caption" color="fg.muted" fontFamily="mono" dir="ltr" textAlign="start">
              {r.folder}
            </Text>
          )}
        </Stack>
      ),
    },
    { id: 'size', header: t('size'), numeric: true, cell: (r) => size(r.databaseBytes) },
    {
      id: 'files',
      header: t('files'),
      numeric: true,
      cell: (r) =>
        r.files == null
          ? ''
          : Number(r.filesCopied ?? 0) > 0
            ? t('filesCopied', { files: fmt.number(Number(r.files)), copied: fmt.number(Number(r.filesCopied)) })
            : fmt.number(Number(r.files)),
    },
    {
      id: 'log',
      header: '',
      align: 'end',
      skeleton: 'none',
      cell: (r) => (
        <HStack gap="1" justify="flex-end">
          {o?.downloadAllowed && r.state === 'done' && !r.deleted && (
            <Button size="sm" variant="ghost" loading={fetchingId === r.id} disabled={fetchingId != null} onClick={() => void download(r)}>
              <Download /> {t('download')}
            </Button>
          )}
          <Button size="sm" variant="ghost" aria-expanded={open === r.id} onClick={() => setOpen(open === r.id ? null : r.id)}>
            {open === r.id ? t('hideLog') : t('log')}
          </Button>
        </HStack>
      ),
    },
  ];

  return (
    <Stack gap="section" data-testid="backups">
      <PageHeader title={t('title')} description={t('description')} actions={<HostSlot name="cluster.backups.actions" />} />
      <InlineAlert tone="danger">{overview.data ? null : overview.error}</InlineAlert>
      <InlineAlert tone="info">{t('keysHint')}</InlineAlert>

      <Panel title={t('schedule')} loading={!o && !overview.error} data-testid="backup-settings">
        <Stack gap="field" maxW="2xl">
          <SwitchField label={t('enabled')} checked={form.enabled} onCheckedChange={(c) => setForm({ ...form, enabled: c })} />
          <Field label={t('times')} helperText={t('timesHint', { zone: isolate(o?.timeZone ?? 'UTC') })}>
            <Stack gap="2">
              {form.times.map((time, i) => (
                <HStack key={i} gap="2">
                  <Input
                    type="time"
                    maxW="40"
                    dir="ltr"
                    value={time}
                    aria-label={t('timeN', { n: i + 1 })}
                    onChange={(e) => setForm({ ...form, times: form.times.map((x, j) => (j === i ? e.target.value : x)) })}
                  />
                  {form.times.length > 1 && (
                    <IconButton
                      remove
                      size="sm"
                      variant="ghost"
                      aria-label={t('removeTime', { time })}
                      onClick={() => setForm({ ...form, times: form.times.filter((_, j) => j !== i) })}
                    >
                      <X />
                    </IconButton>
                  )}
                </HStack>
              ))}
              <Box>
                <AddButton onClick={() => setForm({ ...form, times: [...form.times, '08:00'] })}>{t('addTime')}</AddButton>
              </Box>
            </Stack>
          </Field>
          <Field label={t('keepDays')} helperText={t('keepDaysHint')}>
            <Input type="number" min={1} max={365} maxW="32" value={form.keepDays} onChange={(e) => setForm({ ...form, keepDays: e.target.value })} />
          </Field>
          <Field label={t('destination')} helperText={t('destinationHint')}>
            <SelectField
              value={form.destination}
              onChange={(e) => setForm({ ...form, destination: e.target.value })}
              options={(o?.destinations ?? []).map((d) => ({ value: d.key, label: t('destinationOption', { label: label(d), where: isolate(d.where) }) }))}
            />
          </Field>
          {/* In the site's time zone, as the times above are. */}
          {o?.enabled && o.next && (
            <Text textStyle="caption" color="fg.muted">
              {t('next', { at: fmt.dateTime(o.next, { timeZone: o.timeZone, dateStyle: 'medium', timeStyle: 'short' }) })}
            </Text>
          )}
          <InlineAlert tone="danger">{saving.error}</InlineAlert>
          <HStack>
            <Button onClick={() => void save()} loading={saving.busy} disabled={!o}>
              {t('save')}
            </Button>
          </HStack>
        </Stack>
      </Panel>

      <Panel
        title={t('recent')}
        description={o?.downloadAllowed ? t('recentHintDownload') : t('recentHint')}
        flush
        data-testid="backup-runs"
        actions={
          <Button size="sm" variant="primary" onClick={() => void backUpNow()} loading={asking.busy} disabled={!o || working}>
            {working ? t('working') : t('now')}
          </Button>
        }
      >
        <InlineAlert tone="danger">{asking.error ?? fetching.error}</InlineAlert>
        <DataTable
          aria-label={t('recent')}
          columns={columns}
          rows={o?.runs}
          getRowId={(r) => r.id}
          empty={<EmptyState kind="first-use" size="sm" title={t('emptyTitle')} description={t('emptyHint')} />}
          renderSubRow={(r) =>
            open === r.id ? (
              <Stack gap="2">
                {r.error && <InlineAlert tone="danger">{r.error}</InlineAlert>}
                <Box as="pre" textStyle="caption" fontFamily="mono" whiteSpace="pre-wrap" dir="ltr" textAlign="start" bg="bg.subtle" p="3" rounded="l2">
                  {r.log || t('noLog')}
                </Box>
              </Stack>
            ) : null
          }
        />
      </Panel>
    </Stack>
  );
}

/** An address under the backups page, which has none: a header that says so, with the way back. */
export function BackupsNotFound({ href }: { href: string }) {
  const t = useClusterTexts();
  return <PageHeader breadcrumbs={[{ label: t('title'), href }]} title={t('notFound')} />;
}
