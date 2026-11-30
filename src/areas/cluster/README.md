# The `cluster` area: AbpCluster's screens

The screens of AbpCluster's packages (abp-cluster). For now one: **backups**, on **AbpCluster.Backups.HttpApi 0.8.0** or
later. Jobs and queues join this area once their server package has its API.

## Backups

On or off, the times of day in the site's time zone, how many days backups are kept, and the place among those the
server names (never one added here: a backup holds the database's keys); when the next one is; one now; and the latest
30 runs, each with its state, place and folder, the database's size, the files listed and copied, and its log. Where the
server allows it (`Backup:AllowDownload`), a finished backup's dump downloads through a link that works once, for the
admin who asked, within five minutes: the browser follows the link with the session, so a dump of any size streams to
disk.

The types in `api.d.ts` are generated with `openapi-typescript` from AbpCluster.Backups.HttpApi's OpenAPI document
(`docs/openapi/abpbackups.json` in abp-cluster, at the default prefix `api/backups`):

```bash
npx openapi-typescript@7.10.1 abpbackups.json -o src/areas/cluster/api.d.ts
```

## What the host gives

- `paths.backups`: where it serves AbpCluster.Backups.HttpApi (`BackupsHttpOptions.RoutePrefix`), such as
  `/api/backups`, or the host's own prefix. The download link is that path followed by `/downloads/{token}`, opened by
  the browser on the same origin, so it must be an address the browser can reach.
- `can('backups.site.admin')`, for `backupsPages`' default `visible` when the host is passed.
- Its step-up, through its request (`createHostRequest` does it by default): saving the schedule and asking for a
  download link are the sensitive actions (`BackupSensitiveAttribute`), which a host may guard with one (AbpGuard's
  `backups` category); their 403 `step_up_required` goes through the host's dialog and is sent again.
- `onChanged` (on `backupsPages`, or on the screen): called after the schedule is saved, a backup is asked for, and one
  ends.
- Words: any key in `texts/en.json` through `AbpHost.texts.cluster`.

## Rights

| Right | Means | Shapes |
|---|---|---|
| `backups.site.admin` | sees and sets the backups, asks for one, and downloads one where the server allows it | `backupsPages`' default `visible` |

It only shapes what's shown; AbpCluster.Backups.HttpApi decides (`BackupsHttpOptions.Policy`, or the host's
`IBackupRights`), and refuses everyone when the host names neither.

## Slots

| Slot | Where | Context |
|---|---|---|
| `cluster.backups.actions` | the page header's actions | none |
