// A list's shown columns, as a reader picked them (no imports: the node tests read this file as it is).

/** What a browser keeps of a reader's columns: every column in their order, and the ones they hid. */
export interface StoredColumns {
  order: string[];
  hidden: string[];
}

/** Storage as a browser gives it, or a test's stand-in. */
export interface ColumnStorage {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
}

const strings = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === 'string');

/** A reader's kept choice, or null when there's none, it isn't one, or storage refuses (a private window). */
export function loadColumns(storage: ColumnStorage | null, key: string): StoredColumns | null {
  try {
    const raw = storage?.getItem(key);
    if (!raw) return null;
    const v = JSON.parse(raw) as Partial<StoredColumns>;
    return strings(v.order) && strings(v.hidden) ? { order: v.order, hidden: v.hidden } : null;
  } catch {
    return null;
  }
}

/** Keeps a reader's choice; false when storage refuses, and the choice then lasts while the page does. */
export function saveColumns(storage: ColumnStorage | null, key: string, value: StoredColumns): boolean {
  try {
    if (!storage) return false;
    storage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

/** A choice to keep: the shown columns in the reader's order, then the hidden ones in the list's. */
export function columnsToKeep(shown: string[], offered: string[]): StoredColumns {
  const kept = shown.filter((id) => offered.includes(id));
  const hidden = offered.filter((id) => !kept.includes(id));
  return { order: [...kept, ...hidden], hidden };
}

/**
 * The columns shown, in order: the reader's kept choice over the list's columns now. A column the list no longer has is
 * left out; one it has added since takes its default place (after the column before it in the list) and its default
 * visibility, so a choice kept from an older release never hides a new column. Nothing kept: the list's defaults.
 */
export function mergeColumns(stored: StoredColumns | null, offered: string[], defaultHidden: string[]): string[] {
  if (!stored) return offered.filter((id) => !defaultHidden.includes(id));
  const known = new Set([...stored.order, ...stored.hidden]);
  const order = stored.order.filter((id, i) => offered.includes(id) && stored.order.indexOf(id) === i);
  offered.forEach((id, i) => {
    if (order.includes(id)) return;
    let at = 0;
    for (let j = i - 1; j >= 0; j--) {
      const k = order.indexOf(offered[j]);
      if (k >= 0) {
        at = k + 1;
        break;
      }
    }
    order.splice(at, 0, id);
  });
  const hidden = (id: string) => (known.has(id) ? stored.hidden.includes(id) : defaultHidden.includes(id));
  return order.filter((id) => !hidden(id));
}

/**
 * The table's columns in order: those that always show keep their place before or after the others (the row's key
 * first, its menu last); the others are the shown ones, in the reader's order, where the first of them stood. With every
 * other column hidden, the table still has those.
 */
export function tableColumns<C extends { id: string }>(all: C[], always: ReadonlySet<string>, shown: string[]): C[] {
  const byId = new Map(all.map((c) => [c.id, c]));
  const firstOffered = all.findIndex((c) => !always.has(c.id));
  const before = all.filter((c, i) => always.has(c.id) && (firstOffered < 0 || i < firstOffered));
  const after = all.filter((c, i) => always.has(c.id) && firstOffered >= 0 && i > firstOffered);
  const middle = shown.map((id) => byId.get(id)).filter((c): c is C => c != null && !always.has(c.id));
  return [...before, ...middle, ...after];
}
