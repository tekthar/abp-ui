import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Box, Grid, HStack, Input, Stack, Text, chakra } from '@chakra-ui/react';
import { ChevronLeft, ChevronRight, Download } from 'lucide-react';
import {
  Button,
  DirectionalIcon,
  errorText,
  HostSlot,
  IconButton,
  InlineAlert,
  notify,
  PageHeader,
  Panel,
  StatusPill,
  useApiDownload,
  useApiQuery,
  useAreaRequest,
  type HostFile,
} from '@abpjs/ui';
import { useDocumentsTexts } from './texts';
import { asBoxes, findQuote, pageOf, piecesOf, pollDelay, shownType, type TextMark } from './rules';
import { FiguresPanel, NotesPanel, type NoteAnchor } from './DocumentSide';
import { PdfPageView, usePdfDocument, type PageMark, type PageSelection } from './PdfPage';
import type { DocumentFigure, DocumentInfo, DocumentNotes, DocumentPages, DocumentPageView } from './types';

export interface DocumentViewerProps {
  /** The document. The host keys the viewer by it, so nothing of one document's carries over to the next. */
  documentId: string;
  /** The page it opens at, from 1 (kept within the document's pages). */
  page?: number;
  /** Words to mark on the page: what a citation was about, when there's no passage. */
  highlight?: string;
  /** The cited passage (`?passage={id}`): its boxes are marked on a PDF page and scrolled to, its range in the text. */
  passage?: string;
  /** A figure to open with chosen (`?figure={id}`): marked on the page, open in the figures. */
  figure?: string;
  /** The library's address, for the way back. */
  libraryHref: string;
  /** Told when the person goes to another page, so the host keeps it in its address. */
  onPage?: (page: number) => void;
}

/**
 * One document at a page. A PDF is drawn by the viewer itself with the host's pdf.js (the page, its selectable text, and
 * the cited passage's boxes marked and scrolled to); without pdf.js, the browser's own viewer. Beside it, the text as it
 * was read (what an answer cites) with the passage's exact range marked, or the words asked about; the page's figures
 * with what a model said they show; and people's notes, added on a selection or a figure. Pages go back and forth, or
 * straight to a number. The host's own buttons go in `documents.viewer.actions`.
 */
export function DocumentViewer({ documentId, page = 1, highlight, passage, figure, libraryHref, onPage }: DocumentViewerProps) {
  const t = useDocumentsTexts();
  const doc = useApiQuery<DocumentInfo>('documents', `/${documentId}`);
  const d = doc.data;
  // Its pages are shown when they're current: read, or kept while only its passages are embedded again (queued,
  // indexing, or waiting on a limit with pages). A failed reading shows why, never the old text as if it were current.
  const ready = d != null && (d.status === 'ready' || (Number(d.pages) > 0 && ['queued', 'indexing', 'waiting'].includes(d.status)));
  const pages = Math.max(1, Number(d?.pages ?? 1));
  const [at, setAt] = useState(() => pageOf(page));
  const current = pageOf(at, pages);
  useEffect(() => setAt(pageOf(page)), [page]);

  // A document on its way is read again a while after each answer until it's done (at its retry when it waits on a limit).
  const { reload } = doc;
  const delay = d ? pollDelay([d]) : null;
  useEffect(() => {
    if (delay == null) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const next = () => {
      timer = setTimeout(async () => {
        await reload();
        if (!stopped) next();
      }, delay);
    };
    next();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [delay, reload]);

  const text = useApiQuery<DocumentPages>('documents', ready ? `/${documentId}/pages?from=${current}&to=${current}` : null);
  const notes = useApiQuery<DocumentNotes>('documents', ready ? `/${documentId}/notes?page=${current}` : null);
  const shown = text.data?.pages[0] as DocumentPageView | undefined;
  // The passage and figure the address asked for apply on the page they open at; moving on leaves them.
  const [opened, setOpened] = useState(() => pageOf(page));
  const asked = current === opened ? passage : undefined;
  const cited = shown?.passages?.find((p) => p.id === asked) ?? null;
  const [chosenFigure, setChosenFigure] = useState<string | null>(figure ?? null);
  const [chosenNote, setChosenNote] = useState<string | null>(null);
  const [anchor, setAnchor] = useState<NoteAnchor | null>(null);
  const citedFigure = cited?.figureId ?? null;
  useEffect(() => {
    if (citedFigure) setChosenFigure(citedFigure);
  }, [citedFigure]);
  const go = (n: number) => {
    const to = pageOf(n, pages);
    setAt(to);
    setOpened(-1);
    setChosenFigure(null);
    setChosenNote(null);
    setAnchor(null);
    onPage?.(to);
  };
  const figures = shown?.figures ?? [];
  const pageNotes = notes.data?.items ?? [];
  const mayNote = notes.data?.mayNote ?? false;
  const figureOf = (id: string | null | undefined) => figures.find((f) => f.id === id) ?? null;
  const chosenNoteRow = pageNotes.find((n) => n.id === chosenNote) ?? null;
  const chosenFigureRow = figureOf(chosenFigure);

  // What the page marks: the passage, the notes (the chosen one in focus), the chosen figure.
  const marks: PageMark[] = [
    ...(cited && asBoxes(cited.boxes).length ? [{ id: cited.id, kind: 'passage' as const, boxes: asBoxes(cited.boxes), focus: !chosenNote && !chosenFigure }] : []),
    ...pageNotes.flatMap((n) => {
      const onFigure = n.figureId ? figureOf(n.figureId)?.box : null;
      const boxes = asBoxes(n.boxes?.length ? n.boxes : onFigure ? [onFigure] : []);
      return boxes.length ? [{ id: n.id, kind: 'note' as const, boxes, focus: n.id === chosenNote, label: n.text }] : [];
    }),
    ...(chosenFigureRow?.box ? [{ id: chosenFigureRow.id, kind: 'figure' as const, boxes: asBoxes([chosenFigureRow.box]), focus: !chosenNote, label: chosenFigureRow.label }] : []),
  ];
  // The same, as ranges of the page's text.
  const textMarks: TextMark[] = [
    ...(cited?.start != null && cited.length != null ? [{ id: cited.id, kind: 'passage' as const, start: Number(cited.start), length: Number(cited.length) }] : []),
    ...pageNotes.filter((n) => n.start != null && n.length != null).map((n) => ({ id: n.id, kind: 'note' as const, start: Number(n.start), length: Number(n.length) })),
  ];

  function fromPage(selection: PageSelection | null) {
    if (!mayNote || !selection) return;
    const range = shown ? findQuote(shown.text, selection.quote) : null;
    setAnchor({ quote: selection.quote, boxes: selection.boxes, ...(range ? { start: range.start, length: range.length } : {}) });
  }
  function fromText(range: { start: number; length: number } | null) {
    if (!mayNote || !range || !shown) return;
    setAnchor({ start: range.start, length: range.length, quote: shown.text.slice(range.start, range.start + range.length) });
  }
  const noteOnFigure = (f: DocumentFigure) => setAnchor({ figureId: f.id, figureLabel: f.label });

  if (doc.error && !d) {
    return (
      <Stack gap="section">
        <PageHeader breadcrumbs={[{ label: t('title'), href: libraryHref }]} title={t('viewer.notFound')} />
        <InlineAlert tone="danger">{doc.error}</InlineAlert>
      </Stack>
    );
  }

  const status = d ? t(`statuses.${d.status}`) : '';
  return (
    <Stack gap="section">
      <PageHeader
        breadcrumbs={[{ label: t('title'), href: libraryHref }]}
        title={d?.name ?? t('viewer.loading')}
        actions={
          <HStack gap="2">
            <HostSlot name="documents.viewer.actions" context={{ documentId, page: current }} />
            {d && <DownloadButton document={d} />}
          </HStack>
        }
      />
      {/* A reading again that failed while the page is open: said, over what was shown. */}
      {d && <InlineAlert tone="danger">{doc.error}</InlineAlert>}
      {d && !ready && (
        <InlineAlert tone={d.status === 'failed' ? 'danger' : 'info'}>{d.status === 'failed' ? (d.problem ?? status) : t('viewer.notReady', { status })}</InlineAlert>
      )}
      {d && ready && (
        <>
          <PageControls current={current} pages={pages} onGo={go} />
          {d.kind === 'docx' && (
            <Text textStyle="sm" color="fg.muted">
              {t('viewer.wordPages')}
            </Text>
          )}
          <Grid templateColumns={{ base: '1fr', xl: 'minmax(0, 1fr) 22rem' }} gap="4" alignItems="start">
            <Stack gap="4" minW="0">
              <Original document={d} page={current} marks={marks} onSelection={mayNote ? fromPage : undefined} />
              <Panel title={t('viewer.text')} description={t('viewer.textHint')} loading={text.loading && !text.data && !text.error} data-testid="document-text">
                <Stack gap="3">
                  <InlineAlert tone="danger">{text.error}</InlineAlert>
                  {text.data && (
                    <PageText pages={text.data} highlight={cited ? undefined : highlight} marks={textMarks} focus={chosenNoteRow?.id ?? cited?.id}
                      onSelect={mayNote ? fromText : undefined} />
                  )}
                </Stack>
              </Panel>
            </Stack>
            <Stack gap="4" minW="0" position={{ xl: 'sticky' }} top={{ xl: '4' }}>
              {figures.length > 0 && (
                <FiguresPanel documentId={documentId} figures={figures} chosen={chosenFigure} mayNote={mayNote} onNote={noteOnFigure}
                  onChoose={(id) => { setChosenFigure(id); setChosenNote(null); }} />
              )}
              <NotesPanel documentId={documentId} page={current} notes={pageNotes} mayNote={mayNote} anchor={anchor} chosen={chosenNote}
                onChoose={(id) => {
                  setChosenNote(id);
                  const n = pageNotes.find((x) => x.id === id);
                  if (n?.figureId) setChosenFigure(n.figureId);
                }}
                onClearAnchor={() => setAnchor(null)} onChanged={notes.reload} loading={notes.loading} error={notes.error} />
            </Stack>
          </Grid>
        </>
      )}
      {!d && doc.loading && <Panel title={t('viewer.text')} loading />}
    </Stack>
  );
}

/** Back, forth, and straight to a page by its number, always within the document's. */
function PageControls({ current, pages, onGo }: { current: number; pages: number; onGo: (page: number) => void }) {
  const t = useDocumentsTexts();
  const [typed, setTyped] = useState(String(current));
  useEffect(() => setTyped(String(current)), [current]);
  return (
    <HStack gap="2" justify="center" flexWrap="wrap" data-testid="document-pages">
      <IconButton aria-label={t('viewer.previous')} size="sm" variant="secondary" disabled={current <= 1} onClick={() => onGo(current - 1)}>
        <DirectionalIcon>
          <ChevronLeft />
        </DirectionalIcon>
      </IconButton>
      <chakra.form
        display="flex"
        alignItems="center"
        gap="2"
        onSubmit={(e) => {
          e.preventDefault();
          const n = Number(typed);
          if (Number.isFinite(n) && n >= 1) onGo(n);
          else setTyped(String(current));
        }}
      >
        <label>
          <Text as="span" srOnly>
            {t('viewer.goTo')}
          </Text>
          <Input size="sm" w="20" type="number" min={1} max={pages} value={typed} onChange={(e) => setTyped(e.target.value)} aria-label={t('viewer.goTo')} />
        </label>
        <Text textStyle="sm" color="fg.muted" aria-live="polite">
          {t('viewer.page', { page: current, pages })}
        </Text>
      </chakra.form>
      <IconButton aria-label={t('viewer.next')} size="sm" variant="secondary" disabled={current >= pages} onClick={() => onGo(current + 1)}>
        <DirectionalIcon>
          <ChevronRight />
        </DirectionalIcon>
      </IconButton>
    </HStack>
  );
}

/** A page's text as read, its blocks with where each starts in the text and a heading's level. */
function blocksOf(text: string): { start: number; end: number; level: number; contentStart: number }[] {
  const out: { start: number; end: number; level: number; contentStart: number }[] = [];
  const re = /\n{2,}/g;
  let at = 0;
  const push = (start: number, end: number) => {
    const raw = text.slice(start, end);
    const lead = raw.length - raw.trimStart().length;
    const heading = /^(#{1,6})\s+/.exec(raw.trimStart());
    if (raw.trim()) out.push({ start, end, level: heading ? heading[1].length : 0, contentStart: start + lead + (heading ? heading[0].length : 0) });
  };
  for (let m = re.exec(text); m; m = re.exec(text)) {
    push(at, m.index);
    at = m.index + m[0].length;
  }
  push(at, text.length);
  return out;
}

/**
 * A page's text as read: its Markdown headings as headings, each paragraph in its own direction, the cited passage's
 * range and the notes' ranges marked (the focused one scrolled to), or else the words asked about. A selection in it is
 * read back as a range of the text, for a note.
 */
function PageText({ pages, highlight, marks, focus, onSelect }: {
  pages: DocumentPages;
  highlight?: string;
  marks: TextMark[];
  focus?: string;
  onSelect?: (range: { start: number; length: number } | null) => void;
}) {
  const t = useDocumentsTexts();
  const words = useMemo(() => wordsOf(highlight), [highlight]);
  const box = useRef<HTMLDivElement>(null);
  const page = pages.pages[0];
  useEffect(() => {
    if (focus) box.current?.querySelector(`[data-mark-id="${CSS.escape(focus)}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [focus, page?.text]);
  if (!page || !page.text.trim()) {
    return (
      <Text color="fg.muted" textStyle="sm">
        {t('viewer.emptyPage')}
      </Text>
    );
  }

  // A selection's ends as places in the text: each piece knows where it starts.
  function read() {
    if (!onSelect) return;
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || !box.current?.contains(sel.anchorNode) || !box.current.contains(sel.focusNode)) return onSelect(null);
    const place = (node: Node | null, offset: number) => {
      const el = (node?.nodeType === Node.TEXT_NODE ? node.parentElement : (node as Element | null))?.closest('[data-start]');
      return el ? Number(el.getAttribute('data-start')) + (node?.nodeType === Node.TEXT_NODE ? offset : 0) : null;
    };
    const a = place(sel.anchorNode, sel.anchorOffset), b = place(sel.focusNode, sel.focusOffset);
    if (a == null || b == null || a === b) return onSelect(null);
    onSelect({ start: Math.min(a, b), length: Math.abs(b - a) });
  }

  const text = page.text;
  return (
    <Stack gap="3" ref={box} onPointerUp={read} onKeyUp={read}>
      {highlight && words.length > 0 && (
        <Text textStyle="xs" color="fg.muted">
          {t('viewer.highlight', { query: highlight })}
        </Text>
      )}
      {page.fromImage && (
        <Text textStyle="xs" color="fg.muted">
          {t('viewer.fromImage')}
        </Text>
      )}
      {blocksOf(text).map((b) => {
        const local = marks.map((m) => ({ ...m, start: m.start - b.contentStart })).filter((m) => m.start + m.length > 0 && m.start < b.end - b.contentStart)
          .map((m) => (m.start < 0 ? { ...m, length: m.length + m.start, start: 0 } : m));
        const pieces = piecesOf(text.slice(b.contentStart, b.end), local).map((p) => ({ ...p, start: p.start + b.contentStart }));
        const body = pieces.map((p) => {
          const mark = p.marks[0];
          return mark ? (
            <chakra.mark key={p.start} data-start={p.start} data-mark-id={mark.id} bg={mark.kind === 'passage' ? 'accent.solid/25' : 'orange.solid/30'} color="inherit" rounded="xs">
              {p.text}
            </chakra.mark>
          ) : (
            <chakra.span key={p.start} data-start={p.start}>
              <Marked text={p.text} words={words} />
            </chakra.span>
          );
        });
        return b.level ? (
          <Text key={b.start} dir="auto" fontWeight="semibold" textStyle={b.level <= 1 ? 'lg' : 'md'}>
            {body}
          </Text>
        ) : (
          <Text key={b.start} dir="auto" whiteSpace="pre-wrap" textStyle="sm">
            {body}
          </Text>
        );
      })}
    </Stack>
  );
}

/** The words of a highlight worth marking: three letters or more, or numbers. */
function wordsOf(highlight?: string): string[] {
  return [...new Set((highlight ?? '').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length >= 3 || /\p{N}/u.test(w)))].slice(0, 20);
}

function Marked({ text, words }: { text: string; words: string[] }): ReactNode {
  if (!words.length) return text;
  const lower = text.toLowerCase();
  const parts: ReactNode[] = [];
  let at = 0;
  while (at < text.length) {
    let next = -1;
    let length = 0;
    for (const w of words) {
      const i = lower.indexOf(w, at);
      if (i >= 0 && (next < 0 || i < next)) {
        next = i;
        length = w.length;
      }
    }

    if (next < 0) break;
    if (next > at) parts.push(text.slice(at, next));
    parts.push(
      <chakra.mark key={next} bg="accent.muted" color="inherit" rounded="xs">
        {text.slice(next, next + length)}
      </chakra.mark>,
    );
    at = next + length;
  }

  if (at < text.length) parts.push(text.slice(at));
  return parts.map((p, i) => <Fragment key={i}>{p}</Fragment>);
}

/**
 * The file itself, from the package's route through the host's request (so the host's sign-in and headers hold): a PDF
 * drawn by the host's pdf.js with the page's marks and its text selectable (the browser's own viewer, at the page, when
 * there's no pdf.js), a picture with its marks over it, and anything else only downloaded.
 */
function Original({ document: d, page, marks, onSelection }: {
  document: DocumentInfo;
  page: number;
  marks: PageMark[];
  onSelection?: (selection: PageSelection | null) => void;
}) {
  const t = useDocumentsTexts();
  const request = useAreaRequest('documents');
  // Shown as the document's own kind, whatever the response said, so nothing else (HTML, SVG) renders on this site.
  const type = shownType(d.kind);
  const shown = type != null;
  const [file, setFile] = useState<{ url: string; bytes: Uint8Array } | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!shown) return;
    let made: string | null = null;
    let stopped = false;
    request<HostFile>(`/${d.id}/file`, { as: 'file' })
      .then(async (got) => {
        const bytes = new Uint8Array(await got.blob.arrayBuffer());
        if (stopped) return;
        made = URL.createObjectURL(new Blob([bytes], { type: type! }));
        setFile({ url: made, bytes });
      })
      .catch((e) => !stopped && setError(errorText(e)));
    return () => {
      stopped = true;
      if (made) URL.revokeObjectURL(made);
    };
  }, [shown, type, d.id, request]);
  const pdf = usePdfDocument(d.kind === 'pdf' && file ? file.bytes : null);

  if (!shown) {
    return (
      <Text textStyle="sm" color="fg.muted">
        {t('viewer.noPreview', { kind: t(`kinds.${d.kind}`) })}
      </Text>
    );
  }

  const waiting = !file && !error;
  return (
    <Panel title={t('viewer.original')} loading={waiting || (d.kind === 'pdf' && file != null && pdf === undefined)} data-testid="document-original">
      <InlineAlert tone="danger">{error}</InlineAlert>
      {file && d.kind === 'pdf' && pdf && (
        <Box overflowX="auto" py="1">
          <PdfPageView doc={pdf} page={page} marks={marks} label={t('viewer.pageImage', { page })} onSelection={onSelection} />
        </Box>
      )}
      {file && d.kind === 'pdf' && pdf === null && (
        <Stack gap="2">
          <Text textStyle="xs" color="fg.muted">{t('viewer.browserViewer')}</Text>
          {/* A new frame for each page, so the browser's viewer opens at it. */}
          <chakra.iframe key={page} src={`${file.url}#page=${page}`} title={d.name} w="full" h="70vh" borderWidth="1px" borderColor="border.muted" rounded="l2" />
        </Stack>
      )}
      {file && d.kind !== 'pdf' && (
        <Box position="relative" display="inline-block" maxW="full" data-testid="document-canvas">
          <chakra.img src={file.url} alt={d.name} maxW="full" rounded="l2" display="block" />
          {marks.flatMap((m) =>
            m.boxes.map((b, i) => (
              <Box key={`${m.kind}:${m.id}:${i}`} position="absolute" pointerEvents="none" borderRadius="2px" data-mark={m.kind}
                {...(m.kind === 'figure' ? { outline: '2px solid', outlineColor: 'accent.solid' } : { bg: m.kind === 'passage' ? 'accent.solid/25' : 'orange.solid/30' })}
                style={{ left: `${b.x * 100}%`, top: `${b.y * 100}%`, width: `${b.width * 100}%`, height: `${b.height * 100}%` }} />
            )),
          )}
        </Box>
      )}
    </Panel>
  );
}

function DownloadButton({ document: d }: { document: DocumentInfo }) {
  const t = useDocumentsTexts();
  const download = useApiDownload('documents');
  const [busy, setBusy] = useState(false);
  return (
    <Button
      size="sm"
      variant="secondary"
      loading={busy}
      onClick={async () => {
        setBusy(true);
        try {
          await download(`/${d.id}/file?download=true`, {}, d.name);
        } catch (e) {
          notify.error(errorText(e));
        } finally {
          setBusy(false);
        }
      }}
    >
      <Download />
      {t('download')}
    </Button>
  );
}

/** A document's state as a pill, for a host that lists documents its own way. */
export function DocumentStatusPill({ status }: { status: string }) {
  const t = useDocumentsTexts();
  const key = `statuses.${status}`;
  const text = t(key);
  const tone = status === 'ready' ? 'success' : status === 'failed' ? 'danger' : status === 'waiting' ? 'warning' : 'info';
  return <StatusPill tone={tone}>{text !== key ? text : status}</StatusPill>;
}
