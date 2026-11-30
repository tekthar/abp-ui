import { useCallback, useEffect, useId, useState } from 'react';
import { HStack, Input, Stack, Text } from '@chakra-ui/react';
import {
  AbpApiError,
  Button,
  DataTable,
  errorText,
  InlineAlert,
  notify,
  Panel,
  RecordKey,
  StatusPill,
  useAreaRequest,
  useConfirm,
  useFormatters,
  type DataTableColumn,
} from '@abpjs/ui';
import { usePrivacyLabels } from './privacyLabels';
import { useGuardNs } from './texts';
import type { RetentionDto, RetentionRuleDto } from './types';

/*
 * Retention: how long each store keeps what it holds about people. A site admin sets the periods and confirms them
 * once; until then nothing is removed (an upgraded site), while a new site starts with the defaults. Saving and
 * sweeping ask for the password again (the host's step-up).
 */

/** The owners whose rules come first by default: AbpGuard's own. */
const FIRST_OWNERS = ['guard'];

/** A sweep's count for a rule that failed. */
const FAILED = -1;

const DAY: Intl.DateTimeFormatOptions = { dateStyle: 'medium' };

/** What's typed for each rule changed here: its days as typed, or null to go back to its default. */
type Edits = Record<string, string | null>;

/**
 * What a rule's edit changes: nothing (undefined), back to its default (null), a new period, or 'invalid' while what's
 * typed isn't a whole number of days within its bounds.
 */
function changeOf(rule: RetentionRuleDto, edit: string | null | undefined): number | null | undefined | 'invalid' {
  if (edit === undefined) return undefined;
  if (edit === null) return rule.isDefault ? undefined : null;
  const text = edit.trim();
  if (!/^\d+$/.test(text)) return 'invalid';
  const days = Number(text);
  if (days < Number(rule.minDays) || days > Number(rule.maxDays)) return 'invalid';
  return days === Number(rule.days) ? undefined : days;
}

/** The days a rule's input shows: what's typed, its default once reset, else the period it has. */
function shownDays(rule: RetentionRuleDto, edit: string | null | undefined): string {
  if (edit === undefined) return String(rule.days);
  return edit === null ? String(rule.defaultDays) : edit;
}

interface Answer {
  data: RetentionDto | undefined;
  error: string | null;
  off: boolean;
}

/**
 * The periods and their sweeps, asked again on `reload`. A site that turned the feature off answers 404: `off`, and the
 * section isn't shown. What was here stays while it's asked again.
 */
function useRetention() {
  const request = useAreaRequest('guard');
  const [answer, setAnswer] = useState<Answer>({ data: undefined, error: null, off: false });
  const [asked, setAsked] = useState(0);

  useEffect(() => {
    let current = true;
    request<RetentionDto>('/privacy/retention').then(
      (data) => {
        if (current) setAnswer({ data, error: null, off: false });
      },
      (e: unknown) => {
        if (current) setAnswer((a) => ({ data: a.data, error: errorText(e), off: e instanceof AbpApiError && e.status === 404 }));
      },
    );
    return () => {
      current = false;
    };
  }, [request, asked]);

  const setData = useCallback((data: RetentionDto) => setAnswer({ data, error: null, off: false }), []);
  const reload = useCallback(() => setAsked((n) => n + 1), []);
  return { ...answer, setData, reload };
}

export interface RetentionPanelProps {
  /**
   * The owners whose rules come first, in this order: AbpGuard's (`guard`), then the host's own modules. The others (a
   * plugin's) follow by name. `['guard']` by default.
   */
  owners?: string[];
  /**
   * The host's names for owners, by key (its plugins', in the reader's language), over the area's words
   * (`privacy.owners.{owner}`); an owner named by neither shows its key.
   */
  ownerNames?: Record<string, string>;
}

/**
 * Retention, for site admins: each rule by its owner (a module or a plugin), with its period (within the bounds its
 * owner gives), whether it follows the default, and its last sweep. Saved together; "Sweep now" removes what's older
 * than the saved periods at once, instead of waiting for the daily sweep. Draws nothing on a site that turned it off.
 */
export function RetentionPanel({ owners: first = FIRST_OWNERS, ownerNames }: RetentionPanelProps) {
  const t = useGuardNs('retention');
  const l = usePrivacyLabels();
  const fmt = useFormatters();
  const confirmDialog = useConfirm();
  const request = useAreaRequest('guard');
  const inputIds = useId();
  const retention = useRetention();
  const [edits, setEdits] = useState<Edits>({});
  const [busy, setBusy] = useState<'save' | 'confirm' | 'sweep' | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  if (retention.off) return null;

  const data = retention.data;
  const rules = data?.rules ?? [];
  const confirmed = data?.confirmedAt != null;
  const changes = new Map(rules.map((r) => [r.key, changeOf(r, edits[r.key])] as const));
  const invalid = [...changes.values()].some((c) => c === 'invalid');
  // Each rule changed: its new period, or null to go back to its default.
  const days: Record<string, number | null> = {};
  for (const [key, c] of changes) if (c !== undefined && c !== 'invalid') days[key] = c;
  const dirty = Object.keys(days).length > 0;
  const ownerName = (owner: string) => ownerNames?.[owner] ?? l.owner(owner);
  const ruleName = (key: string) => {
    const rule = rules.find((r) => r.key === key);
    return rule ? l.text(rule.name) : key;
  };
  const owners = [
    ...first.filter((o) => rules.some((r) => r.owner === o)),
    ...[...new Set(rules.map((r) => r.owner))].filter((o) => !first.includes(o)).sort((a, b) => ownerName(a).localeCompare(ownerName(b))),
  ];

  /** Saves the changes; `confirm` confirms the periods too (once, on a site that hasn't yet). */
  async function save(confirm: boolean, button: 'save' | 'confirm') {
    setBusy(button);
    setProblem(null);
    try {
      retention.setData(await request<RetentionDto>('/privacy/retention', { method: 'PUT', body: { days, confirm } }));
      setEdits({});
      notify.success(confirm ? t('confirmed') : t('saved'));
    } catch (e) {
      setProblem(errorText(e));
    } finally {
      setBusy(null);
    }
  }

  async function sweep() {
    const sure = await confirmDialog({ title: t('sweepTitle'), description: t('sweepHint'), confirmLabel: t('sweepConfirm'), danger: true });
    if (!sure) return;
    setBusy('sweep');
    setProblem(null);
    try {
      const counts = await request<Record<string, number>>('/privacy/retention/sweep', { method: 'POST' });
      const swept = Object.entries(counts).filter(([, n]) => n !== 0);
      const total = swept.reduce((sum, [, n]) => (n > 0 ? sum + n : sum), 0);
      const lines = swept.map(([key, n]) => (n === FAILED ? t('sweptFailed', { name: ruleName(key) }) : t('sweptRule', { name: ruleName(key), count: n })));
      const description =
        lines.length > 0 ? (
          <Stack gap="0">
            {lines.map((line) => (
              <Text key={line}>{line}</Text>
            ))}
          </Stack>
        ) : undefined;
      if (swept.some(([, n]) => n === FAILED)) notify.warning(t('swept', { count: total }), description);
      else notify.success(t('swept', { count: total }), description);
    } catch (e) {
      setProblem(e instanceof AbpApiError && e.code === 'not_confirmed' ? t('notConfirmedRefused') : errorText(e));
    } finally {
      setBusy(null);
      // Each rule's last sweep, and whether the periods are confirmed after a refusal.
      retention.reload();
    }
  }

  const columns: DataTableColumn<RetentionRuleDto>[] = [
    {
      id: 'rule',
      header: t('rule'),
      cell: (r) => (
        <Stack gap="0.5" align="flex-start" maxW="md">
          <Text fontWeight="medium">{l.text(r.name)}</Text>
          <RecordKey value={r.store} variant="muted" size="xs" />
        </Stack>
      ),
    },
    {
      id: 'period',
      header: t('period'),
      skeleton: 'number',
      cell: (r) => {
        const wrong = changes.get(r.key) === 'invalid';
        const hint = `${inputIds}-${r.key}`;
        return (
          <Stack gap="0.5" align="flex-start">
            <Input
              size="sm"
              type="number"
              inputMode="numeric"
              dir="auto"
              width="24"
              min={r.minDays}
              max={r.maxDays}
              step={1}
              aria-label={t('periodOf', { name: l.text(r.name) })}
              aria-describedby={hint}
              aria-invalid={wrong || undefined}
              value={shownDays(r, edits[r.key])}
              onChange={(e) => setEdits({ ...edits, [r.key]: e.target.value })}
            />
            <Text id={hint} textStyle="caption" color={wrong ? 'fg.danger' : 'fg.muted'}>
              {t('bounds', { min: r.minDays, max: r.maxDays })}
            </Text>
          </Stack>
        );
      },
    },
    {
      id: 'default',
      header: t('default'),
      skeleton: 'pill',
      cell: (r) => {
        const change = changes.get(r.key);
        // Back to the default, or following it and left so.
        return change === null || (change === undefined && r.isDefault) ? (
          <StatusPill tone="neutral">{t('isDefault')}</StatusPill>
        ) : (
          <Button size="xs" variant="link" aria-label={t('resetLabel', { name: l.text(r.name), days: r.defaultDays })} onClick={() => setEdits({ ...edits, [r.key]: null })}>
            {t('reset')}
          </Button>
        );
      },
    },
    {
      id: 'lastSweep',
      header: t('lastSweep'),
      skeleton: 'date',
      cell: (r) =>
        r.lastSweptAt == null ? (
          <Text textStyle="caption" color="fg.muted">
            {t('neverSwept')}
          </Text>
        ) : (
          <Stack gap="0.5" align="flex-start">
            <Text textStyle="caption">{fmt.dateTime(r.lastSweptAt)}</Text>
            {Number(r.lastCount) === FAILED ? (
              <StatusPill tone="danger">{t('failed')}</StatusPill>
            ) : (
              <Text textStyle="caption" color="fg.muted">
                {t('removed', { count: r.lastCount })}
              </Text>
            )}
          </Stack>
        ),
    },
  ];

  return (
    <Panel title={t('title')} description={t('hint')} loading={!data && !retention.error} data-testid="privacy-retention">
      <Stack gap="section">
        {data && !confirmed && (
          <InlineAlert tone="warning" title={t('notConfirmedTitle')} data-testid="retention-not-confirmed">
            <Stack gap="2" align="flex-start">
              <Text>{t('notConfirmed')}</Text>
              <Button size="sm" variant="primary" disabled={invalid || busy != null} loading={busy === 'confirm'} onClick={() => void save(true, 'confirm')}>
                {t('confirm')}
              </Button>
            </Stack>
          </InlineAlert>
        )}
        {data?.confirmedAt && (
          <Text textStyle="caption" color="fg.muted">
            {data.confirmedByDefault ? t('startedWithDefaults', { at: fmt.dateTime(data.confirmedAt, DAY) }) : t('confirmedAt', { at: fmt.dateTime(data.confirmedAt, DAY) })}
          </Text>
        )}
        {data ? (
          owners.map((owner) => (
            <Stack key={owner} gap="2">
              <Text textStyle="heading.section" as="h3">
                {ownerName(owner)}
              </Text>
              <DataTable size="sm" aria-label={ownerName(owner)} columns={columns} rows={rules.filter((r) => r.owner === owner)} getRowId={(r) => r.key} />
            </Stack>
          ))
        ) : (
          <DataTable size="sm" aria-label={t('title')} columns={columns} rows={undefined} skeletonRows={7} getRowId={(r) => r.key} error={retention.error ?? undefined} />
        )}
        <InlineAlert tone="danger">{problem ?? (data ? retention.error : null)}</InlineAlert>
        <HStack gap="2" wrap="wrap">
          <Button
            variant="primary"
            disabled={!data || invalid || (confirmed && !dirty) || busy != null}
            loading={busy === 'save'}
            onClick={() => void save(!confirmed, 'save')}
          >
            {confirmed ? t('save') : t('saveAndConfirm')}
          </Button>
          <Button danger disabled={!confirmed || dirty || busy != null} loading={busy === 'sweep'} onClick={() => void sweep()}>
            {t('sweep')}
          </Button>
          {confirmed && dirty && (
            <Text textStyle="caption" color="fg.muted">
              {t('sweepUnsaved')}
            </Text>
          )}
        </HStack>
      </Stack>
    </Panel>
  );
}
