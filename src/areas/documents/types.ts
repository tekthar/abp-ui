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

// AbpDocuments 0.12.0's parts for the viewer's second round: boxes on a page, passages, figures and notes.

/** A rectangle on a page: 0 to 1 from its top left, as the page is shown (its crop box, its rotation applied). */
export type DocumentBox = Schemas['DocumentBox'];
/** A passage of a page: its range of the page's text (null for a figure's), its boxes on a PDF page, its figure. */
export type DocumentPassage = Schemas['DocumentPassagePlace'];
/** A figure on a page: its label and caption, its box (null for Word), and what a model said it shows. */
export type DocumentFigure = Schemas['DocumentFigureInfo'];
/** A page with its size in points (PDF), its passages and its figures. */
export type DocumentPageView = DocumentPageText;
/** A person's note on a page: on a range of its text, on boxes on it, or on a figure. */
export type DocumentNote = Schemas['DocumentNoteInfo'];
/** A page's notes, and whether the person may add one. */
export type DocumentNotes = Schemas['DocumentNotes'];
/** What a new note is on and says. */
export type NewDocumentNote = Schemas['AddNoteInput'];
