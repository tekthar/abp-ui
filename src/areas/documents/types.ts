import type { components } from './api';

type Schemas = components['schemas'];

/** AbpDocuments.HttpApi's types, as its OpenAPI document gives them (`api.d.ts`). */
export type DocumentInfo = Schemas['DocumentInfo'];
export type DocumentsList = Schemas['DocumentsList'];
export type DocumentPages = Schemas['DocumentPages'];
export type DocumentPageText = Schemas['DocumentPageText'];
export type DocumentsSettings = Schemas['DocumentsSettings'];
export type DocumentsSearchResult = Schemas['SearchResult'];
export type FoundPassage = Schemas['FoundPassage'];

/** Where a document's reading stands: `queued`, `reading`, `indexing`, `ready`, `waiting` (a limit) or `failed`. */
export type DocumentStatus = 'queued' | 'reading' | 'indexing' | 'ready' | 'waiting' | 'failed';

/** Statuses still on their way to ready or failed: a list with any of them is read again. */
export const IN_PROGRESS: readonly string[] = ['queued', 'reading', 'indexing', 'waiting'];

// AbpDocuments 0.12.0's shapes for the viewer's second round, written from its spec until api.d.ts is generated again
// from a host's OpenAPI document that has them.

/** A rectangle on a page: 0 to 1 from its top left, as the page is shown (its crop box, its rotation applied). */
export interface DocumentBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** A passage of a page: its range of the page's text (null for a figure's), its boxes on a PDF page, its figure. */
export interface DocumentPassage {
  id: string;
  ordinal: number;
  start?: number | null;
  length?: number | null;
  boxes: DocumentBox[];
  figureId?: string | null;
}

/** A figure on a page: its label and caption, its box (null for Word), and what a model said it shows. */
export interface DocumentFigure {
  id: string;
  page: number;
  number: number;
  label: string;
  box?: DocumentBox | null;
  caption?: string | null;
  contentType?: string | null;
  /** chart, table, diagram, photo, map or other; null until described. */
  kind?: string | null;
  description?: string | null;
  textInside?: string | null;
  describedBy?: string | null;
  describedAt?: string | null;
  /** Why it isn't described. */
  problem?: string | null;
}

/** A page with the second round's parts: its size in points (PDF), its passages and its figures. */
export type DocumentPageView = DocumentPageText & {
  width?: number | null;
  height?: number | null;
  passages?: DocumentPassage[];
  figures?: DocumentFigure[];
};

/** A person's note on a page: on a range of its text, on boxes on it, or on a figure. */
export interface DocumentNote {
  id: string;
  documentId: string;
  page: number;
  start?: number | null;
  length?: number | null;
  boxes?: DocumentBox[] | null;
  figureId?: string | null;
  quote?: string | null;
  text: string;
  authorId?: string | null;
  authorName?: string | null;
  createdAt: string;
  editedAt?: string | null;
  mayChange: boolean;
}

/** A page's notes, and whether the person may add one. */
export interface DocumentNotes {
  items: DocumentNote[];
  mayNote: boolean;
}

/** What a new note is on and says. */
export interface NewDocumentNote {
  page: number;
  start?: number;
  length?: number;
  boxes?: DocumentBox[];
  figureId?: string;
  quote?: string;
  text: string;
}
