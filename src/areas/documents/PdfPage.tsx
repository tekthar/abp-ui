import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Box, chakra } from '@chakra-ui/react';
import { useHost, type HostPdf } from '@abpjs/ui';
import { boxesOf, type PageBox } from './rules';

// The few parts of pdf.js the viewer uses, so the package needs no pdfjs-dist types (the host gives the module).
interface PdfViewport {
  width: number;
  height: number;
  scale: number;
}
interface PdfPageProxy {
  getViewport(options: { scale: number }): PdfViewport;
  render(options: { canvas: HTMLCanvasElement; canvasContext: CanvasRenderingContext2D; viewport: PdfViewport; transform?: number[] }): { promise: Promise<void>; cancel(): void };
  streamTextContent(): ReadableStream;
}
export interface PdfDocument {
  numPages: number;
  getPage(page: number): Promise<PdfPageProxy>;
  destroy(): Promise<void>;
}
interface PdfJs {
  getDocument(source: { data: Uint8Array; isEvalSupported?: boolean; maxImageSize?: number }): { promise: Promise<PdfDocument>; destroy(): Promise<void> };
  GlobalWorkerOptions: { workerSrc: string };
  TextLayer: new (options: { textContentSource: ReadableStream; container: HTMLElement; viewport: PdfViewport }) => { render(): Promise<void>; cancel(): void };
}

let loading: { from: HostPdf; module: Promise<PdfJs | null> } | null = null;

/** pdf.js as the host gives it, once per host setting: null when the host gives none or it can't be loaded. */
function loadPdfJs(pdf: HostPdf | undefined): Promise<PdfJs | null> {
  if (!pdf) return Promise.resolve(null);
  if (loading?.from === pdf) return loading.module;
  const module = (async () => {
    try {
      const lib = (await pdf.load()) as Partial<PdfJs> & { default?: PdfJs };
      const js = (lib.getDocument ? lib : lib.default) as PdfJs | undefined;
      if (!js?.getDocument) return null;
      if (pdf.workerSrc) js.GlobalWorkerOptions.workerSrc = pdf.workerSrc;
      else if (pdf.loadWorker) await pdf.loadWorker();
      return js;
    } catch {
      return null;
    }
  })();
  loading = { from: pdf, module };
  return module;
}

/**
 * A PDF's bytes opened with the host's pdf.js: undefined while it opens, null when there's no pdf.js (the viewer then
 * shows the browser's own viewer), else the document, closed when the bytes change or the viewer goes.
 */
export function usePdfDocument(bytes: Uint8Array | null): PdfDocument | null | undefined {
  const host = useHost();
  const [doc, setDoc] = useState<PdfDocument | null | undefined>(undefined);
  useEffect(() => {
    if (!bytes) return;
    let stopped = false;
    let opened: PdfDocument | null = null;
    void loadPdfJs(host.pdf).then(async (js) => {
      if (stopped) return;
      if (!js) {
        setDoc(null);
        return;
      }
      try {
        // pdf.js takes the bytes over, so it gets a copy. The file is someone's upload: its fonts never compile to code
        // (isEvalSupported), and a picture past the server's MaxImagePixels isn't drawn.
        opened = await js.getDocument({ data: bytes.slice(), isEvalSupported: false, maxImageSize: 40_000_000 }).promise;
        if (stopped) void opened.destroy();
        else setDoc(opened);
      } catch {
        if (!stopped) setDoc(null);
      }
    });
    return () => {
      stopped = true;
      if (opened) void opened.destroy();
    };
  }, [bytes, host.pdf]);
  return doc;
}

/** Boxes drawn over the page: the cited passage's, the notes', the chosen figure's. */
export interface PageMark {
  id: string;
  kind: 'passage' | 'note' | 'figure';
  boxes: PageBox[];
  /** The one the view scrolls to. */
  focus?: boolean;
  label?: string;
}

/** What a reader selected on the page: its words and their boxes. */
export interface PageSelection {
  quote: string;
  boxes: PageBox[];
}

/** How each mark looks: the passage in the accent, notes in amber, the chosen figure outlined. */
const LOOK = {
  passage: { bg: 'accent.solid/25' },
  note: { bg: 'orange.solid/30' },
  figure: { outline: '2px solid', outlineColor: 'accent.solid', outlineOffset: '2px' },
} as const;

/**
 * One page of a PDF as pdf.js draws it: the page on a canvas at the column's width (sharp on dense screens), pdf.js's
 * text layer over it so its words can be selected, and the marks' boxes between them. The marked box to focus is
 * scrolled into view once the page is drawn. A selection on the page is reported with its boxes on the page.
 */
export function PdfPageView({ doc, page, marks, label, onSelection, children }: {
  doc: PdfDocument;
  page: number;
  marks: PageMark[];
  label: string;
  onSelection?: (selection: PageSelection | null) => void;
  children?: ReactNode;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const text = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [size, setSize] = useState<{ width: number; height: number; scale: number } | null>(null);
  const [drawn, setDrawn] = useState(0);

  useEffect(() => {
    const el = frame.current?.parentElement;
    if (!el) return;
    const fit = () => setWidth(Math.floor(el.clientWidth));
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (width <= 0) return;
    let stopped = false;
    let task: { cancel(): void } | null = null;
    let layer: { cancel(): void } | null = null;
    void (async () => {
      const proxy = await doc.getPage(page);
      if (stopped) return;
      const base = proxy.getViewport({ scale: 1 });
      const viewport = proxy.getViewport({ scale: width / base.width });
      const c = canvas.current, t = text.current;
      if (!c || !t) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 3);
      c.width = Math.floor(viewport.width * dpr);
      c.height = Math.floor(viewport.height * dpr);
      c.style.width = `${viewport.width}px`;
      c.style.height = `${viewport.height}px`;
      setSize({ width: viewport.width, height: viewport.height, scale: viewport.scale });
      const render = proxy.render({ canvas: c, canvasContext: c.getContext('2d')!, viewport, transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : undefined });
      task = render;
      try {
        await render.promise;
      } catch {
        return;
      }
      if (stopped) return;
      t.replaceChildren();
      t.style.setProperty('--total-scale-factor', String(viewport.scale));
      const js = (await loading?.module) ?? null;
      if (js && !stopped) {
        const tl = new js.TextLayer({ textContentSource: proxy.streamTextContent(), container: t, viewport });
        layer = tl;
        try {
          await tl.render();
        } catch {
          // A page drawn without its text layer can still be read and marked.
        }
      }
      if (!stopped) setDrawn((n) => n + 1);
    })();
    return () => {
      stopped = true;
      task?.cancel();
      layer?.cancel();
    };
  }, [doc, page, width]);

  // Once drawn, the focused mark comes into view.
  const focusKey = marks.filter((m) => m.focus).map((m) => m.id).join(',');
  useEffect(() => {
    if (!drawn || !focusKey) return;
    frame.current?.querySelector('[data-focus="true"]')?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, [drawn, focusKey]);

  function readSelection() {
    if (!onSelection) return;
    const sel = window.getSelection();
    const f = frame.current;
    if (!sel || sel.isCollapsed || sel.rangeCount === 0 || !f || !text.current?.contains(sel.anchorNode)) {
      onSelection(null);
      return;
    }
    const quote = sel.toString().trim();
    const boxes = boxesOf(sel.getRangeAt(0).getClientRects(), f.getBoundingClientRect());
    onSelection(quote && boxes.length ? { quote, boxes } : null);
  }

  return (
    <Box ref={frame} position="relative" w={size ? `${size.width}px` : 'full'} h={size ? `${size.height}px` : undefined} minH={size ? undefined : '60vh'}
      bg="white" boxShadow="sm" borderWidth="1px" borderColor="border.muted" mx="auto" dir="ltr" data-testid="document-canvas" role="region" aria-label={label}
      onPointerUp={readSelection} onKeyUp={readSelection}>
      <chakra.canvas ref={canvas} display="block" />
      {marks.flatMap((m) =>
        m.boxes.map((b, i) => (
          <Box key={`${m.kind}:${m.id}:${i}`} position="absolute" pointerEvents="none" borderRadius="2px" data-mark={m.kind}
            data-focus={m.focus && i === 0 ? 'true' : undefined} title={m.label} {...LOOK[m.kind]}
            style={{ left: `${b.x * 100}%`, top: `${b.y * 100}%`, width: `${b.width * 100}%`, height: `${b.height * 100}%` }} />
        )),
      )}
      <chakra.div ref={text} className="textLayer" position="absolute" inset="0" overflow="clip" lineHeight="1" zIndex="1"
        css={{
          '--scale-round-x': '1px',
          '--scale-round-y': '1px',
          '--min-font-size': '1',
          '--text-scale-factor': 'calc(var(--total-scale-factor) * var(--min-font-size))',
          '--min-font-size-inv': 'calc(1 / var(--min-font-size))',
          textSizeAdjust: 'none',
          forcedColorAdjust: 'none',
          '& :is(span, br)': { color: 'transparent', position: 'absolute', whiteSpace: 'pre', cursor: 'text', transformOrigin: '0% 0%', userSelect: 'text' },
          '& > :not(.markedContent), & .markedContent span:not(.markedContent)': {
            '--font-height': '0',
            fontSize: 'calc(var(--text-scale-factor) * var(--font-height))',
            '--scale-x': '1',
            '--rotate': '0deg',
            transform: 'rotate(var(--rotate)) scaleX(var(--scale-x)) scale(var(--min-font-size-inv))',
          },
          '& .markedContent': { display: 'contents' },
          '& ::selection': { background: 'accent.solid/30' },
          '& .endOfContent': { display: 'block', position: 'absolute', inset: '100% 0 0', zIndex: '0', cursor: 'default', userSelect: 'none' },
        }} />
      {children}
    </Box>
  );
}
