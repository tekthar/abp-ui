# The `connections` area: AbpConnections' screens

Connections to outside systems, on **AbpConnections.HttpApi 0.12.0** or later (abp-guard): the site's and a scope's
connections, each with its kind, where it stands, the account it signed in as and its last test; making and changing
one (its secrets never shown, only whether they're set); signing one in with OAuth for everyone, or letting each person
sign in with their own account; and each person's own sign-ins.

The types in `api.d.ts` are generated with `openapi-typescript` from abp-guard's `docs/openapi/abpconnections.json`
(at the default prefix, `api/connections`):

```bash
npx openapi-typescript@7.10.1 ../abp-guard/docs/openapi/abpconnections.json -o src/areas/connections/api.d.ts
```

## What the host gives

- `paths.connections`: where it serves AbpConnections.HttpApi, such as `/api/connections`.
- A sign-in page at `callbackHref` (`/connections/callback` by default) that draws `ConnectionCallback`: the provider
  sends the browser back there, and the screen finishes the sign-in and returns to the page the person began on. The
  provider must accept `{origin}{callbackHref}` as a redirect address.
- `can('connections.site.admin')`, for `connectionsPages`' default `visible` when the host is passed.
- Its step-up, through its request (`createHostRequest` does it by default): setting a secret, changing a connection
  that holds a secret or a sign-in, signing one in for everyone and removing one answer 403 `step_up_required`.
- `onChanged` (on `connectionsPages`, or on the screen): called after a connection is made, changed, removed, or signed
  in or out for everyone.
- Words: any key in `texts/en.json` through `AbpHost.texts.connections`.

## Rights

| Right | Means | Shapes |
|---|---|---|
| `connections.site.admin` | manages the site's connections | `connectionsPages`' default `visible` |

A scope's connections (`ConnectionsScreen`'s `scopeId`) are for whoever the host's `IConnectionRights` allows; the
host shows the screen where those people manage the scope. Rights only shape what's shown; the server decides.

## Slots

| Slot | Context | For |
|---|---|---|
| `connections.page.actions` | none | the host's own links in the page's header |
| `connections.list.actions` | `{ scopeId }` | the host's own buttons beside New connection |

## Pages and screens

`connectionsPages(options)` gives the `SettingsPage` entry a host files under its sections: **Connections**
(`connections.admin`) at `href`, the site's connections, drawn by the host's catch-all route. That default title is
English: a host passes `title` (and `about`) in its language.

- `ConnectionsScreen` (`scopeId`, `callbackHref`, `onChanged`): the list and its dialog. A scope's connections take
  `?scopeId=` on every call.
- `MyConnectionsPanel` (`callbackHref`): the connections each person signs in to that the person may use, with their
  own sign-in and sign-out. It draws nothing while there are none, so a host puts it on the person's own page as is.
- `ConnectionCallback` (`search`, `homeHref`, `listHref`): the sign-in page's body. The page kept before leaving is in
  session storage (`RETURN_KEY`); only a path on this site is followed back.

`data-testid`s kept for a host's checks: `connections`, `connection-each-person`, `my-connections` and
`connection-callback`.
