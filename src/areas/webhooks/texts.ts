import { createAreaTexts } from '@abpjs/ui';
import ar from './texts/ar.json';
import en from './texts/en.json';

/**
 * The area's words, in English and Arabic; a host overrides any key through `AbpHost.texts.webhooks`, and names its
 * events there as `eventNames.<event>` (`eventNames.record.created`).
 */
export const useWebhooksTexts = createAreaTexts('webhooks', { en, ar });
