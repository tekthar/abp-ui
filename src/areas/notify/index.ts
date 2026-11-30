// @abpjs/ui/notify: AbpNotify's screens, the site's mail server, its mail log and how notices are mailed. See README.md
// for the server version, the right, the slots and the page.

export { notifyPages, type NotifyPageOptions } from './pages';
export { MailSettingsScreen, type MailSettingsScreenProps } from './MailSettingsScreen';
export { MailLogScreen, type MailLogScreenProps } from './MailLogScreen';
export { MailLogTable, MailMessageDialog, MailStatus, type MailLogTableProps, type MailMessageDialogProps, type MailSubjectHref } from './MailLog';
export { NoticeSettingsPanel } from './NoticeSettingsPanel';
export { useNotifyTexts } from './texts';
export { mailLogQuery, mailModeText, mailSettingsBody, MAIL_LOG_PAGE } from './types';
export type { MailLogPage, MailMessage, MailSettings, MailSettingsInput, MailSummary, NoticeSiteSettings } from './types';
