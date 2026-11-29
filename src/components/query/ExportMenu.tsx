import { Menu, Portal } from '@chakra-ui/react';
import { Download } from 'lucide-react';
import { useAbpLabels } from '../../provider/labels';
import { Button } from '../Button';
import type { QueryExportFormat } from '../QueryableList';
import { exportOffer } from './exportText';

export interface ExportMenuProps {
  busy: boolean;
  disabled: boolean;
  onExport: (format: QueryExportFormat) => void;
  /** The formats offered, CSV and Excel by default. With one, the button opens it straight away: no menu of one item. */
  formats?: QueryExportFormat[];
}

/** A list's Export: a menu of its formats, or a plain button when there's one (the list toolbar's CSV). */
export function ExportMenu({ busy, disabled, onExport, formats = ['csv', 'xlsx'] }: ExportMenuProps) {
  const labels = useAbpLabels().queryList;
  const offer = exportOffer(formats);
  const trigger = (
    <Button size="sm" variant="secondary" disabled={disabled || busy || offer.kind === 'none'} loading={busy} loadingText={labels.exporting}
      onClick={offer.kind === 'button' ? () => onExport(offer.format) : undefined}>
      <Download />
      {labels.export}
    </Button>
  );
  if (offer.kind !== 'menu') return trigger;
  return (
    <Menu.Root positioning={{ placement: 'bottom-end' }} onSelect={(d) => onExport(d.value as QueryExportFormat)}>
      <Menu.Trigger asChild>{trigger}</Menu.Trigger>
      <Portal>
        <Menu.Positioner>
          <Menu.Content minW="48">
            {offer.formats.map((f) => (
              <Menu.Item key={f} value={f}>
                {f === 'xlsx' ? labels.exportExcel : labels.exportCsv}
              </Menu.Item>
            ))}
          </Menu.Content>
        </Menu.Positioner>
      </Portal>
    </Menu.Root>
  );
}
