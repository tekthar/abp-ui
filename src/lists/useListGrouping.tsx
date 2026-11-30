import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { chakra, HStack } from '@chakra-ui/react';
import { CountBadge } from '../components/CountBadge';
import type { DataTableGrouping } from '../components/DataTable';
import { useAbpLabels } from '../provider/labels';
import type { ListGroup } from './list-source';
import type { ListState } from './useListState';

export interface ListGroupingOptions<T> {
  /** A row's group under what the list is grouped by: the key the server gives that group (a status, a directory's id). */
  of: (row: T, groupBy: string) => string;
  /** A group's name as the reader reads it (a status in their language); the server's label when left out. */
  label?: (group: ListGroup, groupBy: string) => ReactNode;
}

/** No group folded: one Set for every draw, so the grouping handed to the table holds still. */
const NONE: ReadonlySet<string> = new Set<string>();

function fill(template: string, values: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (_, k: string) => values[k] ?? `{${k}}`);
}

/**
 * A grouped list's rows under their groups' headers (the list toolbar's Group, ADR 0109 amendment): each header names
 * its group and how many rows it has across every page, as the server counted them, and folds. Undefined while the
 * list isn't grouped, or its server gives no groups (an older one), so the table draws its plain rows.
 */
export function useListGrouping<T>(list: ListState<T>, options: ListGroupingOptions<T>): DataTableGrouping<T> | undefined {
  const labels = useAbpLabels().queryList;
  const groupBy = list.query.groupBy;
  const [folded, setFolded] = useState<{ by: string | null; keys: Set<string> }>({ by: null, keys: new Set() });
  // Another grouping starts unfolded.
  const keys: ReadonlySet<string> = folded.by === groupBy ? folded.keys : NONE;
  const onFold = useCallback(
    (group: string) =>
      setFolded((f) => {
        const next = new Set(f.by === groupBy ? f.keys : []);
        if (next.has(group)) next.delete(group);
        else next.add(group);
        return { by: groupBy, keys: next };
      }),
    [groupBy],
  );
  const { of, label } = options;
  const groups = list.groups;

  return useMemo(() => {
    if (!groupBy || !groups) return undefined;
    const byKey = new Map(groups.map((g) => [g.key, g]));
    const name = (key: string) => {
      const g = byKey.get(key) ?? { key, label: key || labels.noGroupValue, count: 0 };
      return label ? label(g, groupBy) : g.label;
    };
    return {
      of: (row: T) => of(row, groupBy),
      folded: keys,
      onFold,
      foldLabel: (group: string, isFolded: boolean) => {
        const n = name(group);
        return fill(isFolded ? labels.unfoldGroup : labels.foldGroup, { group: typeof n === 'string' ? n : (byKey.get(group)?.label ?? group) });
      },
      header: (group: string, rows: T[]) => (
        <HStack gap="2.5" flex="1" minW="0">
          <chakra.span display="inline-flex" alignItems="center" fontWeight="bold" textStyle="sm" minW="0" dir="auto">
            {name(group)}
          </chakra.span>
          <CountBadge value={byKey.get(group)?.count ?? rows.length} />
        </HStack>
      ),
    };
    // `of` and `label` are read as the screen gives them each draw.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groupBy, groups, keys, onFold, labels, of, label]);
}
