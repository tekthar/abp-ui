import type { ComponentType } from 'react';
import { Stack } from '@chakra-ui/react';
import { HostSlot, PageHeader, type AbpHost, type SettingsPage } from '@abpjs/ui';
import { useWebhooksTexts } from './texts';
import en from './texts/en.json';
import { WebhooksScreen } from './WebhooksScreen';

export interface WebhooksPageOptions {
  section: string;
  href: string;
  weight?: number;
  title?: string;
  about?: string;
  visible?: SettingsPage['visible'];
  host?: Pick<AbpHost, 'can'>;
  /** After a change the server has taken: the host reads what it shows again. */
  onChanged?: () => void | Promise<void>;
}

function WebhooksPageBody({ options }: { options: WebhooksPageOptions }) {
  const t = useWebhooksTexts();
  return (
    <Stack gap="section">
      <PageHeader title={t('pageTitle')} description={t('pageSubtitle')} actions={<HostSlot name="webhooks.page.actions" />} />
      <WebhooksScreen onChanged={() => options.onChanged?.()} />
    </Stack>
  );
}

function WebhooksNotFound({ href }: { href: string }) {
  const t = useWebhooksTexts();
  return <PageHeader breadcrumbs={[{ label: t('pageTitle'), href }]} title={t('notFound')} />;
}

/**
 * One page component per address, kept across calls, so a host that builds its settings again doesn't start the screen
 * afresh. It reads the latest call's options.
 */
const pages = new Map<string, { options: WebhooksPageOptions; component: ComponentType<{ path: string[] }> }>();

function pageFor(href: string, options: WebhooksPageOptions): ComponentType<{ path: string[] }> {
  const kept = pages.get(href);
  if (kept) {
    kept.options = options;
    return kept.component;
  }
  const entry = { options, component: (() => null) as ComponentType<{ path: string[] }> };
  entry.component = function WebhooksPage({ path }: { path: string[] }) {
    // The page has no pages under it: an address below it is one that doesn't exist.
    return path.length > 0 ? <WebhooksNotFound href={href} /> : <WebhooksPageBody options={entry.options} />;
  };
  pages.set(href, entry);
  return entry.component;
}

/**
 * The area's settings page for a host to file under its sections: the site's webhooks (`webhooks.admin`) at `href`,
 * drawn by the host's catch-all route. Who sees it is the host's `webhooks.site.admin` when `host` is given. The title
 * is the area's English word unless given; the server checks every call.
 */
export function webhooksPages(options: WebhooksPageOptions): SettingsPage[] {
  const href = options.href.replace(/\/$/, '');
  return [
    {
      id: 'webhooks.admin',
      section: options.section,
      weight: options.weight ?? 100,
      title: options.title ?? en.pageTitle,
      href,
      about: options.about,
      plugin: 'webhooks',
      visible: options.visible ?? (options.host?.can ? () => options.host!.can!('webhooks.site.admin') : undefined),
      component: pageFor(href, options),
    },
  ];
}
