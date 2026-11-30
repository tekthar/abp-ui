import { useState } from 'react';
import { HStack, Input, Stack, Wrap } from '@chakra-ui/react';
import { Download } from 'lucide-react';
import { Button, errorText, Field, InlineAlert, notify, Panel, SwitchField, useApiDownload } from '@abpjs/ui';
import { useGuardNs } from './texts';

/**
 * A person's data exported: a zip of what the site keeps about them, made as it downloads. Each export asks for the
 * password again (the host's step-up) and goes in the security log.
 */
function useExport() {
  const download = useApiDownload('guard');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(path: string, body: object, fallbackName: string) {
    setBusy(true);
    setError(null);
    try {
      await download(path, { method: 'POST', body }, fallbackName);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  return { busy, error, run };
}

/** The person's own data, from their own page: with or without the files they uploaded. */
export function MyDataPanel() {
  const t = useGuardNs('dataExport');
  const [files, setFiles] = useState(true);
  const download = useExport();

  return (
    <Panel title={t('mine')} description={t('mineHint')} data-testid="my-data">
      <Stack gap="field" align="start">
        <SwitchField label={t('files')} checked={files} onCheckedChange={setFiles} />
        <Button onClick={() => void download.run('/me/data-export', { files }, 'my-data.zip')} loading={download.busy}>
          <Download /> {t('downloadMine')}
        </Button>
        <InlineAlert tone="danger">{download.error}</InlineAlert>
      </Stack>
    </Panel>
  );
}

/** An account's data, for a site admin on its page: everything the person wrote, marked where they can no longer open it. */
export function AccountDataExportButton({ accountId }: { accountId: string }) {
  const t = useGuardNs('dataExport');
  const download = useApiDownload('guard');
  const [busy, setBusy] = useState(false);

  // In the page's header, where an alert has no room: what went wrong is a toast.
  async function run() {
    setBusy(true);
    try {
      await download(`/accounts/${encodeURIComponent(accountId)}/data-export`, { method: 'POST', body: { files: true } }, 'data.zip');
    } catch (e) {
      notify.error(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Button onClick={() => void run()} loading={busy}>
      <Download /> {t('account')}
    </Button>
  );
}

/** For site admins: the data of someone the site knows only by an address (a requester, a mail sender, a customer). */
export function OutsideDataExportPanel() {
  const t = useGuardNs('dataExport');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [files, setFiles] = useState(true);
  const download = useExport();
  const given = email.trim() !== '' || phone.trim() !== '';

  return (
    <Panel title={t('outside')} description={t('outsideHint')} data-testid="privacy-outside-export">
      <Stack gap="field">
        <Wrap gap="4">
          <Field label={t('email')} minW="xs" flex="1">
            <Input type="email" dir="ltr" value={email} maxLength={320} onChange={(e) => setEmail(e.target.value)} />
          </Field>
          <Field label={t('phone')} minW="xs" flex="1">
            <Input type="tel" dir="ltr" value={phone} maxLength={40} onChange={(e) => setPhone(e.target.value)} />
          </Field>
        </Wrap>
        <SwitchField label={t('outsideFiles')} checked={files} onCheckedChange={setFiles} />
        <HStack>
          <Button
            disabled={!given}
            loading={download.busy}
            onClick={() => void download.run('/privacy/people/data-export', { email: email.trim() || null, phone: phone.trim() || null, files }, 'data.zip')}
          >
            <Download /> {t('downloadOutside')}
          </Button>
        </HStack>
        <InlineAlert tone="danger">{download.error}</InlineAlert>
      </Stack>
    </Panel>
  );
}
