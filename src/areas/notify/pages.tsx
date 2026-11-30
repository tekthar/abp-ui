import type { ComponentType } from 'react';
import { PageHeader, type AbpHost, type SettingsPage } from '@abpjs/ui';
import type { MailSubjectHref } from './MailLog';
import { MailLogScreen } from './MailLogScreen';
import { MailSettingsScreen } from './MailSettingsScreen';
import { useNotifyTexts } from './texts';
import en from './texts/en.json';

export interface NotifyPageOptions {
  section: string;
  href: string;
  weight?: number;
  title?: string;
  about?: string;
  visible?: SettingsPage['visible'];
  host?: Pick<AbpHost, 'can'>;
  /** Where a logged message's subject opens (`subjectKey`), if anywhere. */
  subjectHref?: MailSubjectHref;
  /** The notification settings panel on the mail page: shown unless false. */
  showNotices?: boolean;
}

function NotifyNotFound({ href }: { href: string }) {
  const t = useNotifyTexts();
  return <PageHeader breadcrumbs={[{ label: t('settings.title'), href }]} title={t('log.notFound')} />;
}

/**
 * One page component per address, kept across calls, so a host that builds its settings again doesn't start the screen
 * afresh. It reads the latest call's options.
 */
const pages = new Map<string, { options: NotifyPageOptions; component: ComponentType<{ path: string[] }> }>();

function pageFor(href: string, options: NotifyPageOptions): ComponentType<{ path: string[] }> {
  const kept = pages.get(href);
  if (kept) {
    kept.options = options;
    return kept.component;
  }
  const entry = { options, component: (() => null) as ComponentType<{ path: string[] }> };
  entry.component = function MailPage({ path }: { path: string[] }) {
    const { subjectHref, showNotices } = entry.options;
    if (path.length === 0) return <MailSettingsScreen logHref={`${href}/log`} showNotices={showNotices} />;
    if (path.length === 1 && path[0] === 'log') return <MailLogScreen settingsHref={href} subjectHref={subjectHref} />;
    return <NotifyNotFound href={href} />;
  };
  pages.set(href, entry);
  return entry.component;
}

/**
 * The area's settings page for a host to file under its sections: the site's mail (`notify.mail`) at `href`, its log at
 * `href/log`, drawn by the host's catch-all route. Who sees it is the host's `notify.site.admin` when `host` is given.
 * The title is the area's English word unless given; the server checks every call.
 */
export function notifyPages(options: NotifyPageOptions): SettingsPage[] {
  const href = options.href.replace(/\/$/, '');
  return [
    {
      id: 'notify.mail',
      section: options.section,
      weight: options.weight ?? 100,
      title: options.title ?? en['settings.title'],
      href,
      about: options.about,
      plugin: 'notify',
      visible: options.visible ?? (options.host?.can ? () => options.host!.can!('notify.site.admin') : undefined),
      component: pageFor(href, options),
    },
  ];
}
