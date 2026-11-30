import { useCallback } from 'react';
import { useAbpLocale } from '@abpjs/ui';
import { useGuardNs } from './texts';
import type { LocalizedText } from './types';

/**
 * The words the privacy screens give the server's values: a store's or a rule's texts in the reader's language, and
 * whose a rule is (`privacy.owners.{owner}`). An owner the area has no word for (a host's module, a plugin) shows as it
 * is.
 */
export function usePrivacyLabels() {
  const t = useGuardNs('privacy');
  const { locale } = useAbpLocale();
  const text = useCallback((l: LocalizedText) => (locale.startsWith('ar') ? l.ar : l.en), [locale]);
  const owner = useCallback(
    (o: string) => {
      const said = t(`owners.${o}`);
      return said === `privacy.owners.${o}` ? o : said;
    },
    [t],
  );
  return { text, owner };
}
