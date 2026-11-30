# Changelog

## 0.2.0-next.69

A prerelease under npm's `next` tag.

- guard › `SignInLookScreen`: the `guard.signInLook.actions` slot's `apply(patch, pictures?)` takes the pictures a host
  uploaded itself (a brand file's logo), so they show at their preview address before the look is saved.

## 0.2.0-next.68

A prerelease under npm's `next` tag. (The tag `v0.2.0-next.67` was pushed by mistake onto the commit before
this release, whose version was still next.66; its run stopped at the version check, so 0.2.0-next.67 was never published.)

- guard › **`SignInLookScreen`**, on AbpGuard.HttpApi 0.16.0 (`/sign-in/look`, `/sign-in/images`): the sign-in page's
  look for a site's admins (centred, beside a photo or on it; the photo's side and the point kept in view; a photo and
  a logo uploaded and shown before saving at the host's `previewUrl`; a brand colour and a background; a headline and a
  line in each language), saved with the save bar (a step-up). A preview outlines the page; a host draws its own in the
  slot `guard.signInLook.preview` (`{ look }`), and adds its own actions in `guard.signInLook.actions` (`{ draft, apply }`).
  `defaultImageUrl` is the host's own photo. The guard area's types are AbpGuard.HttpApi 0.16.0's.

## 0.2.0-next.66

A prerelease under npm's `next` tag.

- New area **webhooks** (`@abpjs/ui/webhooks`), on AbpWebhooks.HttpApi 0.7.0: `WebhooksScreen` (the site's or a
  scope's webhooks, with the events and service accounts the server offers, the secret shown once, and each webhook's
  deliveries) and `webhooksPages`. A host serving a scope's webhooks under its own prefix gives
  `paths['webhooks.scope']`, and names its events through the words `eventNames.<event>`.

## 0.2.0-next.65

A prerelease under npm's `next` tag.

- New area **cluster** (`@abpjs/ui/cluster`), on AbpCluster.Backups.HttpApi 0.8.0: `BackupsScreen` (the schedule, a
  backup now followed to done, each backup's log, the dump's download through its one-time link) and `backupsPages`.
  Jobs and queues join it once AbpCluster.Coordination has its API.

## 0.2.0-next.64

A prerelease under npm's `next` tag.

- connections › `ConnectionsScreen` and notify › `MailLogScreen`: a list the server refuses (a scope the person doesn't
  manage) shows only the reason, not a table's skeleton that never fills.
- guard › `isNoticeRefusal` goes by the error's code alone, so a host's own error class counts as the refusal too.

## 0.2.0-next.63

A prerelease under npm's `next` tag.

- guard: the privacy screens, moved from the product (extraction plan, round 2): the person's `MyPrivacyPanel`,
  `MyDataPanel` and `MyErasurePanel`; `PrivacyNoticePrompt` and the notice's parts (`NoticeLink`, `NoticeBody`,
  `NoticeAcceptance`, `usePrivacyNotice`); the site admins' `PrivacyNoticeAdminPanels`, `RetentionPanel`,
  `ErasureAdminPanels` (with AbpGuard's legal holds), `AccountDataExportButton`, `EraseAccountButton` and
  `OutsideDataExportPanel`; a new slot `guard.markdown` for the notice's Markdown; their words in English and Arabic,
  saying where things are without a host's page names.

## 0.2.0-next.62

A prerelease under npm's `next` tag.

- guard: site admins' security screens, moved from the product (extraction plan, round 2): `SecurityAudit` (the
  security log, filtered, an entry's details, CSV), `useAuditLabel` and `AUDIT_KINDS`, `SecondFactorMethodsPanel`,
  `SecurityFeedPanel` and `SecurityAlertsPanel`, with their words in English and Arabic.

## 0.2.0-next.61

A prerelease under npm's `next` tag.

- step-up: the registered handler and the ask in progress live on `globalThis` (`Symbol.for('abpjs.step-up')`), so a
  call through `@abpjs/ui/step-up` finds the dialog a host registered through the main entry (each entry is built
  apart, with its own copy of the module).
- `@abpjs/ui/step-up` exports `looksLikeCode` too (the main entry's export is unchanged), and `codeDigits` says it's
  never for a recovery code.

## 0.2.0-next.60

A prerelease under npm's `next` tag.

- `@abpjs/ui/step-up`, an entry with no React or DOM (extraction plan, round 2): `stepUpPlan(need, can)` (which way
  first, which others from each stage, whether a strong factor must be set up first, whether the code goes alone or
  with the password), `stepUpRefusal`, the answer's type and `codeDigits`, beside `stepUpNeedOf`, `requestStepUp`,
  `setStepUpHandler`, `STEP_UP_REQUIRED`, `STRONG_FACTOR_REQUIRED` and the step-up words in English and Arabic. A phone
  passes `passkeyFirstAtAnyLevel` to offer a passkey first at the password level too. `StepUpDialog` asks by the same
  plan, so the web and a phone can't drift apart. Two changes in the dialog: a passkey reached from a code at the
  password level offers "Use your password instead" (it offered the password-and-app way, which belongs to the strong
  level); and a strong step-up for someone with neither a passkey nor an app goes to setting one up, never the
  password alone.

## 0.2.0-next.59

A prerelease under npm's `next` tag.

- guard: the person's sessions, tokens and apps, and the OAuth consent form, so every app on AbpGuard has them:
  `MySessionsPanel` (`signedOutHref`; `describeAgent`), `MyTokensPanel` with `TokenTable` and `NewTokenDialog` (the
  host's `projects` and `tools` as loaders; without them a token is for everywhere and every tool), `MyAppsPanel`,
  `AdminAppsPanel`, and `OAuthConsentForm` (`readScope` and `csrfCookie` when the host renamed AbpGuard's). Their words
  in English and Arabic.

## 0.2.0-next.58

A prerelease under npm's `next` tag.

- notify › `MailMessageDialog` takes `load(id)`: a host reads the message from its own route (a record's mail, under the
  record's rights) instead of the mail log's.

## 0.2.0-next.57

A prerelease under npm's `next` tag.

- New area **connections** (`@abpjs/ui/connections`), on AbpConnections.HttpApi 0.12.0: `ConnectionsScreen` (the
  site's or a scope's connections), `MyConnectionsPanel` (each person's own sign-ins), `ConnectionCallback` (the host's
  sign-in page) and `connectionsPages`.
- New area **notify** (`@abpjs/ui/notify`), on AbpNotify.HttpApi 0.12.0: `MailSettingsScreen`, `MailLogScreen` and its
  parts, `NoticeSettingsPanel` and `notifyPages`.

## 0.2.0-next.56

A prerelease under npm's `next` tag.

- guard › `ScopeMembersScreen`: the pickers ask `members/candidates` only once two characters are typed (as a person
  counts them), not as the add dialog opens.

## 0.2.0-next.55

A prerelease under npm's `next` tag.

- guard › `ScopeMembersScreen`: the pickers fall back to `/accounts` and `/groups` only when the server has no
  `members/candidates` route (a 405, or a 404 without AbpGuard's error body); AbpGuard's own 404, for a scope that has
  gone, shows as the error it is.

## 0.2.0-next.54

A prerelease under npm's `next` tag.

- guard › `ScopeMembersScreen`: the add dialog's pickers search AbpGuard 0.11.0's `members/candidates`, so a scope's
  managers who aren't site admins find people and groups to add; an agent's account is marked "Agent". Against a 0.10.0
  server (405 there) they fall back to `/accounts` and `/groups`, as before; a host's `searchAccounts` / `searchGroups`
  still win. `api.d.ts` gains `ScopeCandidatesDto`.

## 0.2.0-next.53

A prerelease under npm's `next` tag.

- guard › `ScopeMembersScreen`: the add dialog's Role starts on "Choose a role", and Add waits until one is picked, so a
  hurried add never gives the first (often the most powerful) role; with one role on offer, that one is chosen.

## 0.2.0-next.52

A prerelease under npm's `next` tag.

- guard: `ScopeMembersScreen({ scopeKey })`, a scope's members through AbpGuard 0.10.0's scope members (the host's
  `IScopeMembership`): each person, group and anonymous visitors with their role, its end and since when; only the roles
  the caller may give, and to whom; a role changed in its row (a new grant, the end kept), a member added in a dialog
  (who, the role with its description, an optional end, the host's details) and removed after asking; a repeat says the
  member has the role already. Slots `guard.members.add.fields` (`{ scopeKey, principalType, register }`, the details
  sent with the add) and `guard.members.row.panel` (`{ scopeKey, member, reload }`). The pickers search AbpGuard's own
  lists unless the host gives `searchAccounts` / `searchGroups`.
- guard › Your account: an address stays on one line in `AccountEmailsPanel`'s table (it scrolls sideways when narrow).

## 0.2.0-next.51

A prerelease under npm's `next` tag.

- guard › Your account's panels as the design canvas draws them (UI round 10, step 79): `AccountNameEditor`'s Change
  opens a dialog (the name in each of the site's languages); `AccountEmailsPanel` asks before removing an address ("This
  address won't point to your account any more") and lets the person send the link again to one still waiting for it
  (`POST /me/emails/{id}/resend`, AbpGuard 0.10.0; a 429 shows the server's "try again"); `MySecondFactorsPanel` sets up
  an app, adds a passkey and shows recovery codes in dialogs. A first factor counts two steps ("1 of 2": scan and the
  first code; "2 of 2": the recovery codes), and recovery codes, new or a first factor's, show in a dialog left only by
  "I've saved them". New exports: `AppSetupDialog`, `RecoveryCodesDialog`, and the parts `useAppSetup`,
  `AppSetupFields`, `RecoveryCodesList` and `useRecoveryCodesFile`; `AppSetup` and `RecoveryCodes` are unchanged.
- guard: `api.d.ts` from AbpGuard 0.10.0's document (scope members, the export choices, the Your account endpoints).

## 0.2.0-next.50

A prerelease under npm's `next` tag.

- Lists: `ListToolbar`, a paged list's toolbar (`useListState`) as `QueryableList`'s is. The screen's search and filters
  come first, then Sort (beside the headers' own, the phone's way to sort), Group (a menu of what the list groups by),
  Columns (`ColumnsPopover`), and Export: the export dialog picks every row or what the list finds, the columns and a
  CSV's separator, and previews the file's first rows; the screen writes the file. `useListColumns` keeps which columns
  show and their order, and the reader's choice in this browser (`storageKey`); the row's key and menu can always show.
  `useListGrouping` draws a grouped list's rows under headers with every group's count across pages, which fold.
  `ListQuery.groupBy`, `ListPage.groups` and `ListState.groups` / `setGroupBy`: `abpListParams` sends `groupBy`,
  `abpListSource` reads `groups`, and `abpExportParams` asks an ABP export (`columns`, `headers`, `separator`) for what
  the list shows. A host may hold the columns itself (`value`, `onChange`), as a saved view does; then nothing is kept
  in the browser.
- The export dialog takes any list's columns and rows (`{ id, label }`, `{ id, values }`), not only a query's.
  `ExportMenu` takes `formats`: with one, it's a plain Export button that opens it, with no menu of one item.
- The Group button, in `QueryableList` and `ListToolbar`, is named by what it shows ("Group: Status"), so a screen
  reader hears the list's grouping. An export cancelled while its file was written no longer says the file is ready.
- `useListColumns` reads the reader's columns before the browser paints, so a list opened in the app never shows the
  default columns first. A page drawn on the server shows the defaults while its rows load.
- guard › Accounts and Groups on `ListToolbar`: Sort, Group (Accounts by status or directory, Groups by kind or
  directory, each group with its count), the columns each reader picks (kept in this browser as `guard.accounts` and
  `guard.groups`), and Export, which asks AbpGuard for every row or what the list finds, with the columns shown, their
  headers in the reader's language and the CSV's separator. The export's choices need AbpGuard 0.10.0; an older server
  sends its default file.

## 0.2.0-next.49

A prerelease under npm's `next` tag.

- agent: `ForgetChatsOption` takes `isService` and shows nothing for a service account, which chats with no one (the
  slots guard.account.deactivate.options and guard.account.delete.options may carry it).
- guard › Accounts: the options slots carry `isService` (so an option can hide itself for a service account), and the
  confirm runs the host's options before it closes, busy meanwhile, so an option's save is still registered when it runs.

## 0.2.0-next.48

A prerelease under npm's `next` tag.

- `ConfirmDialog` takes `children`, drawn in the body after the description and before `typeToConfirm`: a host's
  options for the act (a checkbox, a `HostSlot`) under the host, out of the description's paragraph. `useConfirm()`'s
  options are unchanged.
- guard › Accounts, the design canvas's board (UI round 10's People boards), on AbpGuard 0.9's people actions:
  `AccountDialog` makes an internal account (username, display name, an address, a password with the site's
  "At least N characters") and quick-edits one by its id: the display name by language (an internal account's), Active
  or Inactive, a link to set a new password, the invitation again, Delete for an account nobody has used; addresses and
  the rest stay on its page. `InviteDialog` invites people (a line or a comma each, "Name <address>" for a name), those
  refused kept with why. `AccountConfirm` asks before a delete or a deactivation with the host's options for it (the
  slots `guard.account.delete.options` and `guard.account.deactivate.options`, `{ accountId, register }`, their saves run
  only once it's done). `useAccountMenu` is a row's menu for the area's list and a host's own (`accountActions`: what
  suits the row). `AccountsScreen` opens them from New account, Invite people, a username and each row's menu, and
  says when nothing matches. `CreateAccountPanel` is deprecated.

## 0.2.0-next.47

A prerelease under npm's `next` tag.

- The documents viewer's Word notice says what AbpDocuments 0.12.0 does: a Word file has the pages Word last laid out,
  and one saved by another program a page at each page break.
- `SelectField` is disabled by its `Field`'s `disabled` too (Chakra's select took the field's unset `disabled` over
  its own), and its layout props (`maxW`, `minW`, `flex`, `alignSelf` and the like) size the whole control, the chevron
  with the select, not only the select inside.
- guard › Groups, the design canvas's board (UI round 10's People boards): `GroupDialog` makes a group (its name by
  language, Group or Organization, a description, an organization's email domains; groups are made in the internal
  directory) and quick-edits one made here, by its id or the list's `GroupDto`, with the group as it will be beside the
  fields; the edit links to the group's page for its members and deletes it unless it's AbpGuard's own. `GroupsScreen`
  opens it from New group and a name, and each row has a menu (edit, manage members or open its page, delete); a
  description is one line in its own direction, and nothing matching says so with Clear filters. For a host's own list:
  `GroupKindPill` (the kinds' tones), `useDeleteGroup` (the confirm and the delete), `canEditGroup`, `canDeleteGroup`
  and `isSystemGroupId` (AbpGuard's admins and users groups by their fixed ids). `CreateGroupPanel` is deprecated.
- guard › Directories: a directory's name shows its focus ring.
- The documents viewer opens an uploaded PDF with pdf.js's `isEvalSupported` off and pictures in it capped at 40M
  pixels.

## 0.2.0-next.46

A prerelease under npm's `next` tag.

- The documents area's `api.d.ts` generated from AbpDocuments 0.12.0 as Insight serves it; the viewer's passages,
  figures and notes use those types, and boxes written as strings are read as numbers. Checked against a live 0.12.0:
  a PDF's passage marked on its lines, a figure's picture and description, a note added from a selection (its range
  accepted by the server) and deleted, a Word file's Arabic figure.

## 0.2.0-next.45

A prerelease under npm's `next` tag.

- The documents viewer's second round, on AbpDocuments 0.12.0: a PDF drawn by the viewer with the host's pdf.js (the
  page on a canvas, its text layer selectable, the cited passage's boxes marked and scrolled to; the browser's own
  viewer without pdf.js), `passage` and `figure` props from the host's address, the passage's exact range marked in the
  text, a figures panel ("Described by a model", the text inside, why one isn't described) and notes on a selection or
  a figure (edit and delete when the note allows). en and ar, right to left.
- `AbpHost.pdf` (`load`, `workerSrc`, `loadWorker`): the host's pdf.js; the package doesn't depend on it.

## 0.2.0-next.44

A prerelease under npm's `next` tag.

- `DataTable` draws its empty state under the table, not in a cell: a wide table scrolls sideways on a phone and cut a
  drawn empty page off.

## 0.2.0-next.43

A prerelease under npm's `next` tag.

- The `documents` area, `@abpjs/ui/documents`, on AbpDocuments.HttpApi: `DocumentsScreen` (a scope's library: upload
  with the server's kinds and size limit checked before sending, a data class, indexing statuses polled while any is
  in progress, search, rename, re-read and delete; a failed one says why), `DocumentViewer` (a document at a page, its
  text with the cited passage highlighted, a page picker, the original PDF or picture inline, download) and
  `DocumentStatusPill`; rights `documents.scope.read`, `.add`, `.manage`; slots `documents.list.actions` and
  `documents.viewer.actions`; words in English and Arabic.
- `readTable`'s doc says what `sheet` is: `{ sheet, sheets }`, the sheet read and how many visible sheets there are.

## 0.2.0-next.42

A prerelease under npm's `next` tag.

- `ColumnMatcher`, matching a file's columns to fields before an import: one row per column with its header and first
  values, then where it goes (a field there already, a new field named in place with its type, or nowhere) and the
  host's own controls (`renderExtra`); a line counts them ("5 columns: 1 new, 3 matched, 1 skipped") and says what must
  be fixed (a field picked twice, a new field without a name, two new fields with one name). Controlled; words through
  `labels`. A column turned into a new field starts on the type its values suggest (`typeOf`).
- Helpers: `guessType(values)` (integer, decimal, boolean, date, timestamp, uuid or text), `guessTargets(headers,
  samples, fields?)` (a header to the field of that name or label, ignoring case and spacing, else a new field),
  `columnCounts` and `columnProblems`; `ColumnTarget` is `{kind: 'skip'}`, `{kind: 'field', name}` or
  `{kind: 'new', name, type}`.

## 0.2.0-next.41

A prerelease under npm's `next` tag.

- `Field`: `optionalText` ("Optional") reads apart from its label: a space before it, quieter and not bold. It ran into
  the label ("MessageOptional").

## 0.2.0-next.40

A prerelease under npm's `next` tag.

- Agent area, deleting all of someone's chats at once (AbpAgent.HttpApi 0.9.0): "Delete all chats" in the chat panel's
  list; `MyAgentChatsPanel` for a person's privacy page ("Your chats with agents", delete all); `PersonAgentChatsAction`
  (`accountId`, `name`) for a site admin on someone's account page; `ForgetChatsOption` (`accountId`, `register`) for
  the slots `guard.account.deactivate.options` and `guard.account.delete.options`, "Also delete their chats with
  agents", which joins the dialog's save only when ticked; `useDeleteAllChats`. A toast says how many went, and how many
  wait for their run's step. New `chats.*` texts in English and Arabic; the types are 0.9.0's (`AgentChatsDeleted`).

## 0.2.0-next.39

A prerelease under npm's `next` tag.

- storage, from a review of next.37: a test that fails no longer leaves the last one's results; a running copy is read
  again a second after each answer, so slow answers don't pile up; the copy's progress is announced (a polite live
  region); a state the area doesn't know shows as itself; a problem without a store keeps its file's name and its own
  row; the previous storage's place is set apart (U+2068 … U+2069), so a path or URL keeps its order in right-to-left
  text; and an address under the page shows "There is no such page" with the way back, not the page.

## 0.2.0-next.38

A prerelease under npm's `next` tag.

- Files as tables, for any "import from a file" flow: `readTable(file)` gives a CSV's or an Excel workbook's rows as
  text cells, the header first (a workbook's first visible sheet, named in `sheet` when there are several).
  `readXlsx` reads an .xlsx in the browser with no library (numbers as Excel shows them, date-styled cells as
  yyyy-MM-dd in either date system, formulas as their last values) and throws `XlsxError` (`old` for an .xls or a
  file with a password, `broken`, `tooBig`, `noSheet`). `parseCsv` (RFC 4180, the separator guessed by
  `guessSeparator`), `writeCsv` and `remapCsv` (columns renamed or left out) prepare rows for an import on a server;
  `tableKind` tells a CSV, a workbook and an older Excel file apart by name and type.

## 0.2.0-next.37

A prerelease under npm's `next` tag.

- The `storage` area (`@abpjs/ui/storage`), AbpCluster.Storage's screen on AbpCluster.Storage.HttpApi 0.6.0 or later:
  where the site keeps its files (the provider and its place, never a key) and what's kept there, a test of each store
  with its time and the storage's own reason when it fails, and, while a previous storage is being left, the copy from
  it, read again every second while it runs, with its counts and first problems. Starting the copy is the one sensitive
  action: a host's step-up answers its 403 through the host's request. `storagePages({ section, href, ... })` gives the
  settings page (one component per address), `StorageScreen` the page itself; the right is `storage.site.admin`, the
  slot `storage.page.actions`, and a host names its stores with the words `storeNames.<store>` or `storeName`. Words in
  English and Arabic, counts with plurals; the store list joins in the reader's language.

## 0.2.0-next.36

A prerelease under npm's `next` tag.

- `WidgetBoard`, the design canvas's dashboard widget container and layout, beside `DashboardGrid` (which is unchanged,
  12 columns by default). Widgets lie on 60 tracks counted from the start edge, each as tall as its content, packed in
  order as high as they fit; `y` is only their order and comes back renumbered 0, 1, 2…. Every widget gets one
  container: its title, then a move grip, Expand / Restore width and the ⋯ menu (grip and Expand show on hover, focus
  or touch, their space kept). Expand stretches it across the board in place and isn't saved. A handle on the end edge
  sets the width (pointer, arrow keys, Home and End), never under the widget's readable minimum (`minWidth`). Dragging
  from the grip moves a ghost and a dashed slot, snapped to neighbours' edges within 2 tracks; over a widget's top half
  it takes that place; Escape cancels. With the grip focused, Left and Right move 5 tracks (Shift 1), Up and Down past
  the neighbour above or below, Home to the top, End to the end, mirrored right to left; each move is announced. The
  ⋯ menu has the host's items, the width presets (half, two-thirds, full) and Move up / down, then the host's red items.
  Below 720 px every widget is full width in order, without handles. `onLayoutChange` fires once per finished gesture.
  `fromTwelve` reads a 12-column layout on 60 tracks; `appendAt` places a new widget.

## 0.2.0-next.35

A prerelease under npm's `next` tag.

- guard › Directories, the design canvas's board:
  - **New directory**, and a directory's name, open a wide `FormDialog` beside a preview: the name, the type, how often
    it syncs ("On request only" when empty), and whether it's active and lets people sign in. A connector's settings
    come once its type is chosen. Editing keeps the type, and **Delete directory** is the red link at the footer's start.
  - A row's menu edits the directory, opens its page (sync runs, connection tests, everything else), syncs it now
    (off for a type that doesn't sync), moves it up or down in priority, turns it off or on, or deletes it.
  - Priority counts from 1. The internal type is named in the area's words, and a type that doesn't sync has no sync
    interval.

  `DirectoryFields` are the directory's fields without a form of their own, shared by the dialog and the directory's
  page (`DirectoryForm`); `compact` gives one column. Active and sign-in are switches. `directoryRules.ts` holds the
  editing start (a stored secret starts empty, so it's kept), which types sync, and moving, tested in
  `tests/directory-rules.test.mjs`. New words in `directories` (`priority`, `internal`, `on`, `off`, `menuLabel`, `edit`,
  `openPage`, `deactivate`, `activate`, `newTitle`, `editTitle`, `deleteDirectory`, `namePreview`, `sync`, `syncEvery`,
  `onRequest`, `savedWithWarnings`) and `directoryForm` (`minutes`, `namePlaceholder`). `add`, `syncInterval`,
  `syncIntervalHint` and `signInEnabled` say it as the canvas does, and `addedWithWarnings` is gone.

## 0.2.0-next.34

A prerelease under npm's `next` tag.

- `EmptyState variant="page"`: on a screen narrower than its drawing (375 px), the drawing is clipped at its faded
  sides instead of pushing the page sideways.
- `FormDialog`: a change that puts a field right (picking in a select, typing the missing value) takes its red border
  and its line in the "Fix these fields" summary away at once, rather than when the field is left. A field still wrong
  keeps them until it's left.
- guard › Anonymous access, the design canvas's board:
  - **Give a role** opens a wide `FormDialog`. The role and the place are chosen from AbpGuard's places
    (`GET /anonymous/places`): a place offers only its own roles, and a role only the places offering it. The preview
    shows anonymous visitors, the role, where, and what the role can do, beside the warning that anyone on the
    internet gets it.
  - The rows show the role as a tag, the place's name and code (as the places list names them), and since when.
  - A row's menu changes the role in one step or removes it.
  - With no roles given, the page is its empty state, with Give a role.
  - A role already given in a place isn't offered there again, and a place with nothing left to give isn't offered.
    Change role saves only a different role.

  `roleDescription` joins `roleName` for a host's own roles. `anonymousRules.ts` holds the choosing, tested in
  `tests/anonymous-rules.test.mjs`. New words: `giveRole`, `dialogTitle`, `changeTitle`, `chooseRole`, `chooseWhere`,
  `warning`, `who`, `can`, `give`, `change`, `given`, `changed`, `emptyTitle`, `emptyText`, `emptyTextNoPlaces`,
  `placeWithCode`, `tableLabel`, `actions`, `menuLabel` and `notListed`. `revoke`, `revokeTitle` and `revoked` now say Remove role, and `empty` is gone.
- `PreviewCard`: an item's `wrap` lets a long value (a description) run to three lines.

## 0.2.0-next.33

A prerelease under npm's `next` tag.

- The `languages` area, `@abpjs/ui/languages`: AbpLanguages' screens on AbpLanguages.HttpApi 0.7.0 (`paths.languages`,
  `languages.site.admin`). `languagesPages` gives Settings one page: the site's languages (direction, fallback, how far
  each is translated; add, edit, turn on or off, make the default, remove) and each language's translation editor
  (every text beside its English source and what ships, filtered by status and catalog, searched, saved from a
  `SaveBar`, exported and imported as a translator's file). `onChanged` lets the host read its languages and texts again
  after a change, without starting the editor afresh; `mainCatalog` and `catalogName` name the catalogs; the
  `languages.list.actions` slot takes the host's own links. Words in English and Arabic.
- `AgentPermissionsPanel` (the design canvas's "Agents you always allow"): one row per agent and scope, with who made
  the agent, its tools together by title, the scope, since when and when last used; Remove takes the whole row back
  after a confirm ("It will ask you again before using these tools"). On the person's page, "Allow an agent" opens a
  dialog: the agent, the scope and "Tools without asking", only those AbpAgent says "Always" could answer for
  (`me/permissions/allowable`), with the ones already given checked. On an agent's page, one row per person. Needs
  AbpAgent.HttpApi 0.7.0. New and changed `permissions.*` agent texts; `permissions.what`, `forAgent`, `byPerson`,
  `given`, `takeBack` and `takeBackTitle` are gone.
- The agent area's types are AbpAgent.HttpApi 0.7.0's (`AgentAllowablePlace`, `AgentAllowableAgent`,
  `AgentAllowableTool`; `AgentPermissionInfo` gains `toolTitle`, `madeBy` and `agentNames`).

## 0.2.0-next.32

A prerelease under npm's `next` tag.

- `QueryableList` export dialog (the design canvas's Export to CSV and Excel): the Export menu's format opens a dialog
  with the rows (what the query finds, or all of them), the columns (those shown picked first), a CSV's separator
  (comma, semicolon or tab) and the first rows as the file will hold them. Export closes it; a toast says the file
  is being prepared, with Cancel, then that it's ready. `onExport(format, options)` gets `QueryExportOptions`
  (`columns`, `all`, `separator`, `signal`). New optional `queryList` labels: `exportTitleCsv`, `exportTitleExcel`,
  `exportRows`, `exportFound`, `exportAll`, `exportColumns`, `exportSeparator`, `exportComma`, `exportSemicolon`,
  `exportTab`, `exportPreview`, `exportRun`, `exportCancel`, `exportPreparing`, `exportReady`.
- `AppShell`: a top-bar item with `children` (a person's starred projects under Projects) gets a chevron beside its
  name that opens them in a menu; the name still opens the page. `childrenTitle` heads the menu ("Starred") and
  `childrenLabel` names the chevron for screen readers. The drawer lists them under the item, as before.
- `Panel` folds. `collapsible` makes its header a button with a chevron before the title (pointing to the end when
  folded, down when open), and the description, the body and the footer fold away while the actions stay and keep
  working.
  `defaultCollapsed`, or `collapsed` with `onCollapsedChange`; `summary` is a line shown in the header while folded
  ("2 groups"), hidden on narrow screens.

## 0.2.0-next.31

A prerelease under npm's `next` tag.

- `SaveBar`: a page edited in place with unsaved changes. A bar on the selected tint floats at the foot of the window,
  centred, with the question, how many changes wait (`count`, or the host's `message`), Discard and Save (`busy`,
  `saveDisabled`). New optional labels: `saveBar`, `unsavedChanges` (ICU plural on `{count}`), `discard`, `save`.
- guard: the types come from AbpGuard 0.9.0's document. The page answers are `GuardPagedResultDto` (`groups` beside
  `items`), and `types.ts` names the people actions' inputs and answers.
- guard › Sign-up, the design canvas's board:
  - the allowed domains are a list, with Add domain and Remove, each checked as a domain and listed once;
  - with sign-up on, the directory is required, and the field says so;
  - the save bar replaces the Save button, and Discard puts back what's saved;
  - a domain typed but not added counts as a change and is added on Save; one that isn't a domain stops the save;
  - never set up, the page is its empty state, with Turn on sign-up.

  Words: `off`, `directoryRequired`, `anyDomain`, `addDomain`, `add`, `removeDomain`, `domainInvalid`, `domainTwice`,
  `emptyTitle`, `emptyText` and `turnOn` are new; `enabled`, `directory` and `domains` say it as the canvas does;
  `domainsHint` and `save` are gone.

## 0.2.0-next.30

A prerelease under npm's `next` tag.

- `ConfirmDialog`: each opening starts with an empty field for `typeToConfirm`, however the last one closed.
- `FormDialog`: `size="wide"` with `preview` and `previewTitle` (the fields beside what they make, under them below
  `md`; the aside is named by its heading), `dangerAction` (a red link at the footer's start that never submits), and
  every Cancel in the `cancel` variant. `PreviewCard` draws what a form makes; `preview` is a new optional label.

## 0.2.0-next.29

A prerelease under npm's `next` tag.

- `RowMenu`: a row's ⋯ menu. It takes items (with an icon, `danger` for red, `disabled`), separators, and a quiet note
  saying who can use the items that are off.
- `Button variant="cancel"`: the one Cancel look, a gray fill a step above the surface in either mode with no border.
  `ConfirmDialog`'s Cancel uses it.
- `ConfirmDialog typeToConfirm`: the confirm turns on only once the person types the given word (a project's key, to
  delete it). Its prompt is `typeToConfirm`, an optional label ("Type {value} to confirm").
- `QueryableList`: `trailingColumn` adds a column after the fields (a row's menu). `cards` with `layout="cards"` draws
  the rows as cards in a grid, with placeholders while loading; filters, sort, saved views and pages work the same.

## 0.2.0-next.28

A prerelease under npm's `next` tag.

- agent: an empty chat list and an empty "mine" list draw `art="agent"`.

## 0.2.0-next.27

A prerelease under npm's `next` tag. (0.2.0-next.26 was tagged but never published: a test list was malformed.)

- `EmptyState variant="page"`: for a page whose whole main content is empty. In place of the icon it draws
  `illustration`, the feature the page is about: `records`, `board`, `views`, `dashboards`, `dashboard`, `reports`,
  `calendar`, `timeline`, `gantt`, `backlog`, `queue`, `comments` or `files`. The drawing is a clear card with softer
  cards either side that fade into the surface. A search that finds nothing (`no-results`, `no-filter-match`) adds a
  small search mark. Errors never get the drawing.
- `EmptyState art`: a small flat drawing in place of the icon, for an empty list in a panel or a settings card:
  `records`, `search`, `done`, `bell`, `handover`, `agent` or `error`.
- `EmptyState layout="inline"`: the drawing, the words and the action on one line, on a quiet surface. The action
  wraps under the words when there's no room.
- The drawings use only the theme's tokens (neutral, accent, amber, green) in light and dark, and are decorative
  (`aria-hidden`). A `no-results` or `no-filter-match` empty state is a polite live region, and an `error` one is an
  alert.
- `PageIllustration`, `EmptyArtDrawing`, `EmptyIllustration` and `EmptyArt` are exported.
- agent: the chat panel spans the page, not the window (its positioner is 100% wide, not 100vw), so the page's
  scrollbar no longer pushes it past the screen's edge.

## 0.2.0-next.25

A prerelease under npm's `next` tag.

- agent: the chat's delete icon is `danger`, red at all times, like every delete (trash) icon.

## 0.2.0-next.24

A prerelease under npm's `next` tag.

- `AddButton`: the one look for every add action inside a page, a panel or a dialog (Add filter, Add condition, Add
  member, a create row). It draws link-coloured bold text after a plus, with no fill, no border and no chevron, and is
  underlined on hover. A page's one main action stays a `primary` Button.
- `IconButton remove`: taking a row out of a list or a form. It is gray at rest and turns red, on a light red fill, only
  on hover. A delete (trash) icon stays `danger`, red at all times.
- `QueryableList`'s Add filter, `FilterBuilder`'s Add condition and ai's Add an alias and Add a limit use `AddButton`.
  Their row icons use `remove`.

## 0.2.0-next.23

A prerelease under npm's `next` tag.

- `Pagination` takes a `form`. `simple` reads as which rows of how many ("26–50 of 112"), then previous and next.
  `numbered` shows the pages, as before, and `compact` shows "Page 3 of 200" between the arrows (`queryList.pageOf`).
  The simple form draws the range from a new `range` prop, and the compact form takes a new `pageOf` prop.
  `pagesShown` and `PaginationForm` are exported.
- `QueryableList` (`pagination`) and `ListFooter` (`form`) default to `simple`, centred under the list: people narrow a
  long list with search and filters rather than jump to a page. A list that wants its pages says `numbered`.

## 0.2.0-next.22

A prerelease under npm's `next` tag.

- guard: AbpGuard.HttpApi 0.8.3 is the minimum. An account's actions follow its `can` alone (no `guard.site.admin`
  fallback), sign-up's directories come only from its settings (no `/directories` call), and `isSystemGroup` reads
  `system` alone.

## 0.2.0-next.21

A prerelease under npm's `next` tag.

- agent: the default texts name no host's things: a scope is a "project", as in `ai`, and what a run or a note is about
  is an "item". A host with other words gives them through `AbpHost.texts.agent`. 17 texts the area never used are gone.

## 0.2.0-next.20

A prerelease under npm's `next` tag.

- guard: `guardPages` weighs its pages so the menu reads accounts, groups, directories, sign-up, anonymous access
  (settings sort heavier first); next.19 read them the other way round.

## 0.2.0-next.19

A prerelease under npm's `next` tag.

- guard: `guardPages(options)`, the five `SettingsPage` entries (accounts, groups, directories, sign-up, anonymous
  access) on a base path, each drawing its list or item from the catch-all's path; `directories: false` for a server
  with Guard's directories off. Sign-up reads its directories from its settings (AbpGuard 0.8.3; `/directories` before
  it), and `directoriesPage` drops the hint about a page the host doesn't have. No Delete on the system groups
  (`isSystemGroup`). A merge's `?into=` is read so the server and the browser render it alike.

## 0.2.0-next.18

A prerelease under npm's `next` tag.

- `AbpProvider`'s `useServerInsertedHTML`: a framework's hook for HTML in the page's head while it streams (Next's).
  With it, Emotion's styles go to the head on the server (`EmotionRegistry`), so the first render hydrates without a
  mismatch where Chakra's global styles met next-themes' script. Without it, nothing changes. `@emotion/cache` is a
  dependency.
- `AbpLabelsInput`, what `AbpProvider`'s `labels` takes: any label, and any of a group's (`queryList`,
  `translations`, `picker`), the rest the defaults, so a group the package adds needs nothing from a host that doesn't
  use it.

## 0.2.0-next.17

A prerelease under npm's `next` tag.

- guard: a second slot in an account's header, `guard.account.actions.end` (`{ account, detail, reload }`), after the
  area's merge and lock, so a host's destructive action (an erasure) stays last.

## 0.2.0-next.16

A prerelease under npm's `next` tag.

- guard: `CreateAccountPanel` and `CreateGroupPanel` exported, for a host that keeps its own accounts or groups list
  (saved views, column choice) and takes the rest of the area.

## 0.2.0-next.15

A prerelease under npm's `next` tag.

- guard: a person's own second factors (`MySecondFactorsPanel`): passkeys added, renamed and removed, the authenticator
  app set up, factors removed, new recovery codes; the step-ups through the foundation's dialog. `StrongFactorBanner`
  for a site admin's strong-factor deadline, from the host's `me`. A host names its own code senders through
  `secondFactor.sender.{method}`. The area uses the foundation's `ListFooter` and `useSettledValue`.

## 0.2.0-next.14

A prerelease under npm's `next` tag: the third area, `guard`.

- **`@abpjs/ui/guard`** on AbpGuard.HttpApi 0.7.1: accounts (searched, filtered and sorted a page at a time; an
  account's name, addresses, second factor, identities, groups and merges; lock, unlock, merge with its preview),
  accounts that share an address, groups (names by language, members, parents, nested groups, second factor,
  organizations), directories (their order, settings, connection and sign-in tests, syncs), sign-up and anonymous
  access. Right `guard.site.admin`; an account's own actions follow its `can` (AbpGuard 0.8.2), the right until then.
  Slots: `guard.account.actions`, `guard.account.notices`, `guard.account.panels`, `guard.directory.panel`,
  `guard.directory.presets`. Types from abp-guard's own document. A person's own second factors and passkeys come later.
- `ListFooter({ list })`: a paged list's pages and its "26–50 of 112", in the `queryList` labels.
- `useSettledValue(value, ms)`: a value once it has stood still (what's typed, before a search).

## 0.2.0-next.13

A prerelease under npm's `next` tag: pickers and names by language, for the `guard` area and the hosts.

- `SearchPicker`: one item picked from a searchable list (an ARIA combobox): a search as the person types, items
  already known, an empty choice, making one from the text typed, every match bold (`Highlight`). `PersonPicker` (name
  and @username, a `badge` for an agent's account) and `GroupPicker` take their `search` from the area or the host.
  Their words are the labels' new `picker` group.
- `TranslatedInput`: a name in every language the host offers (`AbpHost.languages`, which gains `englishName`), the
  reader's inline and the others behind a button counting them, each typed in its direction. Where the host has
  `suggestNames(text, signal)` (`NameSuggestion`), names already translated are offered while typing. Its words are the
  labels' new `translations` group.
- `@abpjs/ui/rules`: `toNamesValue(name, names, written)` and `fromNamesValue(value, written)` between a written name
  with its other languages and the one map `TranslatedInput` edits.

## 0.2.0-next.12

A prerelease under npm's `next` tag: lists served a page at a time.

- `useListState(source)`: a list's page, page size, sort, search (asked once typing settles) and filters, from a
  `ListSource` (`{ key, load(query, signal) }`); a change goes back to the first page, only the latest answer counts,
  and the previous rows stay while the next page comes (`refreshing`). `table` and `pagination` are the props for
  `DataTable` (manual sort) and `Pagination`; `onQueryChange` for a screen that keeps the list's place in its address.
- `abpListSource(request, path, options)` and `useAreaListSource(area, path, options)`: a list in ABP's shape
  (`skipCount`, `maxResultCount`, `sorting`, `filter` in; `{ totalCount, items }` out), with `abpListParams`. A host
  gives an area its own source (a query engine, saved views) in place of the package's.

## 0.2.0-next.11

A prerelease under npm's `next` tag: the first of the `guard` area's building blocks.

- `@abpjs/ui/rules`: names by language (`Names`, `languageChain(locale, default)`, `pickName(chain, names, fallback)`)
  and `splitList` (a comma- or line-separated list, trimmed).

## 0.2.0-next.10

A prerelease under npm's `next` tag.

- ai: a scope's page (`AiScopeScreen`) no longer shows a named account's or group's limit (an agent's own, say) as
  the site's or the scope's: those are counted on one line ("3 accounts and groups have limits of their own."), and a
  person's default reads "Cost per day for each person: 1". `namedLimit` tells them apart.

## 0.2.0-next.9

A prerelease under npm's `next` tag, from moving the first host's agent pages onto `agent` with no visible change.

- agent: a slot `agent.names` (`{ label, value, onChange, placeholder, fallback, kind }`) for a host's own field for
  names by language; `ToolGroupsProvider` (`ToolGroupOf`) for the host's own groups of tools (its skills, an outside
  server's tools), after the host's and plugins' and before the sandbox's; `agent.tools.extra` gets `listed` and
  `loading`.
- agent: a read-only opt-in tool is Off/On; `AgentEditor variant="scope"` (a scope's own agent, its settings alone),
  used by `ScopeAgentsScreen`; a scope's key in the agents list sits at the cell's start in right-to-left pages, and
  `ItemLink` keeps the page's direction when it wraps words (a bare key stays left to right).

## 0.2.0-next.8

A prerelease under npm's `next` tag: the third area, `agent`.

- **`@abpjs/ui/agent`** on AbpAgent.HttpApi 0.6.1: the site's switch and agents (`agentPages`, `AgentsAdmin`), a scope's
  own agents (`ScopeAgentsScreen`), one agent's settings (form, tools, run limits, memories, its graph), standing
  permissions, an item's runs and their questions, the questions waiting for the person, and the chat beside any page
  (`AgentChatProvider`, `AgentChatPanel`, `useAgentChat().open(...)`), live through the host's events or polling every
  2 s. Rights `agent.site.admin`, `agent.scope.admin`. Slots for what stays the host's: `agent.markdown`,
  `agent.run.actions`, `agent.picture`, `agent.connections`, `agent.tools.extra`, `agent.limits.extra`,
  `agent.switch.extra`. Items open where the host says (`itemHref`, `ItemHrefProvider`). The graph uses React Flow
  (`@xyflow/react`, `@dagrejs/dagre`): a host that shows it imports `@xyflow/react/dist/style.css` once.

## 0.2.0-next.7

A prerelease under npm's `next` tag.

- Exports the passkey helpers next.5 described and didn't export: `createPasskey`, `getPasskey`, `passkeysSupported`.

## 0.2.0-next.6

A prerelease under npm's `next` tag.

- `StepUpDialog`: an authenticator code alone where the server lets one pass (`appCodeAlone` in `step_up_required`'s
  data, the operator's setting): the strong level asks for the code alone (a passkey still first when the person has
  one), and the password level offers it instead of the password. Without the field, a code goes with the password, as
  before. `StepUpNeed.appCodeAlone`.

## 0.2.0-next.5

A prerelease under npm's `next` tag: the step-up dialog for AbpGuard 0.7.0's strong step-up and passkeys. Against an
older AbpGuard nothing changes (no level means the password level).

- `StepUpDialog` reads the level the server asks for (`step_up_required` with `level`, `methods`). At `strong`, it
  offers a passkey first when the person has one, or the password with an authenticator code. Asked of someone with no
  strong factor (`strong_factor_required`), it takes the password, then sets up a passkey or the app (QR and key) right
  there, with the recovery codes shown once for a first factor; the call then asks again and they confirm with it.
- Passkeys in the browser's own JSON both ways (`createPasskey`, `getPasskey`, `passkeysSupported`), with a base64url
  fallback for browsers without `PublicKeyCredential.parse*FromJSON`.
- `requestStepUp(need)` and `StepUpHandler` take the server's need (`StepUpNeed`, `stepUpNeedOf`). `createHostRequest`
  and `createHostEvents` pass it on and ask again when the server asks for more (a factor set up, then the strong step-up),
  up to three times. `HostRequestInit.stepUp: false` throws a step-up refusal instead of asking (the dialog's own calls).
  `needsStepUp` and `STRONG_FACTOR_REQUIRED` beside `isStepUp`.
- `createHostEvents` asks the step-up dialog by default, as `createHostRequest` does.

## 0.2.0-next.4

A prerelease under npm's `next` tag, for a host's scope page on the `ai` area.

- ai: `ai.models.can`'s context names the scope too (`scopeId`), so a host that keeps the connections reads that
  scope's own record of what its models can do on a scope's screen.
- ai: `AiScopeScreen` takes the host's page `header`, drawn first in its own column, so a host's page keeps one column.

## 0.2.0-next.3

A prerelease under npm's `next` tag. The `ai` area now needs **AbpAi.HttpApi 0.8.0** on the server: stay on next.2
until the server moves.

- Area requests stay the same across host objects: `useAreaRequest`, `useAreaEvents` and `useNames` read the host
  through a ref, so a host built afresh on each render no longer makes every query ask again (a tab switch included).
- `readAbpError` reads a refusal at the top level (`{ code, message, ... }`, AbpAi's 422s) with the rest as its data,
  instead of showing the status.
- `AppShell` on a phone: the drawer shows the place's card (name, detail, link) and the sidebar's `top` between the
  site's pages and the place's, as the sidebar does, instead of only the place's name as a heading. The drawer is
  named for screen readers (`labels.navigation`).
- `StepUpDialog`: its explanation fits any protected action ("This action is protected…"), not only rights and secrets.
- **ai on AbpAi.HttpApi 0.8.0** (its minimum now): a scope's screen reads the scope's view, so a scope's admin sees
  the models open to it and the aliases and limits from above; the quick call through an alias is the area's own
  (`TryPanel`, `POST try`), so the `ai.try` slot goes; whether the host keeps the connections comes from the server
  (`connectionsKeptByHost`), the host's right only for a server that doesn't say; usage names people as the server
  does, and a call an agent made for someone shows that person first, the agent beside them; the Projects tab asks each
  scope's limits once.

## 0.2.0-next.2

A prerelease under npm's `next` tag.

- `StepUpDialog`: the password again before a sensitive action, plus a code when the person has a second factor (their
  app, a recovery code, or one the site sends), on AbpGuard's `session/step-up` and `me/second-factors`. `AbpProvider`
  draws it when the host gives `paths.guard`. A host with its own dialog sets `stepUpDialog: false`. Its English and
  Arabic texts can be overridden through `AbpHost.texts.stepUp`.
- `createHostRequest` asks that dialog by default (`requestStepUp`, once however many calls wait). With no dialog, the
  call fails as the server answered. `setStepUpHandler` lets a host register its own.
- `ai`: a model priced 0 in and 0 out reads as "No price" (AbpAi's prices aren't nullable, and the calls are free
  either way). A new slot, `ai.models.can` `{ connectionId, modelId }`, lets a host that keeps the connections say
  what each model can do. It is temporary, until AbpAi 0.8.0.

## 0.2.0-next.1

A prerelease under npm's `next` tag: the foundation and the first area, `ai`. More areas (`guard`, `agent`) follow in
later prereleases before 0.2.0.

The foundation for the screens (ADR 0109's amendment in the application it came from): areas under `src/areas`, each
its own entry, moving to its own package later by import path alone.

- The host contract: `AbpProvider`'s `host` (`AbpHost`): the host's `request`, a base path per package, `navigate`,
  `can(right, scopeId?)`, scopes, people's names, languages, text overrides and slots. `createHostRequest` for a host
  without its own (anti-forgery cookie and header, a 401 handed back, one retry after a step-up, files with their names).
- `useApiQuery`, `useApiAction`, `useApiDownload`, `useAreaRequest`, `useCan`, `useNavigate`, `useNames`,
  `useHostLanguages`, `HostSlot`; `AbpApiError` reads ABP's error shape.
- `createHostEvents` and `useAreaEvents`: server-sent events resumed from the last id, a refusal thrown before the
  stream; optional, so a host without it gets screens that ask again. `me` and `useMe` for the person signed in.
- `createAreaTexts` and `formatMessage`: an area's English and Arabic texts with plurals and choices, overridable by
  the host.
- `FormDialog`, with the labels `formRequired` and `formFix`.
- `tests/areas-boundary.test.mjs` keeps each area to its boundary; prereleases publish under npm's `next` tag.
- **`@abpjs/ui/ai`**, AbpAi's screens on AbpAi.HttpApi 0.7.0 (`src/areas/ai`): the site's AI page in tabs (models,
  aliases, each scope's access, limits, usage, exports) as `aiPages` and `AiAdmin`, a scope's AI as `AiScopeScreen`,
  and their panels. Types from AbpAi's OpenAPI document; rights, slots and pages in its README.

## 0.1.0

The design system as a package of its own (ADR 0109 in the application it came from).

- `createAbpSystem({ prefix, brand, config })` and `abpConfig`: the host's CSS variable prefix and colours on the
  design system's tokens and recipes; the package's own neutral colours and the `abp` prefix when none are given.
- `AbpProvider` with the host's system, locale and direction, labels, link component, colour mode, motion setting,
  time zone, confirm dialogs and the toaster.
- Components: the app shell, panels, tables (grouping, two levels, row drag), queryable lists with filters, grouping
  and pagination, boards, timelines and cards, calendars, dashboards, charts, forms, pickers, the command search,
  skeletons and motion.
- Settings areas: `settingsArea`, `findSettingsPage`, `SettingsLayout`, and the `SettingsPage` and `SettingsSection` types.
- `@abpjs/ui/rules`: query conditions, grouping, the breadcrumb fold and the settings order, with no React.
- Peers: React 19, Chakra UI 3.38 or later.
