// @abpjs/ui/webhooks: AbpWebhooks' screens, the site's and a scope's outgoing webhooks and their deliveries. See
// README.md for the server version, the paths, the right, the slots and the page.

export { webhooksPages, type WebhooksPageOptions } from './pages';
export { WebhooksScreen, type WebhooksScreenProps } from './WebhooksScreen';
export { useWebhooksTexts } from './texts';
export { prettyPayload, webhookBody, webhooksBase } from './types';
export type { NewWebhook, Webhook, WebhookAccount, WebhookDelivery, WebhookDeliveryDetail, WebhookDeliveryPage, WebhookInput } from './types';
