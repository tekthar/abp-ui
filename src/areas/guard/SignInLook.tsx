import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { Box, chakra, Grid, HStack, Input, Popover, Portal, Stack, Text } from '@chakra-ui/react';
import { Check, ImageUp, Pipette, RotateCcw, Trash2 } from 'lucide-react';
import {
  Button,
  Field,
  HostSlot,
  InlineAlert,
  notify,
  PageHeader,
  Panel,
  SaveBar,
  SegmentedControl,
  TranslatedInput,
  errorText,
  useApiQuery,
  useAreaRequest,
  useHost,
  type NamesValue,
} from '@abpjs/ui';
import { useGuardNs } from './texts';
import type { SignInLook, SignInPicture } from './types';

export type SignInLayout = 'split' | 'card' | 'plain';

/** The look as it's being edited: what the server saves (`SignInLookInput`). */
export interface SignInLookDraft {
  layout: SignInLayout;
  imageSide: 'start' | 'end';
  image: string | null;
  focusX: number;
  focusY: number;
  logo: string | null;
  headline: NamesValue;
  message: NamesValue;
  color: string | null;
  background: string | null;
}

/** The draft with each picture's address, for a preview: null where the picture can't be shown yet. */
export interface SignInLookView extends SignInLookDraft {
  imageUrl: string | null;
  logoUrl: string | null;
}

/** A colour to choose: `#rrggbb` and its name. */
export interface SignInSwatch {
  hex: string;
  name: string;
}

export interface SignInLookScreenProps {
  /**
   * The host's own photo (its `ISignInPictures.DefaultImage`), for the photo picker and the preview when the look names
   * none. Without it, the saved look's picture address stands in while the saved look names none.
   */
  defaultImageUrl?: string;
  /** The brand colours offered, in the host's order; the area's own by default. */
  brandColours?: SignInSwatch[];
  /** The backgrounds offered for the centred layout; the area's own by default. */
  backgrounds?: SignInSwatch[];
  /** Told after the look is saved. */
  onChanged?: () => void | Promise<void>;
}

const BRAND: [string, string][] = [['indigo', '#1c30b2'], ['teal', '#00676c'], ['sky', '#215f7f'], ['violet', '#563bb8'], ['emerald', '#216548'],
  ['burgundy', '#7a2638'], ['orange', '#894400'], ['slate', '#384555']];
const BACKGROUNDS: [string, string][] = [['light', '#f7f7f5'], ['sand', '#f5e9dc'], ['lightSky', '#e1edf5'], ['lightIndigo', '#e5eaff'], ['lightEmerald', '#e2efe8'],
  ['navy', '#122056'], ['deepTeal', '#00373a']];
const ACCEPT = 'image/png,image/jpeg,image/webp';
const HEX = /^#?[0-9a-f]{6}$/i;

/** `#rrggbb`, lower case. */
const fullHex = (hex: string) => (hex.startsWith('#') ? hex : `#${hex}`).toLowerCase();

/** Whether a colour is dark enough for white on it (its relative luminance). */
function isDark(hex: string): boolean {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(fullHex(hex).slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 0.4;
}

function draftOf(look: SignInLook): SignInLookDraft {
  return {
    layout: look.layout === 'card' || look.layout === 'split' ? look.layout : 'plain',
    imageSide: look.imageSide === 'start' ? 'start' : 'end',
    image: look.image,
    focusX: Number(look.focusX),
    focusY: Number(look.focusY),
    logo: look.logo,
    headline: { ...look.headline },
    message: { ...look.message },
    color: look.color ?? null,
    background: look.background ?? null,
  };
}

/**
 * The sign-in page's look (AbpGuard 0.16.0), for a site's admins: its layout (the form alone and centred, beside a
 * photo, or on a card over it), the photo and the point of it kept in view, a logo, a brand colour and a background,
 * and a headline and a line in each language; a preview draws it as it will be. Pictures are uploaded first and named
 * by the look when it's saved; saving is the server's sensitive action, answered by the host's step-up through its
 * request. The host's own page (its frame, its words) draws the preview through the `guard.signInLook.preview` slot,
 * and its own actions (a brand file to import) go in `guard.signInLook.actions`, which can change the draft
 * (`apply(patch, pictures?)`, the pictures it uploaded itself shown before saving).
 */
export function SignInLookScreen({ defaultImageUrl, brandColours, backgrounds, onChanged }: SignInLookScreenProps) {
  const t = useGuardNs('signInLook');
  const request = useAreaRequest('guard');
  const look = useApiQuery<SignInLook>('guard', '/sign-in/look');
  // The host's own page as the preview, when it gives one; else the area's outline of it.
  const hostPreview = Boolean(useHost().slots?.['guard.signInLook.preview']);
  const [draft, setDraft] = useState<SignInLookDraft | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Where each picture can be seen: the saved look's, and an upload's preview address until the look names it.
  const [previews, setPreviews] = useState<Record<string, string | null>>({});
  // The host's own photo, as first seen: the saved look's address while it names no photo.
  const [hostPhoto, setHostPhoto] = useState<string | null>(defaultImageUrl ?? null);

  useEffect(() => {
    if (!look.data) return;
    setDraft(draftOf(look.data));
    if (!defaultImageUrl && !look.data.image && look.data.imageUrl) setHostPhoto(look.data.imageUrl);
  }, [look.data, defaultImageUrl]);

  const swatches = (given: SignInSwatch[] | undefined, own: [string, string][]): SignInSwatch[] =>
    given ?? own.map(([key, hex]) => ({ hex, name: t(`colours.${key}`) }));
  const brand = useMemo(() => swatches(brandColours, BRAND), [brandColours, t]); // eslint-disable-line react-hooks/exhaustive-deps
  const grounds = useMemo(() => swatches(backgrounds, BACKGROUNDS), [backgrounds, t]); // eslint-disable-line react-hooks/exhaustive-deps

  const saved = look.data ? draftOf(look.data) : null;
  const changed = !!draft && !!saved && JSON.stringify(draft) !== JSON.stringify(saved);
  const set = (patch: Partial<SignInLookDraft>) => setDraft((d) => (d ? { ...d, ...patch } : d));

  /** A picture's address: the saved look's for the file it names, else an upload's preview; null when there's none. */
  const pictureUrl = (file: string | null, kind: 'image' | 'logo'): string | null => {
    if (!file) return kind === 'image' ? hostPhoto : null;
    if (file in previews) return previews[file];
    if (look.data && kind === 'image' && look.data.image === file) return look.data.imageUrl;
    if (look.data && kind === 'logo' && look.data.logo === file) return look.data.logoUrl;
    return null;
  };

  async function save() {
    if (!draft) return;
    setBusy(true);
    setError(null);
    try {
      look.setData(await request<SignInLook>('/sign-in/look', { method: 'PUT', body: draft }));
      notify.success(t('saved'));
      await onChanged?.();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  async function upload(file: File, logo: boolean): Promise<SignInPicture | null> {
    setError(null);
    const form = new FormData();
    form.append('file', file);
    try {
      const picture = await request<SignInPicture>(`/sign-in/images?logo=${logo}`, { method: 'POST', body: form });
      setPreviews((p) => ({ ...p, [picture.file]: picture.previewUrl ?? null }));
      return picture;
    } catch (e) {
      setError(errorText(e));
      return null;
    }
  }

  /**
   * A host's change to the draft (its own actions: a brand file imported), unsaved; `pictures` it uploaded itself through
   * `/sign-in/images` are shown at their preview addresses until the look names them.
   */
  const apply = (patch: Partial<SignInLookDraft>, pictures: SignInPicture[] = []) => {
    if (pictures.length) setPreviews((p) => ({ ...p, ...Object.fromEntries(pictures.map((x) => [x.file, x.previewUrl ?? null])) }));
    set(patch);
  };

  const view: SignInLookView | null = draft && { ...draft, imageUrl: pictureUrl(draft.image, 'image'), logoUrl: pictureUrl(draft.logo, 'logo') };

  if (look.error && !look.data) return <InlineAlert tone="danger">{look.error}</InlineAlert>;

  return (
    <Stack gap="section" pb="24" data-testid="signin-look-screen">
      <PageHeader
        title={t('title')}
        description={t('subtitle')}
        actions={draft ? <HostSlot name="guard.signInLook.actions" context={{ draft, apply }} /> : null}
      />
      <Grid templateColumns={{ base: '1fr', xl: 'minmax(22rem, 30rem) minmax(0, 1fr)' }} gap="section" alignItems="start">
        <Panel data-testid="signin-look" loading={!draft}>
          {draft && (
            <Stack gap="6">
              <Field label={t('layout')} helperText={t(`layoutHint.${draft.layout}`)}>
                <SegmentedControl<SignInLayout>
                  aria-label={t('layout')}
                  fitted
                  value={draft.layout}
                  onValueChange={(layout) => set({ layout })}
                  items={(['plain', 'split', 'card'] as const).map((value) => ({ value, label: t(`layouts.${value}`) }))}
                />
              </Field>

              {draft.layout !== 'plain' && (
                <>
                  <Field label={t('side')} helperText={draft.layout === 'card' ? t('sideHintCard') : undefined}>
                    <SegmentedControl<'start' | 'end'>
                      aria-label={t('side')}
                      fitted
                      value={draft.imageSide}
                      onValueChange={(imageSide) => set({ imageSide })}
                      items={[
                        { value: 'start', label: t('sides.start') },
                        { value: 'end', label: t('sides.end') },
                      ]}
                    />
                  </Field>

                  <Field label={t('photo')} helperText={t('photoHint')}>
                    <Stack gap="3">
                      {view?.imageUrl ? (
                        <FocusPicker src={view.imageUrl} x={draft.focusX} y={draft.focusY} onChange={(focusX, focusY) => set({ focusX, focusY })} label={t('focus')} />
                      ) : (
                        <Text textStyle="caption" color="fg.muted">
                          {draft.image ? t('shownOnceSaved') : t('noPhoto')}
                        </Text>
                      )}
                      {view?.imageUrl && (
                        <Text textStyle="caption" color="fg.muted">
                          {t('focusHint')}
                        </Text>
                      )}
                      <HStack gap="2" wrap="wrap">
                        <PictureButton
                          onPicked={async (file) => {
                            const picture = await upload(file, false);
                            if (picture) set({ image: picture.file, focusX: 50, focusY: 50 });
                          }}
                        >
                          {draft.image ? t('replacePhoto') : t('uploadPhoto')}
                        </PictureButton>
                        {draft.image && (
                          <Button variant="ghost" size="sm" onClick={() => set({ image: null, focusX: 50, focusY: 50 })}>
                            <RotateCcw size={14} aria-hidden />
                            {t('hostPhoto')}
                          </Button>
                        )}
                      </HStack>
                    </Stack>
                  </Field>
                </>
              )}

              <Field label={t('logo')} helperText={t('logoHint')}>
                <HStack gap="3" wrap="wrap">
                  {draft.logo && (
                    <Box borderWidth="1px" borderRadius="l2" px="3" py="2" bg="bg.subtle">
                      {view?.logoUrl ? (
                        <chakra.img src={view.logoUrl} alt={t('logo')} h="8" w="auto" maxW="40" objectFit="contain" display="block" />
                      ) : (
                        <Text textStyle="caption" color="fg.muted">
                          {t('shownOnceSaved')}
                        </Text>
                      )}
                    </Box>
                  )}
                  <PictureButton
                    onPicked={async (file) => {
                      const picture = await upload(file, true);
                      if (picture) set({ logo: picture.file });
                    }}
                  >
                    {draft.logo ? t('replaceLogo') : t('uploadLogo')}
                  </PictureButton>
                  {draft.logo && (
                    <Button variant="ghost" size="sm" onClick={() => set({ logo: null })}>
                      <Trash2 size={14} aria-hidden />
                      {t('removeLogo')}
                    </Button>
                  )}
                </HStack>
              </Field>

              <Field label={t('colour')} helperText={t('colourHint')}>
                <ColourChoice label={t('colour')} value={draft.color} swatches={brand} ownLabel={t('hostColour')} onChange={(color) => set({ color })} />
              </Field>

              {draft.layout === 'plain' && (
                <Field label={t('background')} helperText={t('backgroundHint')}>
                  <ColourChoice
                    label={t('background')}
                    value={draft.background}
                    swatches={[...grounds, ...(draft.color ? [{ hex: draft.color, name: t('colours.brand') }] : [])]}
                    ownLabel={t('hostBackground')}
                    onChange={(background) => set({ background })}
                  />
                </Field>
              )}

              {draft.layout !== 'plain' && (
                <>
                  <Field label={t('headline')} helperText={t('headlineHint')}>
                    <TranslatedInput aria-label={t('headline')} value={draft.headline} onChange={(headline) => set({ headline })} suggest={false} />
                  </Field>
                  <Field label={t('message')} helperText={t('messageHint')}>
                    <TranslatedInput aria-label={t('message')} value={draft.message} onChange={(message) => set({ message })} suggest={false} />
                  </Field>
                </>
              )}

              <InlineAlert tone="danger">{error}</InlineAlert>
            </Stack>
          )}
        </Panel>

        <Box position={{ xl: 'sticky' }} top={{ xl: '4' }}>
          <Stack gap="2">
            <Text textStyle="label">{t('preview')}</Text>
            {view && (hostPreview ? <HostSlot name="guard.signInLook.preview" context={{ look: view }} /> : <LookPreview look={view} />)}
          </Stack>
        </Box>
      </Grid>
      <SaveBar open={changed} busy={busy} onSave={() => void save()} onDiscard={() => saved && setDraft(saved)} />
    </Stack>
  );
}

/**
 * The sign-in page as the look lays it out, drawn small and in outline: the photo (cropped about its point), the form's
 * place, the logo, the headline and its line in the reader's language, the colour and the background. A host draws its
 * own page in its place through `guard.signInLook.preview`.
 */
function LookPreview({ look }: { look: SignInLookView }) {
  const t = useGuardNs('signInLook');
  const host = useHost();
  const lang = host.languages?.[0]?.code;
  const pick = (names: NamesValue) => (lang && names[lang]) || Object.values(names)[0] || '';
  const headline = pick(look.headline);
  const line = pick(look.message);
  const accent = look.color ?? undefined;
  const photo = look.imageUrl ? (
    <chakra.img src={look.imageUrl} alt="" w="full" h="full" objectFit="cover" style={{ objectPosition: `${look.focusX}% ${look.focusY}%` }} display="block" />
  ) : (
    <Box w="full" h="full" bg="bg.emphasized" />
  );
  const words = (headline || line) && look.layout !== 'plain' && (
    <Stack position="absolute" insetX="6" bottom="6" gap="1" color="white" textShadow="0 1px 8px rgba(0,0,0,0.5)" pointerEvents="none">
      {headline && (
        <Text fontWeight="bold" fontSize="xl" lineHeight="short">
          {headline}
        </Text>
      )}
      {line && <Text fontSize="sm">{line}</Text>}
    </Stack>
  );
  const form = (
    <Stack gap="3" w="64" p="6" bg="bg.panel" borderRadius={look.layout === 'split' ? undefined : 'l3'} boxShadow={look.layout === 'split' ? undefined : 'lg'}>
      <HStack gap="2">
        {look.logoUrl ? (
          <chakra.img src={look.logoUrl} alt="" h="6" w="auto" maxW="32" objectFit="contain" />
        ) : (
          <Box boxSize="6" borderRadius="l2" style={{ background: accent }} bg={accent ? undefined : 'colorPalette.solid'} colorPalette="accent" />
        )}
      </HStack>
      <Box h="3" w="40" bg="bg.emphasized" borderRadius="l1" />
      <Box h="8" borderWidth="1px" borderRadius="l2" />
      <Box h="8" borderWidth="1px" borderRadius="l2" />
      <Box h="8" borderRadius="l2" style={{ background: accent }} bg={accent ? undefined : 'colorPalette.solid'} colorPalette="accent" />
    </Stack>
  );
  return (
    <Box
      position="relative"
      w="full"
      aspectRatio="16 / 10"
      overflow="hidden"
      borderRadius="l3"
      borderWidth="1px"
      boxShadow="sm"
      bg="bg.canvas"
      role="img"
      aria-label={t('preview')}
      data-testid="signin-look-preview"
      inert
    >
      {look.layout === 'split' && (
        <HStack h="full" gap="0" flexDirection={look.imageSide === 'start' ? 'row' : 'row-reverse'}>
          <Box position="relative" flex="1" h="full">
            {photo}
            {words}
          </Box>
          <Box flex="1" h="full" display="flex" alignItems="center" justifyContent="center" bg="bg.panel">
            {form}
          </Box>
        </HStack>
      )}
      {look.layout === 'card' && (
        <Box position="relative" h="full">
          {photo}
          {words}
          <Box position="absolute" insetY="0" insetStart={look.imageSide === 'start' ? undefined : '8'} insetEnd={look.imageSide === 'start' ? '8' : undefined} display="flex" alignItems="center">
            {form}
          </Box>
        </Box>
      )}
      {look.layout === 'plain' && (
        <Box h="full" display="flex" alignItems="center" justifyContent="center" style={{ background: look.background ?? undefined }} bg={look.background ? undefined : 'bg.subtle'}>
          {form}
        </Box>
      )}
    </Box>
  );
}

/**
 * The photo with the point kept in view marked on it: click or drag to move the point, or use the arrow keys (Shift for
 * bigger steps). Wherever the photo is cropped, that point stays in sight.
 */
function FocusPicker({ src, x, y, onChange, label }: { src: string; x: number; y: number; onChange: (x: number, y: number) => void; label: string }) {
  const area = useRef<HTMLDivElement>(null);
  const clamp = (v: number) => Math.max(0, Math.min(100, Math.round(v)));

  function at(e: PointerEvent<HTMLDivElement>) {
    const r = area.current?.getBoundingClientRect();
    if (!r || r.width === 0 || r.height === 0) return;
    onChange(clamp(((e.clientX - r.left) / r.width) * 100), clamp(((e.clientY - r.top) / r.height) * 100));
  }

  function key(e: KeyboardEvent<HTMLDivElement>) {
    const step = e.shiftKey ? 10 : 2;
    const moves: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    const move = moves[e.key];
    if (!move) return;
    e.preventDefault();
    onChange(clamp(x + move[0]), clamp(y + move[1]));
  }

  return (
    <Box
      ref={area}
      position="relative"
      borderRadius="l2"
      overflow="hidden"
      bg="bg.muted"
      cursor="crosshair"
      touchAction="none"
      tabIndex={0}
      role="slider"
      aria-label={label}
      aria-valuetext={`${x}%, ${y}%`}
      aria-valuenow={x}
      aria-valuemin={0}
      aria-valuemax={100}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        at(e);
      }}
      onPointerMove={(e) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) at(e);
      }}
      onKeyDown={key}
      _focusVisible={{ outline: '2px solid', outlineColor: 'colorPalette.focusRing', outlineOffset: '2px' }}
      colorPalette="accent"
      data-testid="signin-look-focus"
    >
      {/* The point is placed in the photo's own coordinates, whichever way the page reads. */}
      <Box dir="ltr">
        <chakra.img src={src} alt="" display="block" w="full" h="auto" maxH="64" objectFit="cover" draggable={false} userSelect="none" />
        <Box
          position="absolute"
          left={`${x}%`}
          top={`${y}%`}
          boxSize="7"
          transform="translate(-50%, -50%)"
          borderRadius="full"
          borderWidth="2px"
          borderColor="white"
          boxShadow="0 1px 6px rgba(0, 0, 0, 0.45), inset 0 0 0 1px rgba(0, 0, 0, 0.25)"
          pointerEvents="none"
        >
          <Box position="absolute" top="50%" left="50%" boxSize="1.5" transform="translate(-50%, -50%)" borderRadius="full" bg="white" />
        </Box>
      </Box>
    </Box>
  );
}

/** Picks a picture (PNG, JPEG or WebP) and hands it on; spins while it's sent. */
function PictureButton({ onPicked, children }: { onPicked: (file: File) => Promise<void>; children: ReactNode }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  return (
    <>
      <chakra.input
        ref={input}
        type="file"
        accept={ACCEPT}
        display="none"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          setBusy(true);
          try {
            await onPicked(file);
          } finally {
            setBusy(false);
            if (input.current) input.current.value = '';
          }
        }}
      />
      <Button variant="secondary" size="sm" loading={busy} onClick={() => input.current?.click()}>
        <ImageUp size={14} aria-hidden />
        {children}
      </Button>
    </>
  );
}

/**
 * A colour from swatches: the host's own first (none), the swatches, then "More colours…", an editor with the system's
 * colour picker and the colour as #rrggbb. The chosen one is ticked; a custom colour shows as its own swatch.
 */
function ColourChoice({ label, value, swatches, ownLabel, onChange }: {
  label: string;
  value: string | null;
  swatches: SignInSwatch[];
  ownLabel: string;
  onChange: (hex: string | null) => void;
}) {
  const t = useGuardNs('signInLook');
  const custom = value && !swatches.some((s) => s.hex === value) ? value : null;
  const [typed, setTyped] = useState(value ?? '');
  const [open, setOpen] = useState(false);
  const all = [...swatches, ...(custom ? [{ hex: custom, name: custom }] : [])];

  return (
    <HStack gap="1.5" wrap="wrap" role="radiogroup" aria-label={label}>
      <chakra.button
        type="button"
        role="radio"
        aria-checked={value === null}
        onClick={() => onChange(null)}
        title={ownLabel}
        h="8"
        px="2.5"
        borderRadius="l2"
        borderWidth={value === null ? '2px' : '1px'}
        borderColor={value === null ? 'border.accent' : 'border'}
        textStyle="xs"
        fontWeight="semibold"
        cursor="pointer"
        focusVisibleRing="outside"
        bg="bg.panel"
      >
        {ownLabel}
      </chakra.button>
      {all.map((s) => {
        const on = s.hex === value;
        return (
          <chakra.button
            key={s.hex}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={s.name}
            title={`${s.name} · ${s.hex}`}
            onClick={() => onChange(s.hex)}
            boxSize="8"
            borderRadius="full"
            style={{ background: s.hex }}
            borderWidth="1px"
            borderColor="border"
            cursor="pointer"
            focusVisibleRing="outside"
            display="inline-flex"
            alignItems="center"
            justifyContent="center"
            color={isDark(s.hex) ? 'white' : 'black'}
            outline={on ? '2px solid' : undefined}
            outlineColor={on ? 'border.accent' : undefined}
            outlineOffset="2px"
          >
            {on && <Check size={14} aria-hidden />}
          </chakra.button>
        );
      })}
      <Popover.Root
        open={open}
        onOpenChange={(e) => {
          setOpen(e.open);
          if (e.open) setTyped(value ?? '');
        }}
        positioning={{ placement: 'bottom-start' }}
      >
        <Popover.Trigger asChild>
          <Button size="xs" variant="ghost">
            <Pipette />
            {t('moreColours')}
          </Button>
        </Popover.Trigger>
        <Portal>
          <Popover.Positioner>
            <Popover.Content w="64">
              <Popover.Body>
                <Stack gap="3">
                  <Text textStyle="label">{label}</Text>
                  <HStack gap="2">
                    <chakra.input
                      type="color"
                      aria-label={t('pickColour')}
                      value={HEX.test(typed) ? fullHex(typed) : '#000000'}
                      onChange={(e) => setTyped(e.target.value)}
                      w="10"
                      h="9"
                      p="0"
                      border="none"
                      bg="transparent"
                      cursor="pointer"
                    />
                    <Input
                      size="sm"
                      dir="ltr"
                      fontFamily="mono"
                      value={typed}
                      placeholder="#1c30b2"
                      aria-label={t('hexColour')}
                      aria-invalid={typed !== '' && !HEX.test(typed) ? true : undefined}
                      onChange={(e) => setTyped(e.target.value.trim())}
                    />
                  </HStack>
                  <Button
                    size="sm"
                    variant="primary"
                    disabled={!HEX.test(typed)}
                    onClick={() => {
                      onChange(fullHex(typed));
                      setOpen(false);
                    }}
                  >
                    {t('useColour')}
                  </Button>
                </Stack>
              </Popover.Body>
            </Popover.Content>
          </Popover.Positioner>
        </Portal>
      </Popover.Root>
    </HStack>
  );
}
