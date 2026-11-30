# The `notify` area: AbpNotify's screens

The site's mail and how notices are mailed, on **AbpNotify.HttpApi 0.12.0** or later (abp-guard): the mail server's
settings (SMTP, a pickup folder, or off; the password kept encrypted and never shown), a test message, the mail log with
each message as the person got it and a retry for one that hasn't gone, and how notices gather into one mail and how
many a person gets an hour. Teams' channels follow here when push and channels are in AbpNotify.

The types in `api.d.ts` are generated with `openapi-typescript` from abp-guard's `docs/openapi/abpnotify.json` (at the
default prefix, `api/notify`):

```bash
npx openapi-typescript@7.10.1 ../abp-guard/docs/openapi/abpnotify.json -o src/areas/notify/api.d.ts
```

## What the host gives

- `paths.notify`: where it serves AbpNotify.HttpApi, such as `/api/notify`.
- `AddNotifyMail` on the server: without it the mail routes answer 404 and the page shows that error.
- Its step-up, through its request (`createHostRequest` does it by default): saving a mail password takes the host's
  `INotifyMailStepUp`, whose 403 `step_up_required` goes through the host's dialog and is sent again.
- `subjectHref(message)` (on `notifyPages`, or on the log's screens): where a logged message's subject opens, by its
  `subjectKey` (a record's page, say); the key is shown as text without it.
- `useProductName()` is the sender name's placeholder.
- `can('notify.site.admin')`, for `notifyPages`' default `visible` when the host is passed.
- Words: any key in `texts/en.json` through `AbpHost.texts.notify`.

## Rights

| Right | Means | Shapes |
|---|---|---|
| `notify.site.admin` | manages the site's mail, its log and how notices are mailed | `notifyPages`' default `visible` |

It only shapes what's shown; AbpNotify.HttpApi decides (the host's `INotifyRights`, site admins by default).

## Slots

| Slot | Context | For |
|---|---|---|
| `notify.mail.actions` | none | the host's own links in the mail page's header, beside Mail log |

## Pages and screens

`notifyPages(options)` gives the `SettingsPage` entry a host files under its sections: **Mail** (`notify.mail`) at
`href`, its log at `href/log`, drawn by the host's catch-all route. That default title is English: a host passes
`title` (and `about`) in its language.

- `MailSettingsScreen` (`logHref`, `showNotices`): the mail server, the test and, unless `showNotices` is false,
  `NoticeSettingsPanel`. Settings read from the server's configuration (`readOnly`) are shown, not edited.
- `MailLogScreen` (`settingsHref`, `subjectHref`): the log, by status and text, 50 a page.
- `MailLogTable`, `MailMessageDialog` (`id`, `onRetry`, `load`) and `MailStatus`: the log's parts, for a host's own
  list of one thing's mail (`showSubject` off there). `load(id)` reads the message from the host's own route (a
  record's mail, under the record's rights) instead of the mail log's.
- `NoticeSettingsPanel`: the gathering window and the mails an hour.

`data-testid`s kept for a host's checks: `mail-settings`, `mail-log`, `mail-message` and `notice-settings`.
