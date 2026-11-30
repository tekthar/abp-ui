import { useState, type ReactNode } from 'react';
import { chakra, CloseButton, Dialog, HStack, Portal, Stack } from '@chakra-ui/react';
import { Button } from '@abpjs/ui';
import { AppSetupFields, RecoveryCodesList, useAppSetup, useRecoveryCodesFile, type AppSetupProps } from './SecondFactorParts';
import { useGuardNs } from './texts';

/** A dialog of the second-factor panel: Cancel and the close button only while it may be left. */
function StepDialog({
  open,
  title,
  mayLeave,
  onLeave,
  testId,
  children,
  footer,
}: {
  open: boolean;
  title: ReactNode;
  /** False while recovery codes show: they're shown once, so the person says they've saved them. */
  mayLeave: boolean;
  onLeave: () => void;
  testId: string;
  children: ReactNode;
  footer: ReactNode;
}) {
  const t = useGuardNs('secondFactor');
  return (
    <Dialog.Root
      open={open}
      onOpenChange={(e) => !e.open && mayLeave && onLeave()}
      closeOnInteractOutside={mayLeave}
      closeOnEscape={mayLeave}
      placement="center"
      scrollBehavior="inside"
      lazyMount
      unmountOnExit
    >
      <Portal>
        <Dialog.Backdrop />
        <Dialog.Positioner>
          <Dialog.Content data-testid={testId}>
            <Dialog.Header>
              <Dialog.Title>{title}</Dialog.Title>
            </Dialog.Header>
            <Dialog.Body>
              <Stack gap="field">{children}</Stack>
            </Dialog.Body>
            <Dialog.Footer>{footer}</Dialog.Footer>
            {mayLeave && (
              <Dialog.CloseTrigger asChild>
                <CloseButton size="sm" aria-label={t('cancel')} />
              </Dialog.CloseTrigger>
            )}
          </Dialog.Content>
        </Dialog.Positioner>
      </Portal>
    </Dialog.Root>
  );
}

/** The recovery codes in a dialog's body, with Copy beside them, and the footer's Download and "I've saved them". */
function useCodesStep(codes: string[] | null, onSaved: () => void) {
  const t = useGuardNs('secondFactor.recovery');
  const file = useRecoveryCodesFile(codes ?? []);
  const body = codes && (
    <>
      <RecoveryCodesList codes={codes} />
      <chakra.div>
        <Button size="sm" variant="secondary" onClick={() => void file.copy()}>
          {t('copy')}
        </Button>
      </chakra.div>
    </>
  );
  const footer = (
    <HStack gap="2">
      <Button variant="secondary" onClick={file.download}>
        {t('download')}
      </Button>
      <Button variant="primary" onClick={onSaved} data-testid="recovery-codes-saved">
        {t('saved')}
      </Button>
    </HStack>
  );
  return { body, footer };
}

const stepped = (title: string, step: string | null) => (step ? `${title} · ${step}` : title);

export interface AppSetupDialogProps extends Pick<AppSetupProps, 'start' | 'confirm'> {
  open: boolean;
  /** The person's first second factor: its recovery codes follow, so the dialog counts two steps. */
  first: boolean;
  onCancel: () => void;
  /** Set up, and its recovery codes saved when it made some. */
  onDone: (madeCodes: boolean) => void;
}

/**
 * Setting up an authenticator app in a dialog: scan or type the key, then the first code ("1 of 2" for a first factor);
 * then, when it made them, the recovery codes, shown once, which the dialog can't be left without saying they're saved
 * ("2 of 2").
 */
export function AppSetupDialog({ open, first, start, confirm, onCancel, onDone }: AppSetupDialogProps) {
  return open ? <AppSetupSteps first={first} start={start} confirm={confirm} onCancel={onCancel} onDone={onDone} /> : null;
}

function AppSetupSteps({ first, start, confirm, onCancel, onDone }: Omit<AppSetupDialogProps, 'open'>) {
  const t = useGuardNs('secondFactor');
  const [codes, setCodes] = useState<string[] | null>(null);
  const setup = useAppSetup({
    start,
    confirm,
    onDone: (made) => {
      if (made?.length) setCodes(made);
      else onDone(false);
    },
  });
  const codesStep = useCodesStep(codes, () => onDone(true));
  const formId = 'guard-app-setup';

  // One dialog through both steps, so it doesn't close and open again between them.
  return (
    <StepDialog
      open
      title={
        codes
          ? stepped(t('recovery.saveTitle'), first ? t('step', { step: 2, count: 2 }) : null)
          : stepped(t('setup.title'), first ? t('step', { step: 1, count: 2 }) : null)
      }
      mayLeave={!codes && !setup.busy}
      onLeave={onCancel}
      testId={codes ? 'recovery-codes' : 'app-setup'}
      footer={
        codes ? codesStep.footer : (
        <HStack gap="2">
          <Button variant="cancel" onClick={onCancel} disabled={setup.busy}>
            {t('setup.cancel')}
          </Button>
          <Button type="submit" variant="primary" form={formId} loading={setup.busy} disabled={!setup.ready} data-testid="app-setup-verify">
            {first ? t('setup.next') : t('setup.verify')}
          </Button>
        </HStack>
        )
      }
    >
      {codes ? (
        codesStep.body
      ) : (
        <chakra.form
          id={formId}
          display="contents"
          onSubmit={(e) => {
            e.preventDefault();
            if (setup.ready) void setup.verify();
          }}
        >
          <AppSetupFields setup={setup} autoFocus />
        </chakra.form>
      )}
    </StepDialog>
  );
}

/** Recovery codes in a dialog (new ones, or a first passkey's): shown once, so it closes only by "I've saved them". */
export function RecoveryCodesDialog({ codes, onSaved }: { codes: string[] | null; onSaved: () => void }) {
  const t = useGuardNs('secondFactor');
  const step = useCodesStep(codes, onSaved);
  return (
    <StepDialog open={codes != null} title={t('recovery.saveTitle')} mayLeave={false} onLeave={() => undefined} testId="recovery-codes"
      footer={step.footer}>
      {step.body}
    </StepDialog>
  );
}
