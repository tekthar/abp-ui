# The `guard` area: AbpGuard's screens

The admin screens of [AbpGuard](https://github.com/tekthar/abp-guard)'s people and sign-in: accounts (their names,
addresses, second factors, duplicates and merges), groups, directories, sign-up and anonymous access; and a person's own
second factors and passkeys. They call
**AbpGuard.HttpApi 0.8.3** or later, the minimum, for three answers older servers don't give: `GET /accounts/{id}`'s
`can`, what the person looking may do to that account; `GET /signup/settings`'s `directories`, the internal directories
sign-up may use (so sign-up works with AbpGuard's Directories feature off); and a group's `system` (`GET /groups/page`,
`GET /groups/{id}`), true for AbpGuard's own admins and everyone groups, which can't be deleted.

The types in `api.d.ts` are generated from abp-guard's own document (`docs/openapi/abpguard.json`, every feature on) with
`openapi-typescript`:

```bash
npx openapi-typescript@7.10.1 ../abp-guard/docs/openapi/abpguard.json -o src/areas/guard/api.d.ts
```

The lists' toolbar (`ListToolbar`) groups through `/accounts/page` and `/groups/page`'s `groupBy` (0.9.0) and exports
through `/accounts/export` and `/groups/export` with the reader's columns, headers in their language and separator, which
**AbpGuard.HttpApi 0.10.0** takes; an older server ignores them and writes every column, comma-separated. An export is a
step-up, as AbpGuard asks it.

## What the host gives

- `paths.guard`: where it serves AbpGuard.HttpApi, such as `/api/guard`.
- `can(right)`: the rights below.
- `me`: the person signed in, so they aren't offered a reset of their own second factor.
- `languages`: the site's languages, for names by language (a person's, a group's, a directory's).
- Words: any key in `texts/en.json` through `AbpHost.texts.guard`. A merge's parts and counts from the host's own modules
  are the host's words: `merge.part.{key}` and `merge.count.{key}` (dots as underscores: `records.reporter` is
  `merge.count.records_reporter`); without them, a part shows its key and a count its label. So are the names of the
  host's own ways to send a code: `secondFactor.sender.{method}`, its non-word characters as underscores
  (`acme.messaging:sms` is `secondFactor.sender.acme_messaging_sms`); without one, email is named and any other way
  shows the name it gives itself.
- Where its pages open, for the links between them: `routes` on the screens, `guardRoutes(base)` by default
  (`/admin/accounts`, `/admin/accounts/{id}`, `/admin/accounts/{id}/merge`, `/admin/groups`, `/admin/groups/{id}`,
  `/admin/directories`, `/admin/directories/{id}`).
- Its own rows for the lists, if it has a richer list: `source` on `AccountsScreen` and `GroupsScreen` (a `ListSource`);
  AbpGuard.HttpApi's `/accounts/page` and `/groups/page` by default.

## Rights

| Right | Means | Shapes |
|---|---|---|
| `guard.site.admin` | administers people and sign-in | directories, groups, sign-up, anonymous access; creating accounts; accounts that share an address |

What a person may do to one account (change it, lock or unlock it, merge it, reset its second factor) is the server's
answer on the account itself, `can`, which covers a helpdesk scoped to one directory. The rights only shape
what's shown; AbpGuard.HttpApi's answers decide (a change to someone's account is a strong step-up from 0.7.0, asked by
the foundation's step-up dialog).

## Slots

| Slot | Context | For |
|---|---|---|
| `guard.account.actions` | `{ account, detail, reload }` | the host's buttons in an account's header, before the area's merge and lock (a data export) |
| `guard.account.actions.end` | `{ account, detail, reload }` | the host's buttons after them, last in the header (an erasure) |
| `guard.account.deactivate.options` | `{ accountId, isService, register }` | the host's options when an account is deactivated, in the quick edit and the menu's confirm (also delete their chats with agents); `register(save)` runs `save` once it's deactivated |
| `guard.account.delete.options` | `{ accountId, isService, register }` | the same when an unused account is deleted |
| `guard.account.notices` | `{ account, detail, reload }` | the host's notices above an account's panels (an erased person's) |
| `guard.account.panels` | `{ account, detail, reload }` | the host's panels below an account's addresses |
| `guard.directory.panel` | `{ directoryId, directoryType }` | panels for a directory of a type, below its settings (a connector's own) |
| `guard.directory.presets` | `{ type, apply }` | a way to fill a directory's connection settings from a preset: `apply(settings)` sets them |
| `guard.members.add.fields` | `{ scopeKey, principalType, register }` | the host's fields in `ScopeMembersScreen`'s add dialog (a contractor's company): `register(() => details)` gives its part of the member's `details`, sent with the add so the host's `IScopeMembership` sees it before anything is written; it returns a way to take it back |
| `guard.members.row.panel` | `{ scopeKey, member, reload }` | the host's line under a member's name (their details, a link to their work there) |
| `guard.signInLook.actions` | `{ draft, apply }` | the host's buttons in the sign-in look's header (a brand file to import): `apply(patch, pictures?)` changes the draft, unsaved; `pictures` (`SignInPicture[]`) are ones the host uploaded itself through `/sign-in/images`, shown at their `previewUrl` before saving |
| `guard.signInLook.preview` | `{ look }` | the host's own sign-in page drawn with the draft (`SignInLookView`: the draft and each picture's address, null where it can't be shown yet), in place of the area's outline of it |

`detail.can.erase` and `detail.can.exportData` say whether the person looking may erase the account or export its data.

## Pages for a settings area

`guardPages({ section, base, weight, titles, about, directories, visible, host })` gives the area's pages for a host to
file under its sections, as `aiPages` and `agentPages` do: `guard.accounts`, `guard.groups`, `guard.directories`,
`guard.signup` and `guard.anonymous`, under `base` (`/admin` by default). Each is drawn by the host's catch-all route
with the path after its address (a list, then one item: `/admin/accounts/{id}`, `/admin/accounts/{id}/merge`), so its
links are `guardRoutes(base)`'s. `host` gives who sees them (`guard.site.admin`); `directories: false`, for a server with
the Directories feature off, leaves the directories page out and sign-up's hint about it. The titles are the area's
English words unless `titles` gives the host's.

## Pages and screens

| Screen | Props | Page |
|---|---|---|
| `AccountsScreen` | `routes`, `source` | the accounts, searched, filtered by status, sorted, grouped by status or directory, a page at a time, with the columns the reader picks (kept in their browser) and an export; an internal account made, invitations, and an account quick-edited, in `AccountDialog` and `InviteDialog`; each row's menu; `DuplicatesPanel` |
| `AccountScreen` | `id`, `routes` | an account: name, addresses, second factor, identities, groups, merges; lock, unlock, merge |
| `MergeScreen` | `id`, `into`, `routes` | merging an account into another: what moves first, then the merge |
| `GroupsScreen` | `routes`, `source` | the groups, searched, filtered by directory and kind, grouped by kind or directory, with the columns the reader picks and an export; a group or an organization made, and one made here quick-edited, in `GroupDialog`; each row's menu |
| `GroupScreen` | `id`, `routes` | a group: names, members, parents, nested groups (`GroupTree`), second factor, organization, everyone in it |
| `DirectoriesScreen` | `routes` | the directories in order: adding, reordering, syncing |
| `DirectoryScreen` | `id`, `routes` | a directory: its settings, a connection test and a test sign-in, syncs |
| `SignUpScreen` | `directoriesPage` | sign-up's settings; `directoriesPage: false` when the host has no Directories page, so the hint doesn't send people there |
| `SignInLookScreen` | `defaultImageUrl`, `brandColours`, `backgrounds`, `onChanged` | the sign-in page's look (**AbpGuard.HttpApi 0.16.0**, `/sign-in/look` and `/sign-in/images`): its layout (centred, beside a photo, on the photo), the photo's side and the point kept in view, a photo and a logo uploaded (shown before saving at the host's `previewUrl`, if it gives one), a brand colour and a background, and a headline and a line in each language; a preview; saved with the save bar (a step-up). `defaultImageUrl` is the host's own photo (its `ISignInPictures.DefaultImage`); the colours offered are the area's unless given |
| `AnonymousScreen` | `roleName` | what anonymous visitors are given; `roleName` names a role the host ships in the reader's language |

A scope's members, for the host's page about the scope (a project's Members settings, a unit's people):

| Screen | Props | For |
|---|---|---|
| `ScopeMembersScreen` | `scopeKey`, `title`, `description`, `searchAccounts`, `searchGroups`, `onChange` | who has which role there (a person, a group, anonymous visitors), through `/scopes/{scopeKey}/members` (**AbpGuard.HttpApi 0.10.0**, the host's `IScopeMembership` answering the scope). Only the roles the caller may give, and to whom, are offered; a role changes in its row (a new grant, the end kept), a member is added in a dialog (with an end, and the host's details), and removed after asking. Each write is a step-up ("members"). The pickers search `members/candidates` by default (**AbpGuard.HttpApi 0.11.0**: whoever may change the members finds active people, agents marked, and groups), and against an older server AbpGuard's own account and group lists, which need the caller to read accounts and, for groups, to be a site admin; a host's `searchAccounts` and `searchGroups` (`PickerPerson`, `PickerGroup`) win over both. Role names are the server's (`ScopeRoleOption.Name`), so the host gives them in the request's language |

A person's own, for the host's page about them:

| Screen | Props | For |
|---|---|---|
| `MySecondFactorsPanel` | `setUpNow`, `onSetUpChosen`, `onChange` | their passkeys and authenticator apps, recovery codes; adding a passkey (the foundation's `createPasskey`), setting up an app, removing one, renaming a passkey, each in a dialog. Setting up a first factor counts two steps (the app, then its recovery codes); recovery codes show once, in a dialog left only by "I've saved them". Each change is a step-up the foundation's dialog asks. `setUpNow` opens the app's setup at once (signing in sent them there); `onChange` tells the host their factors changed |
| `MySessionsPanel` | `signedOutHref` | where they're signed in (browsers, the phone app, scripts), this one marked; ending one or all but this one, each after asking; ending this browser's session signs them out and loads `signedOutHref` (the site's root by default). `describeAgent` names a browser from its user agent |
| `MyTokensPanel` | `projects`, `tools` | their personal access tokens: made (a name, read or read and write, the host's places and tools when the host gives loaders for them, how long it lives within the site's limit; the secret shown once), regenerated and revoked. `TokenTable` and `NewTokenDialog` are exported for a site's list and a service account's tokens |
| `MyAppsPanel` | | the apps they've allowed to act for them, with what access and when last used; each can be taken back |
| `StrongFactorBanner` | `strongFactor`, `setUpHref` | a site admin required to have a strong factor who has none yet: by when, and a link to set one up |

Privacy, the person's: `MyPrivacyPanel` (the notice they accepted, withdrawing consent), `MyDataPanel` (a copy of their
data) and `MyErasurePanel` (asking for their account to be erased, or taking a waiting request back); `isService` hides
what a service account has no use for. `PrivacyNoticePrompt` asks whoever is signed in to accept a new notice;
`NoticeLink`, `NoticeBody` and `NoticeAcceptance` are its parts for a sign-up or portal form. The site admins':
`PrivacyNoticeAdminPanels` (publishing the notice, consent withdrawals to handle; `stores` names the host's data
stores), `RetentionPanel` (how long each kind of data is kept and sweeping now; `owners` orders the host's modules and
`ownerNames` names its plugins), `ErasureAdminPanels` (requests, erasures, outside people's erasure, and legal holds on
accounts and addresses), `AccountDataExportButton`, `EraseAccountButton` and `OutsideDataExportPanel`. A notice is
drawn by the host's Markdown renderer in the slot `guard.markdown` (`{ source }`), as plain text without one. The words
say "the site's privacy settings" and "their own account page"; a host with its own names for those pages gives the
keys through its texts.

For site admins' security pages: `SecurityAudit` (`account`, `kinds`) is the site's security log, newest first, filtered
by kind and text, an entry opening with all it recorded, and what the filters keep downloading as CSV; `useAuditLabel`
names an event type (a host names its own types in the texts `securityAudit.types.{type_with_underscores}`).
`SecondFactorMethodsPanel` is which ways a code may be sent by (a host names its channels in
`secondFactor.sender.{method}`). `SecurityFeedPanel` is the security log as a signed feed to a watching system, its
secret shown once; `SecurityAlertsPanel` checks the alerts site admins are told now. Either hides itself where the site
turned its feature off.

`AdminAppsPanel` is the site's OAuth apps for site admins (MCP clients that registered themselves and apps made here,
a confidential one's secret shown once). `OAuthConsentForm` is the consent page's form: give it the authorization
request's `query`, and the host's `readScope` and `csrfCookie` when it renamed AbpGuard's (`api.read`, `guard_csrf`).

`AppSetup`, `RecoveryCodes` and `CodeInput` are exported for a host's sign-in, which sets up a factor the same way, and
`AppSetupDialog` and `RecoveryCodesDialog` for one that wants them in a dialog. Their parts are exported for a host's own
layout: `useAppSetup` and `AppSetupFields` (the QR code, the key and the first code), and `RecoveryCodesList` and
`useRecoveryCodesFile` (the codes, and copying or downloading them).

The panels the pages are made of are exported too, for a host's own pages: `AccountEmailsPanel` (`base` is `/accounts/{id}`
for an admin or `/me` for the person; removing an address asks first, and the person may send the link again to one
still waiting for it, which needs **AbpGuard.HttpApi 0.10.0**), `AccountNameEditor` (Change opens a dialog),
`AccountSecondFactorPanel`, `MergesPanel`, `GroupTree`,
`GroupTwoFactorPanel`, and `DirectoryForm`. A host that keeps its own lists (one with saved views, say) makes and
quick-edits accounts with `AccountDialog` (`editing` is `{ mode: 'create' }` or `{ mode: 'edit', id }`), invites with
`InviteDialog`, and gives its rows `useAccountMenu` (the menu's entries for a row, and the `confirm` to render once,
under the host; a row's `{ id, username, status, email, lastLoginAt, isService, isAgent, invited }` is enough).
Deleting or deactivating asks first, with the host's options in the slots `guard.account.delete.options` and
`guard.account.deactivate.options` (`{ accountId, isService, register }`: what an option registers runs only once it's done).
`CreateAccountPanel` is deprecated. Such a host makes and quick-edits groups with `GroupDialog` (`editing` is
`{ mode: 'create' }` or `{ mode: 'edit', id, group? }`: by its id, it loads the group), and its rows use `GroupKindPill`,
`useDeleteGroup` (the confirm, then the delete, in the caller's action), `canEditGroup` and `canDeleteGroup` (a row's
`{ id, isLocal, kind }` is enough: AbpGuard's own groups are known by `isSystemGroupId`). `CreateGroupPanel` is
deprecated.

## Exports

The screens and panels above, `guardPages`, `guardRoutes`, `useAccountCan`, `isSystemGroup`, `useWrittenName`,
`useSenderName`, `useGuardTexts`, and the API's types (`GuardTypes`).
