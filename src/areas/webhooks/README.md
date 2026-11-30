# The `webhooks` area: AbpWebhooks' screens

Outgoing webhooks, on **AbpWebhooks.HttpApi 0.7.0** or later (abp-cluster): the site's and a scope's webhooks, each
with its address, its events and the service account it reads as, so a payload holds only what that account may read;
the signing secret, shown once when made or renewed; and each webhook's deliveries, with their payloads, a retry and a
ping.

The types in `api.d.ts` are generated with `openapi-typescript` from abp-cluster's `docs/openapi/abpwebhooks.json`
(at the default prefix, `api/webhooks`):

```bash
npx openapi-typescript@7.10.1 ../abp-cluster/docs/openapi/abpwebhooks.json -o src/areas/webhooks/api.d.ts
```

## What the host gives

- `paths.webhooks`: where it serves the site's webhooks (`RoutePrefix`), such as `/api/webhooks`.
- `paths['webhooks.scope']` (optional): where it serves a scope's, with `{scope}` where the scope goes, when it uses
  its own prefix (`ScopeRoutePrefix`), such as `/api/projects/{scope}/webhooks`. Without it a scope's are at
  `{paths.webhooks}/scopes/{scope}`.
- Its step-up, through its request (`createHostRequest` does it by default): making a webhook, a new secret, and a
  change to its address, events or account answer 403 `step_up_required` (the host's `IWebhookStepUp`).
- Its events' names: the words `eventNames.<event>` (`eventNames.record.created`) through `AbpHost.texts.webhooks`.
  The server lists the events a webhook may take (`events`); one without words shows as itself.
- `can('webhooks.site.admin')`, for `webhooksPages`' default `visible` when the host is passed.
- `onChanged` (on `webhooksPages`, or on the screen): called after a webhook is made, changed, removed or given a new
  secret.
- Words: any key in `texts/en.json` through `AbpHost.texts.webhooks`.

## Rights

| Right | Means | Shapes |
|---|---|---|
| `webhooks.site.admin` | manages the site's webhooks | `webhooksPages`' default `visible` |

A scope's webhooks (`WebhooksScreen`'s `scope`) are for whoever the host's `IWebhookRights` allows; the host shows the
screen where those people manage the scope. Rights only shape what's shown; the server decides.

## Slots

| Slot | Context | For |
|---|---|---|
| `webhooks.page.actions` | none | the host's own links in the page's header |
| `webhooks.list.actions` | `{ scope }` | the host's own buttons beside New webhook |

## Pages and screens

`webhooksPages(options)` gives the `SettingsPage` entry a host files under its sections: **Webhooks**
(`webhooks.admin`) at `href`, the site's webhooks, drawn by the host's catch-all route. That default title is English:
a host passes `title` (and `about`) in its language.

- `WebhooksScreen` (`scope`, `onChanged`): the list, its dialog (events and accounts from the server), the secret shown
  once, and a webhook's deliveries.

`data-testid`s kept for a host's checks: `webhooks`, `webhook-events`, `webhook-secret` and `webhook-deliveries`.
