import type { ComponentType } from 'react';
import type { AbpHost, SettingsPage } from '@abpjs/ui';
import { BackupsNotFound, BackupsScreen } from './BackupsScreen';
import en from './texts/en.json';

export interface BackupsPageOptions {
  section: string;
  href: string;
  weight?: number;
  title?: string;
  about?: string;
  visible?: SettingsPage['visible'];
  host?: Pick<AbpHost, 'can'>;
  /** After a change the server has taken (the schedule saved, a backup asked for or finished): the host reads what it shows again. */
  onChanged?: () => void | Promise<void>;
}

/**
 * One page component per address, kept across calls: a host's `onChanged` refreshes its pages, which builds its settings
 * again, and a new component there would start the screen afresh, the schedule being edited gone. It reads the latest
 * call's options.
 */
const pages = new Map<string, { options: BackupsPageOptions; component: ComponentType<{ path: string[] }> }>();

function pageFor(href: string, options: BackupsPageOptions): ComponentType<{ path: string[] }> {
  const kept = pages.get(href);
  if (kept) {
    kept.options = options;
    return kept.component;
  }
  const entry = { options, component: (() => null) as ComponentType<{ path: string[] }> };
  const onChanged = () => entry.options.onChanged?.();
  entry.component = function BackupsPage({ path }: { path: string[] }) {
    // The page has no pages under it: an address below it is one that doesn't exist.
    return path.length > 0 ? <BackupsNotFound href={href} /> : <BackupsScreen onChanged={onChanged} />;
  };
  pages.set(href, entry);
  return entry.component;
}

/**
 * The area's backups page for a host to file under its sections: `cluster.backups` at `href`, drawn by the host's
 * catch-all route. Who sees it is the host's `backups.site.admin` when `host` is given. The title is the area's English
 * word unless given; the server checks every call.
 */
export function backupsPages(options: BackupsPageOptions): SettingsPage[] {
  const href = options.href.replace(/\/$/, '');
  return [
    {
      id: 'cluster.backups',
      section: options.section,
      weight: options.weight ?? 100,
      title: options.title ?? en.title,
      href,
      about: options.about,
      plugin: 'cluster',
      visible: options.visible ?? (options.host?.can ? () => options.host!.can!('backups.site.admin') : undefined),
      component: pageFor(href, options),
    },
  ];
}
