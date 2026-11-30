import { useMemo, useState, type ReactNode } from 'react';
import { chakra, HStack, Menu, Portal, Text } from '@chakra-ui/react';
import { ArrowDownWideNarrow, ArrowUpNarrowWide, ChevronDown, Rows3 } from 'lucide-react';
import { errorText } from '../host/errors';
import type { ListExportChoice } from '../lists/list-source';
import type { ListColumns } from '../lists/useListColumns';
import type { ListState } from '../lists/useListState';
import { useAbpLabels } from '../provider/labels';
import { Button, IconButton } from './Button';
import { SelectField } from './Field';
import { ColumnsPopover } from './query/ColumnsPopover';
import { ExportDialog, type ExportField } from './query/ExportDialog';
import { ExportMenu } from './query/ExportMenu';
import { notify, toaster } from './Toaster';

/** A column the toolbar offers to sort or group by, with its name. */
export interface ListToolbarField {
  id: string;
  label: string;
}

/** A list's export (the toolbar's Export): the columns a file can hold, the preview's cells, and the download. */
export interface ListToolbarExport<T> {
  /** The columns the file can hold, in the list's order, with their names (which become the file's headers). */
  fields: ExportField[];
  /** The ones picked when the dialog opens: the columns the list shows, by default. */
  shown?: string[];
  getRowId: (row: T) => string;
  /** A row's cells as the file holds them, by column, for the preview of its first rows. */
  cells: (row: T) => Record<string, unknown>;
  /**
   * Writes the file (a download); the reader's Cancel aborts `signal`, and a rejection is shown as the export's failure.
   * `choice.all` means every row: the same request without the list's search and filters (its sort and grouping stay),
   * which the screen leaves out (`abpExportParams` does). `choice.headers` are the names the dialog showed, so the
   * preview's first line is the file's.
   */
  run: (choice: ListExportChoice, signal: AbortSignal) => Promise<unknown>;
}

export interface ListToolbarProps<T> {
  list: ListState<T>;
  /** The screen's own search and filters, at the toolbar's start. */
  children?: ReactNode;
  /** The columns the list sorts by, for the Sort select beside the headers' own (the phone's way to sort). */
  sort?: ListToolbarField[];
  /** What the list can be grouped by; without it, no Group menu. */
  groups?: ListToolbarField[];
  /** The Columns popover's columns (`useListColumns`); without it, no Columns. */
  columns?: ListColumns<T>;
  /** Without it, no Export. */
  export?: ListToolbarExport<T>;
  /** The screen's own buttons, last. */
  actions?: ReactNode;
}

function fill(template: string, values: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (_, k: string) => values[k] ?? `{${k}}`);
}

/**
 * A paged list's toolbar (`useListState`, ADR 0109 amendment), as `QueryableList`'s is: the screen's search
 * and filters first, then Sort, Group (with every group's count across pages, from the server), the Columns popover,
 * and Export, whose dialog picks the rows (what the list finds, or all), the columns and a CSV's separator, and shows
 * the file's first rows. It wraps on a narrow screen.
 */
export function ListToolbar<T>({ list, children, sort, groups, columns, export: exporting, actions }: ListToolbarProps<T>) {
  const labels = useAbpLabels().queryList;
  const [choosing, setChoosing] = useState(false);
  const [busy, setBusy] = useState(false);
  const current = list.query.sort;
  const groupBy = list.query.groupBy;
  const groupName = groups?.find((g) => g.id === groupBy)?.label ?? null;
  const filtered = !!list.query.search.trim() || Object.values(list.query.filters).some(Boolean);
  const exportFields = exporting?.fields ?? [];
  // The columns the list shows, and those the reader can't hide (the row's key) or the table hasn't (when it was made).
  const shownKey = (exporting?.shown ?? exportFields.map((f) => f.id).filter((id) => !columns || columns.shown.includes(id) || !columns.fields.some((f) => f.id === id))).join('|');
  // By its value, so the dialog doesn't start again each time the list draws.
  const shownForExport = useMemo(() => (shownKey ? shownKey.split('|') : []), [shownKey]);

  async function runExport(choice: { columns: string[]; all: boolean; separator: ListExportChoice['separator'] }) {
    if (!exporting) return;
    setChoosing(false);
    setBusy(true);
    const controller = new AbortController();
    const toast = toaster.create({
      type: 'loading',
      title: labels.exportPreparing ?? 'Preparing the file… You can keep working.',
      action: { label: labels.exportCancel ?? 'Cancel', onClick: () => controller.abort() },
    });
    const headers = choice.columns.map((id) => exportFields.find((f) => f.id === id)?.label ?? id);
    try {
      await exporting.run({ ...choice, headers }, controller.signal);
      // A run that ignored the reader's Cancel still finishes: the file isn't theirs to wait for any more.
      if (controller.signal.aborted) toaster.dismiss(toast);
      else toaster.update(toast, { type: 'success', title: labels.exportReady ?? 'Your file is ready', action: undefined });
    } catch (e) {
      toaster.dismiss(toast);
      if (!controller.signal.aborted) notify.error(labels.exportFailed, errorText(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <chakra.div layerStyle="panel" borderRadius="l3" data-list-toolbar="">
      <HStack gap="2" wrap="wrap" justify="space-between" px="2.5" py="2">
        <HStack gap="2" wrap="wrap" flex="1" minW={{ base: 'full', md: '0' }}>
          {children}
        </HStack>
        <HStack gap="2" wrap="wrap">
          {sort && sort.length > 0 && (
            <HStack gap="1" flexShrink={0}>
              <SelectField
                width="auto"
                minW="9rem"
                size="sm"
                aria-label={labels.sortBy}
                value={current?.columnId ?? ''}
                onChange={(e) => list.setSort(e.target.value ? { columnId: e.target.value, direction: current?.direction ?? 'asc' } : null)}
                options={[
                  { value: '', label: fill(labels.sortField, { field: labels.defaultOrder }) },
                  ...sort.map((f) => ({ value: f.id, label: fill(labels.sortField, { field: f.label }) })),
                ]}
              />
              {current && (
                <IconButton
                  size="sm"
                  variant="ghost"
                  aria-label={current.direction === 'desc' ? labels.sortDescending : labels.sortAscending}
                  title={current.direction === 'desc' ? labels.sortDescending : labels.sortAscending}
                  onClick={() => list.setSort({ columnId: current.columnId, direction: current.direction === 'desc' ? 'asc' : 'desc' })}
                >
                  {current.direction === 'desc' ? <ArrowDownWideNarrow /> : <ArrowUpNarrowWide />}
                </IconButton>
              )}
            </HStack>
          )}
          {groups && groups.length > 0 && (
            <Menu.Root positioning={{ placement: 'bottom-end' }}>
              <Menu.Trigger asChild>
                <Button size="sm" variant="secondary">
                  <Rows3 />
                  <Text as="span" color="fg.muted" fontWeight="normal">
                    {labels.group}
                  </Text>
                  {groupName ?? labels.noGrouping}
                  <ChevronDown />
                </Button>
              </Menu.Trigger>
              <Portal>
                <Menu.Positioner>
                  <Menu.Content minW="48">
                    <Menu.RadioItemGroup value={groupBy ?? ''} onValueChange={(d) => list.setGroupBy(d.value || null)}>
                      <Menu.RadioItem value="">
                        {labels.noGrouping}
                        <Menu.ItemIndicator />
                      </Menu.RadioItem>
                      {groups.map((g) => (
                        <Menu.RadioItem key={g.id} value={g.id}>
                          {g.label}
                          <Menu.ItemIndicator />
                        </Menu.RadioItem>
                      ))}
                    </Menu.RadioItemGroup>
                  </Menu.Content>
                </Menu.Positioner>
              </Portal>
            </Menu.Root>
          )}
          {columns && <ColumnsPopover fields={columns.fields} columns={columns.shown} onChange={columns.setShown} />}
          {exporting && <ExportMenu formats={['csv']} busy={busy} disabled={list.rows === undefined} onExport={() => setChoosing(true)} />}
          {actions}
        </HStack>
      </HStack>
      {exporting && (
        <ExportDialog
          format={choosing ? 'csv' : null}
          onClose={() => setChoosing(false)}
          fields={exportFields}
          shown={shownForExport}
          found={list.total}
          filtered={filtered}
          sample={(list.rows ?? []).slice(0, 3).map((r) => ({ id: exporting.getRowId(r), values: exporting.cells(r) }))}
          onExport={(choice) => void runExport(choice)}
        />
      )}
    </chakra.div>
  );
}
