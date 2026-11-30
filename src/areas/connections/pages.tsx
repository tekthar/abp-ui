import type { ComponentType } from 'react';
import { Stack } from '@chakra-ui/react';
import { HostSlot, PageHeader, type AbpHost, type SettingsPage } from '@abpjs/ui';
import { ConnectionsScreen } from './ConnectionsScreen';
import { useConnectionsTexts } from './texts';
import en from './texts/en.json';

export interface ConnectionsPageOptions {
  section: string;
  href: string;
  weight?: number;
  title?: string;
  about?: string;
  visible?: SettingsPage['visible'];
  host?: Pick<AbpHost, 'can'>;
  /** The host's sign-in page (`ConnectionCallback`): `/connections/callback` by default. */
  callbackHref?: string;
  /** After a change the server has taken: the host reads what it shows again. */
  onChanged?: () => void | Promise<void>;
}

function ConnectionsPageBody({ options }: { options: ConnectionsPageOptions }) {
  const t = useConnectionsTexts();
  return (
    <Stack gap="section">
      <PageHeader title={t('pageTitle')} description={t('pageSubtitle')} actions={<HostSlot name="connections.page.actions" />} />
      <ConnectionsScreen callbackHref={options.callbackHref} onChanged={() => options.onChanged?.()} />
    </Stack>
  );
}

function ConnectionsNotFound({ href }: { href: string }) {
  const t = useConnectionsTexts();
  return <PageHeader breadcrumbs={[{ label: t('pageTitle'), href }]} title={t('notFound')} />;
}

/**
 * One page component per address, kept across calls, so a host that builds its settings again doesn't start the screen
 * afresh. It reads the latest call's options.
 */
const pages = new Map<string, { options: ConnectionsPageOptions; component: ComponentType<{ path: string[] }> }>();

function pageFor(href: string, options: ConnectionsPageOptions): ComponentType<{ path: string[] }> {
  const kept = pages.get(href);
  if (kept) {
    kept.options = options;
    return kept.component;
  }
  const entry = { options, component: (() => null) as ComponentType<{ path: string[] }> };
  entry.component = function ConnectionsPage({ path }: { path: string[] }) {
    // The page has no pages under it: an address below it is one that doesn't exist.
    return path.length > 0 ? <ConnectionsNotFound href={href} /> : <ConnectionsPageBody options={entry.options} />;
  };
  pages.set(href, entry);
  return entry.component;
}

/**
 * The area's settings page for a host to file under its sections: the site's connections (`connections.admin`) at
 * `href`, drawn by the host's catch-all route. Who sees it is the host's `connections.site.admin` when `host` is given.
 * The title is the area's English word unless given; the server checks every call.
 */
export function connectionsPages(options: ConnectionsPageOptions): SettingsPage[] {
  const href = options.href.replace(/\/$/, '');
  return [
    {
      id: 'connections.admin',
      section: options.section,
      weight: options.weight ?? 100,
      title: options.title ?? en.pageTitle,
      href,
      about: options.about,
      plugin: 'connections',
      visible: options.visible ?? (options.host?.can ? () => options.host!.can!('connections.site.admin') : undefined),
      component: pageFor(href, options),
    },
  ];
}
