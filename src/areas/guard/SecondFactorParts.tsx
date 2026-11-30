import { useEffect, useState, type FormEvent } from 'react';
import { Box, chakra, Grid, HStack, Image, Input, Stack, Text } from '@chakra-ui/react';
import { AppLink, Button, errorText, Field, InlineAlert, looksLikeCode, notify } from '@abpjs/ui';
import { useGuardNs } from './texts';
import type { AppEnrolmentDto, SecondFactorSenderDto } from './types';

/** The authenticator app's base32 key in groups of four, easier to type into an app. */
export function groupedKey(secret: string): string {
  return secret.replace(/(.{4})/g, '$1 ').trim();
}

/**
 * A way a code is sent, in the person's language: `secondFactor.sender.{method}` when the host gives it (its non-word
 * characters as underscores: `acme.messaging:sms` is `secondFactor.sender.acme_messaging_sms`), email by name, else the
 * name the sender gives itself.
 */
export function useSenderName(): (sender: SecondFactorSenderDto) => string {
  const t = useGuardNs('secondFactor');
  return (sender) => {
    const key = `sender.${sender.method.replace(/\W/g, '_')}`;
    const own = t(key);
    if (own !== `secondFactor.${key}`) return own;
    return sender.method === 'email' ? t('kinds.email') : sender.name;
  };
}

/** A code field for six digits, or a recovery code: what a phone's keyboard and a password manager should offer. */
export function CodeInput({
  recovery,
  value,
  onChange,
  autoFocus = true,
}: {
  recovery?: boolean;
  value: string;
  onChange: (v: string) => void;
  autoFocus?: boolean;
}) {
  return (
    <Input
      value={value}
      onChange={(e) => onChange(e.target.value)}
      autoFocus={autoFocus}
      autoComplete="one-time-code"
      inputMode={recovery ? 'text' : 'numeric'}
      maxLength={recovery ? 16 : 7}
      dir="ltr"
      textAlign="start"
      fontFamily="mono"
      letterSpacing={recovery ? undefined : '0.2em'}
      width={recovery ? '48' : '32'}
      data-testid="second-factor-code"
    />
  );
}

export interface AppSetupProps {
  /** Makes the secret: the key, its `otpauth:` address and its QR code. */
  start: () => Promise<AppEnrolmentDto>;
  /** Checks the first code: the recovery codes (null when the person has some already), or false for a wrong code. */
  confirm: (code: string) => Promise<string[] | null | false>;
  onDone: (recoveryCodes: string[] | null) => void;
  onCancel?: () => void;
}

/** An authenticator app being set up: its secret once made, the first code typed, and checking it. */
export interface AppSetupState {
  enrolment: AppEnrolmentDto | null;
  code: string;
  setCode: (code: string) => void;
  error: string | null;
  busy: boolean;
  /** The secret is made and the code looks like one. */
  ready: boolean;
  /** Checks the code: `onDone` hears the recovery codes, or the error shows. */
  verify: () => Promise<void>;
}

/** The secret is made once, as this mounts: a new one each time would leave the app with the old one. */
export function useAppSetup({ start, confirm, onDone }: Pick<AppSetupProps, 'start' | 'confirm' | 'onDone'>): AppSetupState {
  const t = useGuardNs('secondFactor.setup');
  const [enrolment, setEnrolment] = useState<AppEnrolmentDto | null>(null);
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    start().then(
      (e) => live && setEnrolment(e),
      (e: unknown) => live && setError(errorText(e)),
    );
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function verify() {
    setBusy(true);
    setError(null);
    try {
      const result = await confirm(code.replace(/\D/g, ''));
      if (result === false) {
        setError(t('wrongCode'));
        setCode('');
        return;
      }
      onDone(result);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  return { enrolment, code, setCode, error, busy, ready: enrolment != null && looksLikeCode(code, false), verify };
}

/** What setting up an app shows: the QR code to scan, the key to type in, a link to an app on this device, the first code. */
export function AppSetupFields({ setup, autoFocus = false }: { setup: AppSetupState; autoFocus?: boolean }) {
  const t = useGuardNs('secondFactor.setup');
  const { enrolment } = setup;
  return (
    <>
      <Text color="fg.muted">{t('scan')}</Text>
      <Grid templateColumns={{ base: '1fr', sm: 'auto minmax(0, 1fr)' }} gap="5" alignItems="center">
        <Box bg="white" p="2" rounded="l2" borderWidth="1px" w="fit-content">
          {enrolment ? <Image src={enrolment.qr} alt={t('qrAlt')} width="44" height="44" data-testid="app-setup-qr" /> : <Box width="44" height="44" />}
        </Box>
        <Stack gap="2" minW="0">
          <Text textStyle="body.sm" color="fg.muted">
            {t('cantScan')}
          </Text>
          <Box
            as="code"
            dir="ltr"
            textAlign="start"
            fontFamily="mono"
            fontSize="sm"
            bg="bg.muted"
            p="2"
            rounded="l2"
            wordBreak="break-all"
            data-testid="app-setup-secret"
          >
            {enrolment ? groupedKey(enrolment.secret) : ' '}
          </Box>
          {enrolment && (
            <AppLink href={enrolment.address} textStyle="body.sm">
              {t('onThisDevice')}
            </AppLink>
          )}
        </Stack>
      </Grid>
      <Field label={t('code')} helperText={t('codeHint')}>
        <CodeInput value={setup.code} onChange={setup.setCode} autoFocus={autoFocus} />
      </Field>
      <InlineAlert tone="danger">{setup.error}</InlineAlert>
    </>
  );
}

/**
 * Setting up an authenticator app in place: the QR code to scan, the key to type in, a link that opens an app on this
 * device, and the first code. In a dialog, `useAppSetup` and `AppSetupFields` give the same with the dialog's buttons.
 */
export function AppSetup({ start, confirm, onDone, onCancel }: AppSetupProps) {
  const t = useGuardNs('secondFactor.setup');
  const setup = useAppSetup({ start, confirm, onDone });

  return (
    <form
      onSubmit={(e: FormEvent) => {
        e.preventDefault();
        void setup.verify();
      }}
      data-testid="app-setup"
    >
      <Stack gap="field">
        <AppSetupFields setup={setup} />
        <HStack>
          <Button type="submit" loading={setup.busy} disabled={!setup.ready}>
            {t('verify')}
          </Button>
          {onCancel && (
            <Button variant="secondary" onClick={onCancel} disabled={setup.busy}>
              {t('cancel')}
            </Button>
          )}
        </HStack>
      </Stack>
    </form>
  );
}

/** Copying and downloading recovery codes, with the site's name at the top of the file. */
export function useRecoveryCodesFile(codes: string[]): { copy: () => Promise<void>; download: () => void } {
  const t = useGuardNs('secondFactor.recovery');

  function text() {
    const site = typeof window === 'undefined' ? '' : window.location.host;
    return `${t('fileHeader', { site })}\n\n${codes.join('\n')}\n`;
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(text());
      notify.success(t('copied'));
    } catch {
      notify.error(t('copyFailed'));
    }
  }

  function download() {
    const url = URL.createObjectURL(new Blob([text()], { type: 'text/plain' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `${window.location.hostname}-recovery-codes.txt`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return { copy, download };
}

/** The codes themselves, under the warning that each works once and won't be shown again. */
export function RecoveryCodesList({ codes }: { codes: string[] }) {
  const t = useGuardNs('secondFactor.recovery');
  return (
    <>
      <InlineAlert tone="warning">{t('hint')}</InlineAlert>
      <Grid templateColumns="repeat(2, max-content)" columnGap="6" rowGap="1.5" dir="ltr" bg="bg.muted" p="3" rounded="l2" w="fit-content"
        data-testid="recovery-codes-list">
        {codes.map((c) => (
          <chakra.code key={c} fontFamily="mono" fontSize="sm">
            {c}
          </chakra.code>
        ))}
      </Grid>
    </>
  );
}

/** Recovery codes, shown once: to copy or download, and a button for when they're saved. */
export function RecoveryCodes({ codes, onSaved, savedLabel }: { codes: string[]; onSaved: () => void; savedLabel?: string }) {
  const t = useGuardNs('secondFactor.recovery');
  const file = useRecoveryCodesFile(codes);

  return (
    <Stack gap="field" data-testid="recovery-codes">
      <RecoveryCodesList codes={codes} />
      <HStack wrap="wrap">
        <Button variant="secondary" onClick={() => void file.copy()}>
          {t('copy')}
        </Button>
        <Button variant="secondary" onClick={file.download}>
          {t('download')}
        </Button>
        <Button onClick={onSaved} data-testid="recovery-codes-saved">
          {savedLabel ?? t('saved')}
        </Button>
      </HStack>
    </Stack>
  );
}
