import { useEffect, useRef, useState } from 'react';
import { Dialog, HStack, Portal, Stack, Text } from '@chakra-ui/react';
import { Button, errorText, InlineAlert, useAbpLocale, useAreaRequest, useCan } from '@abpjs/ui';
import { isNoticeRefusal, NoticeBody, PRIVACY_NOTICE_HREF } from './Notice';
import { useGuardNs } from './texts';
import type { MyPrivacyDto, PrivacyNoticeDto } from './types';

export interface PrivacyNoticePromptProps {
  /** The host's page for the notice, linked from the dialog; `/privacy` by default. */
  noticeHref?: string;
}

/**
 * Asks someone signed in to accept the privacy notice when it changed since they last did: the notice in their
 * language, a link to its page, and "Accept". It can't be dismissed, except by a site admin (`guard.site.admin`:
 * "Later"), who may have to fix the notice first. A site without a notice, or that turned it off, asks nothing. Mount
 * it once, in the host's frame, so a "Later" lasts until the page is loaded again.
 */
export function PrivacyNoticePrompt({ noticeHref = PRIVACY_NOTICE_HREF }: PrivacyNoticePromptProps) {
  const t = useGuardNs('privacyNotice');
  const { locale } = useAbpLocale();
  const request = useAreaRequest('guard');
  const isAdmin = useCan()('guard.site.admin');
  const acceptRef = useRef<HTMLButtonElement>(null);
  const [notice, setNotice] = useState<PrivacyNoticeDto | null>(null);
  const [later, setLater] = useState(false);
  const [checks, setChecks] = useState(0);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    let current = true;
    const ask = async () => {
      const mine = await request<MyPrivacyDto>('/me/privacy');
      if (!mine?.needsAcceptance) return null;
      return (await request<PrivacyNoticeDto | undefined>(`/privacy-notice?${new URLSearchParams({ language: locale })}`)) ?? null;
    };
    ask().then(
      (found) => {
        if (current) setNotice(found);
      },
      () => {
        // Turned off (404), or not reachable now: nothing is asked. Signing up and request forms still need it.
      },
    );
    return () => {
      current = false;
    };
  }, [request, locale, checks]);

  async function accept() {
    if (!notice) return;
    setBusy(true);
    setProblem(null);
    try {
      await request<MyPrivacyDto>('/me/privacy/accept', { method: 'POST', body: { version: notice.version } });
      setNotice(null);
    } catch (e) {
      // A newer version came out while this one was read: that one is shown, to read and accept.
      if (isNoticeRefusal(e)) {
        setProblem(t('changed'));
        setChecks((n) => n + 1);
      } else {
        setProblem(errorText(e));
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog.Root
      role="alertdialog"
      open={notice != null && !later}
      closeOnEscape={false}
      closeOnInteractOutside={false}
      initialFocusEl={() => acceptRef.current}
      size="lg"
      placement="center"
      scrollBehavior="inside"
    >
      <Portal>
        <Dialog.Backdrop />
        <Dialog.Positioner>
          <Dialog.Content data-testid="privacy-notice-prompt">
            <Dialog.Header>
              <Dialog.Title>{t('promptTitle')}</Dialog.Title>
            </Dialog.Header>
            <Dialog.Body>
              {notice && (
                <Stack gap="field">
                  <Text>{t('promptHint')}</Text>
                  <NoticeBody notice={notice} pageHref={noticeHref} />
                  <InlineAlert tone="warning">{problem}</InlineAlert>
                  {isAdmin && (
                    <Text textStyle="caption" color="fg.muted">
                      {t('laterHint')}
                    </Text>
                  )}
                </Stack>
              )}
            </Dialog.Body>
            <Dialog.Footer>
              <HStack>
                {isAdmin && (
                  <Button variant="secondary" onClick={() => setLater(true)} disabled={busy}>
                    {t('later')}
                  </Button>
                )}
                <Button ref={acceptRef} variant="primary" loading={busy} onClick={() => void accept()}>
                  {t('accept')}
                </Button>
              </HStack>
            </Dialog.Footer>
          </Dialog.Content>
        </Dialog.Positioner>
      </Portal>
    </Dialog.Root>
  );
}
