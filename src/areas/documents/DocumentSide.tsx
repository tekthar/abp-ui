import { useEffect, useState } from 'react';
import { HStack, Stack, Text, Textarea, chakra } from '@chakra-ui/react';
import { MessageSquarePlus, Pencil, Sparkles, Trash2 } from 'lucide-react';
import { Button, errorText, IconButton, InlineAlert, notify, Panel, StatusPill, useAreaRequest, useConfirm, useFormatters, type HostFile } from '@abpjs/ui';
import { useDocumentsTexts } from './texts';
import type { DocumentBox, DocumentFigure, DocumentNote, NewDocumentNote } from './types';

/** A figure's picture through the host's request, as a local copy shown as an image. */
function FigureImage({ documentId, figure }: { documentId: string; figure: DocumentFigure }) {
  const request = useAreaRequest('documents');
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let made: string | null = null;
    let stopped = false;
    const type = ['image/png', 'image/jpeg', 'image/gif', 'image/webp'].includes(figure.contentType ?? '') ? figure.contentType! : 'image/png';
    request<HostFile>(`/${documentId}/figures/${figure.id}/image`, { as: 'file' })
      .then((file) => {
        if (stopped) return;
        made = URL.createObjectURL(new Blob([file.blob], { type }));
        setUrl(made);
      })
      .catch(() => undefined);
    return () => {
      stopped = true;
      if (made) URL.revokeObjectURL(made);
    };
  }, [request, documentId, figure.id, figure.contentType]);
  return url ? (
    <chakra.img src={url} alt={figure.caption ?? figure.label} maxH="32" maxW="full" objectFit="contain" borderRadius="l1" borderWidth="1px" borderColor="border.muted" bg="white" />
  ) : (
    <chakra.div h="20" borderRadius="l1" bg="bg.muted" aria-hidden />
  );
}

/**
 * The page's figures: each with its label, kind, caption and picture, what a model said it shows (plainly marked as a
 * model's, with which), the text inside it, or why it isn't described. Choosing one marks it on the page; a reader who
 * may note adds a note on it.
 */
export function FiguresPanel({ documentId, figures, chosen, onChoose, mayNote, onNote }: {
  documentId: string;
  figures: DocumentFigure[];
  chosen: string | null;
  onChoose: (id: string | null) => void;
  mayNote: boolean;
  onNote: (figure: DocumentFigure) => void;
}) {
  const t = useDocumentsTexts();
  return (
    <Panel title={t('figures.title')} description={t('figures.hint')} data-testid="document-figures">
      <Stack gap="3" as="ul" listStyleType="none" ps="0" m="0">
        {figures.map((f) => {
          const on = f.id === chosen;
          return (
            <chakra.li key={f.id} borderWidth={on ? '2px' : '1px'} borderColor={on ? 'border.accent' : 'border.muted'} borderRadius="l2" p="3" data-figure={f.id}>
              <Stack gap="2">
                <HStack gap="2" justify="space-between" wrap="wrap">
                  <chakra.button type="button" onClick={() => onChoose(on ? null : f.id)} aria-pressed={on} textAlign="start" fontWeight="semibold" textStyle="sm"
                    cursor="pointer" focusVisibleRing="outside" borderRadius="l1" _hover={{ color: 'fg.link' }}>
                    {f.label}
                  </chakra.button>
                  {f.kind && <StatusPill tone="neutral" dot={false}>{t(`figures.kinds.${f.kind}`)}</StatusPill>}
                </HStack>
                <FigureImage documentId={documentId} figure={f} />
                {f.caption && <Text textStyle="sm" dir="auto">{f.caption}</Text>}
                {f.description ? (
                  <Stack gap="1" p="2" borderRadius="l1" bg="bg.subtle">
                    <HStack gap="1" textStyle="xs" color="fg.muted">
                      <Sparkles size={12} aria-hidden />
                      <Text as="span">{f.describedBy ? t('figures.describedBy', { model: f.describedBy }) : t('figures.described')}</Text>
                    </HStack>
                    <Text textStyle="sm" dir="auto">{f.description}</Text>
                  </Stack>
                ) : f.problem ? (
                  <Text textStyle="xs" color="fg.warning">{t('figures.notDescribed', { why: f.problem })}</Text>
                ) : null}
                {f.textInside && (
                  <Stack gap="0.5">
                    <Text textStyle="xs" color="fg.muted">{t('figures.textInside')}</Text>
                    <Text textStyle="xs" dir="auto" whiteSpace="pre-wrap">{f.textInside}</Text>
                  </Stack>
                )}
                <HStack gap="2" wrap="wrap">
                  <Button size="xs" variant="ghost" onClick={() => onChoose(on ? null : f.id)} disabled={!f.box}>{on ? t('figures.hide') : t('figures.show')}</Button>
                  {mayNote && (
                    <Button size="xs" variant="ghost" onClick={() => onNote(f)}>
                      <MessageSquarePlus />
                      {t('notes.add')}
                    </Button>
                  )}
                </HStack>
              </Stack>
            </chakra.li>
          );
        })}
      </Stack>
    </Panel>
  );
}

/** What a new note will be on: a selection's words (and boxes, or range), or a figure. */
export interface NoteAnchor {
  quote?: string;
  start?: number;
  length?: number;
  boxes?: DocumentBox[];
  figureId?: string;
  figureLabel?: string;
}

/**
 * The page's notes: each with who wrote it and when, the words it's on, and its text; its author or the place's
 * managers change or delete it. Choosing one marks it on the page. With a selection or a figure chosen, "Add a note".
 */
export function NotesPanel({ documentId, page, notes, mayNote, anchor, chosen, onChoose, onClearAnchor, onChanged, loading, error }: {
  documentId: string;
  page: number;
  notes: DocumentNote[];
  mayNote: boolean;
  anchor: NoteAnchor | null;
  chosen: string | null;
  onChoose: (id: string | null) => void;
  onClearAnchor: () => void;
  onChanged: () => Promise<void> | void;
  loading: boolean;
  error: string | null;
}) {
  const t = useDocumentsTexts();
  const fmt = useFormatters();
  const request = useAreaRequest('documents');
  const confirm = useConfirm();
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<{ id: string; text: string } | null>(null);

  async function add() {
    if (!anchor || !draft.trim()) return;
    setBusy(true);
    try {
      const body: NewDocumentNote = {
        page,
        text: draft.trim(),
        ...(anchor.figureId ? { figureId: anchor.figureId } : {}),
        ...(anchor.start != null && anchor.length != null ? { start: anchor.start, length: anchor.length } : {}),
        ...(anchor.boxes?.length ? { boxes: anchor.boxes } : {}),
        ...(anchor.quote ? { quote: anchor.quote } : {}),
      };
      await request(`/${documentId}/notes`, { method: 'POST', body });
      setDraft('');
      onClearAnchor();
      await onChanged();
      notify.success(t('notes.added'));
    } catch (e) {
      notify.error(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  async function save() {
    if (!editing || !editing.text.trim()) return;
    setBusy(true);
    try {
      await request(`/${documentId}/notes/${editing.id}`, { method: 'PUT', body: { text: editing.text.trim() } });
      setEditing(null);
      await onChanged();
    } catch (e) {
      notify.error(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  async function remove(note: DocumentNote) {
    if (!(await confirm({ title: t('notes.deleteTitle'), description: t('notes.deleteBody'), confirmLabel: t('notes.delete'), danger: true }))) return;
    try {
      await request(`/${documentId}/notes/${note.id}`, { method: 'DELETE' });
      if (chosen === note.id) onChoose(null);
      await onChanged();
    } catch (e) {
      notify.error(errorText(e));
    }
  }

  return (
    <Panel title={t('notes.title')} description={mayNote ? t('notes.hint') : undefined} loading={loading && notes.length === 0} data-testid="document-notes">
      <Stack gap="3">
        <InlineAlert tone="danger">{error}</InlineAlert>
        {mayNote && anchor && (
          <Stack gap="2" p="3" borderRadius="l2" bg="bg.subtle" data-testid="document-note-new">
            <Text textStyle="xs" color="fg.muted">{anchor.figureId ? t('notes.onFigure', { figure: anchor.figureLabel ?? '' }) : t('notes.onWords')}</Text>
            {anchor.quote && <Text textStyle="sm" dir="auto" fontStyle="italic" lineClamp={3}>“{anchor.quote}”</Text>}
            <Textarea size="sm" rows={3} value={draft} onChange={(e) => setDraft(e.target.value)} aria-label={t('notes.text')} placeholder={t('notes.placeholder')} autoFocus />
            <HStack gap="2" justify="flex-end">
              <Button size="xs" variant="ghost" onClick={() => { setDraft(''); onClearAnchor(); }}>{t('notes.cancel')}</Button>
              <Button size="xs" variant="primary" onClick={() => void add()} loading={busy} disabled={!draft.trim()}>{t('notes.save')}</Button>
            </HStack>
          </Stack>
        )}
        {mayNote && !anchor && <Text textStyle="xs" color="fg.muted">{t('notes.howTo')}</Text>}
        {notes.length === 0 && !loading && <Text textStyle="sm" color="fg.muted">{t('notes.none')}</Text>}
        <Stack gap="2" as="ul" listStyleType="none" ps="0" m="0">
          {notes.map((n) => {
            const on = n.id === chosen;
            return (
              <chakra.li key={n.id} borderWidth={on ? '2px' : '1px'} borderColor={on ? 'orange.solid' : 'border.muted'} borderRadius="l2" p="3" data-note={n.id}>
                <Stack gap="1.5">
                  <HStack gap="2" justify="space-between">
                    <chakra.button type="button" onClick={() => onChoose(on ? null : n.id)} aria-pressed={on} textAlign="start" textStyle="xs" color="fg.muted"
                      cursor="pointer" focusVisibleRing="outside" borderRadius="l1">
                      {/* The name in its own direction, so a Latin name beside an Arabic date keeps its place. */}
                      <bdi>{n.authorName || t('notes.someone')}</bdi>
                      {' · '}
                      <bdi>{fmt.dateTime(n.editedAt ?? n.createdAt, { dateStyle: 'medium', timeStyle: 'short' })}</bdi>
                      {n.editedAt ? ` · ${t('notes.edited')}` : ''}
                    </chakra.button>
                    {n.mayChange && editing?.id !== n.id && (
                      <HStack gap="0">
                        <IconButton size="xs" variant="ghost" aria-label={t('notes.edit')} onClick={() => setEditing({ id: n.id, text: n.text })}><Pencil /></IconButton>
                        <IconButton size="xs" variant="ghost" danger aria-label={t('notes.delete')} onClick={() => void remove(n)}><Trash2 /></IconButton>
                      </HStack>
                    )}
                  </HStack>
                  {n.quote && <Text textStyle="xs" dir="auto" fontStyle="italic" color="fg.muted" lineClamp={2}>“{n.quote}”</Text>}
                  {editing?.id === n.id ? (
                    <Stack gap="2">
                      <Textarea size="sm" rows={3} value={editing.text} onChange={(e) => setEditing({ id: n.id, text: e.target.value })} aria-label={t('notes.text')} autoFocus />
                      <HStack gap="2" justify="flex-end">
                        <Button size="xs" variant="ghost" onClick={() => setEditing(null)}>{t('notes.cancel')}</Button>
                        <Button size="xs" variant="primary" onClick={() => void save()} loading={busy} disabled={!editing.text.trim()}>{t('notes.save')}</Button>
                      </HStack>
                    </Stack>
                  ) : (
                    <Text textStyle="sm" dir="auto" whiteSpace="pre-wrap">{n.text}</Text>
                  )}
                </Stack>
              </chakra.li>
            );
          })}
        </Stack>
      </Stack>
    </Panel>
  );
}
