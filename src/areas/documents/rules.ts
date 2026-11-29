// The documents area's rules, apart from React so they can be tested: what's refused before an upload is sent, how
// long until a list or a document is read again, and a page number from an address.

/** Statuses on their way: read again every few seconds. */
export const ACTIVE: readonly string[] = ['queued', 'reading', 'indexing'];

/** How often a document being read is read again. */
export const ACTIVE_POLL_MS = 3000;

/**
 * Why a file is refused before it's sent, or null: `empty`, `tooBig` (over the server's most bytes), or `kind` (its
 * name's extension isn't one the server reads; the server checks its bytes anyway).
 */
export function refusalOf(file: { name: string; size: number }, maxBytes?: number | string | null, extensions?: readonly string[] | null): 'empty' | 'tooBig' | 'kind' | null {
  if (file.size <= 0) return 'empty';
  const max = Number(maxBytes ?? 0);
  if (max > 0 && file.size > max) return 'tooBig';
  if (extensions && extensions.length > 0) {
    const dot = file.name.lastIndexOf('.');
    const ext = dot >= 0 ? file.name.slice(dot).toLowerCase() : '';
    if (!extensions.some((e) => e.toLowerCase() === ext)) return 'kind';
  }
  return null;
}

/**
 * How long until documents are read again: every few seconds while one is being read; while some only wait on a limit,
 * until the soonest of their retries (a quarter of a minute to five minutes); null when none is on its way.
 */
export function pollDelay(items: readonly { status: string; retryAt?: string | null }[], now = Date.now()): number | null {
  if (items.some((d) => ACTIVE.includes(d.status))) return ACTIVE_POLL_MS;
  const waits = items.filter((d) => d.status === 'waiting').map((d) => (d.retryAt ? Date.parse(d.retryAt) : now) - now);
  if (waits.length === 0) return null;
  const soonest = Math.min(...waits.map((w) => (Number.isFinite(w) ? w : 0)));
  return Math.min(300_000, Math.max(15_000, soonest + 1000));
}

/** A page number from an address or a box: a whole number from 1, within the pages when they're known; 1 otherwise. */
export function pageOf(value: unknown, pages?: number): number {
  const n = typeof value === 'number' ? value : Number(value);
  const page = Number.isFinite(n) && n >= 1 ? Math.floor(n) : 1;
  return pages != null && Number.isFinite(pages) && pages >= 1 ? Math.min(page, Math.floor(pages)) : page;
}

/** The type a fetched file is shown as: the document's own kind, never what the response said. */
export function shownType(kind: string): string | null {
  switch (kind) {
    case 'pdf':
      return 'application/pdf';
    case 'png':
      return 'image/png';
    case 'jpeg':
      return 'image/jpeg';
    case 'webp':
      return 'image/webp';
    default:
      return null;
  }
}

/** A rectangle on a page: 0 to 1 from its top left, as the page is shown (pdf.js's viewport). */
export interface PageBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/**
 * A selection's rectangles (client rects) as boxes on the page shown in `frame`: each clipped to the page, those of no
 * size dropped, rounded to four places, at most `max` (the server keeps 64).
 */
export function boxesOf(rects: Iterable<{ left: number; top: number; width: number; height: number }>, frame: { left: number; top: number; width: number; height: number }, max = 64): PageBox[] {
  if (frame.width <= 0 || frame.height <= 0) return [];
  const round = (v: number) => Math.round(v * 10_000) / 10_000;
  const out: PageBox[] = [];
  for (const r of rects) {
    const x0 = clamp01((r.left - frame.left) / frame.width);
    const y0 = clamp01((r.top - frame.top) / frame.height);
    const x1 = clamp01((r.left + r.width - frame.left) / frame.width);
    const y1 = clamp01((r.top + r.height - frame.top) / frame.height);
    if (x1 - x0 <= 0.0005 || y1 - y0 <= 0.0005) continue;
    out.push({ x: round(x0), y: round(y0), width: round(x1 - x0), height: round(y1 - y0) });
    if (out.length >= max) break;
  }
  return out;
}

/**
 * Where a quote is in a page's text, comparing with runs of white space as one space (a PDF's text layer breaks lines
 * where the text has spaces, and the other way round): its start and length in the text, or null when it isn't there.
 */
export function findQuote(text: string, quote: string): { start: number; length: number } | null {
  const wanted = quote.replace(/\s+/g, ' ').trim();
  if (!wanted) return null;
  // The text collapsed, with where each of its characters came from.
  let collapsed = '';
  const from: number[] = [];
  let space = false;
  for (let i = 0; i < text.length; i++) {
    if (/\s/.test(text[i])) {
      if (!space && collapsed.length > 0) {
        collapsed += ' ';
        from.push(i);
      }
      space = true;
    } else {
      collapsed += text[i];
      from.push(i);
      space = false;
    }
  }
  const at = collapsed.indexOf(wanted);
  if (at < 0) return null;
  const start = from[at];
  const end = from[at + wanted.length - 1] + 1;
  return { start, length: end - start };
}

/** A range of a page's text to mark: the cited passage, or a note's. */
export interface TextMark {
  start: number;
  length: number;
  kind: 'passage' | 'note';
  id: string;
}

/**
 * A text cut into pieces at the marks' edges, each piece with its place in the text and the marks over it (a passage
 * first), so a text view can draw them and a selection in it can be read back as a range.
 */
export function piecesOf(text: string, marks: readonly TextMark[]): { start: number; text: string; marks: TextMark[] }[] {
  const valid = marks.filter((m) => m.length > 0 && m.start >= 0 && m.start < text.length);
  const cuts = new Set<number>([0, text.length]);
  for (const m of valid) {
    cuts.add(m.start);
    cuts.add(Math.min(text.length, m.start + m.length));
  }
  const at = [...cuts].sort((a, b) => a - b);
  const out: { start: number; text: string; marks: TextMark[] }[] = [];
  for (let i = 0; i < at.length - 1; i++) {
    const [a, b] = [at[i], at[i + 1]];
    if (b <= a) continue;
    const over = valid.filter((m) => m.start <= a && m.start + m.length >= b).sort((x, y) => (x.kind === y.kind ? 0 : x.kind === 'passage' ? -1 : 1));
    out.push({ start: a, text: text.slice(a, b), marks: over });
  }
  return out;
}

/** A figure's kinds as the server names them; anything else reads as other. */
export const FIGURE_KINDS: readonly string[] = ['chart', 'table', 'diagram', 'photo', 'map', 'other'];

/** Boxes as the API gives them (numbers, or numbers written as strings) as numbers; any that isn't one is left out. */
export function asBoxes(list: readonly { x: number | string; y: number | string; width: number | string; height: number | string }[] | null | undefined): PageBox[] {
  return (list ?? []).map((b) => ({ x: Number(b.x), y: Number(b.y), width: Number(b.width), height: Number(b.height) }))
    .filter((b) => [b.x, b.y, b.width, b.height].every(Number.isFinite) && b.width > 0 && b.height > 0);
}
