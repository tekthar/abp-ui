import { useCallback, useLayoutEffect, useMemo, useState } from 'react';
import type { DataTableColumn } from '../components/DataTable';
import { columnsToKeep, loadColumns, mergeColumns, saveColumns, tableColumns, type ColumnStorage, type StoredColumns } from './columns';

export interface ListColumnsOptions {
  /** Each column's name for the Columns popover and an export's headers, by id (the reader's words). */
  labels: Record<string, string>;
  /** Columns that always show and aren't offered (the row's key, its menu): they keep their place. */
  always?: string[];
  /** Columns hidden until the reader shows them. */
  hidden?: string[];
  /**
   * Keeps the reader's choice in this browser under `abp.list.columns.{storageKey}` (a convenience: without storage,
   * the default). A column a later release adds takes its default place and visibility.
   */
  storageKey?: string;
  /**
   * The host holds the shown columns, in order, as it holds a saved view's: given, they're used and nothing is kept in
   * the browser; `onChange` hears the reader's change.
   */
  value?: string[];
  onChange?: (shown: string[]) => void;
}

export interface ListColumns<T> {
  /** The columns the reader may show or hide, with their names. */
  fields: { id: string; label: string }[];
  /** The ones shown, in the reader's order. */
  shown: string[];
  setShown: (ids: string[]) => void;
  /** The table's columns: the `always` ones where they stand, the others shown as the reader ordered them. */
  columns: DataTableColumn<T>[];
}

const storageName = (key: string) => `abp.list.columns.${key}`;

/** The browser's storage, or null where reading it throws (blocked site data). */
function browserStorage(): ColumnStorage | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
}

/**
 * A list's columns as the reader picks them (the list toolbar's Columns, ADR 0109 amendment): which show and in what
 * order, kept in this browser when `storageKey` is given, or held by the host (`value`, `onChange`).
 */
export function useListColumns<T>(all: DataTableColumn<T>[], options: ListColumnsOptions): ListColumns<T> {
  const { labels, storageKey, value, onChange } = options;
  // The lists by their values, so arrays written inline don't count as new each draw.
  const alwaysKey = (options.always ?? []).join('|');
  const always = useMemo(() => new Set(alwaysKey ? alwaysKey.split('|') : []), [alwaysKey]);
  const offeredKey = all.filter((c) => !always.has(c.id)).map((c) => c.id).join('|');
  const offered = useMemo(() => (offeredKey ? offeredKey.split('|') : []), [offeredKey]);
  const hiddenKey = (options.hidden ?? []).join('|');
  const [kept, setKept] = useState<StoredColumns | null>(null);

  // Read after the first draw, so a page drawn on the server and in the browser start the same; in a layout effect,
  // so the reader's columns are in place before the browser paints and the defaults never flash.
  useLayoutEffect(() => {
    if (storageKey && value === undefined) setKept(loadColumns(browserStorage(), storageName(storageKey)));
  }, [storageKey, value === undefined]); // eslint-disable-line react-hooks/exhaustive-deps

  const shown = useMemo(
    () => (value !== undefined ? value.filter((id) => offered.includes(id)) : mergeColumns(kept, offered, hiddenKey ? hiddenKey.split('|') : [])),
    [value, kept, offered, hiddenKey],
  );

  const setShown = useCallback(
    (ids: string[]) => {
      const next = ids.filter((id) => offered.includes(id));
      if (value !== undefined) {
        onChange?.(next);
        return;
      }
      const keep = columnsToKeep(next, offered);
      setKept(keep);
      if (storageKey) saveColumns(browserStorage(), storageName(storageKey), keep);
      onChange?.(next);
    },
    [offered, storageKey, value, onChange],
  );

  const fields = useMemo(() => offered.map((id) => ({ id, label: labels[id] ?? id })), [offered, labels]);
  const columns = useMemo(() => tableColumns(all, always, shown), [all, always, shown]);
  return { fields, shown, setShown, columns };
}
