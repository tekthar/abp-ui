// The guard lists' exports as AbpGuard writes them (no imports: the node tests read this file as it is).

/** A time as AbpGuard's exports write it: UTC, to the second ("2026-11-29 08:05:00Z"); empty when there's none. */
export function utcCell(at: string | null | undefined): string {
  if (!at) return '';
  const d = new Date(at);
  return Number.isNaN(d.getTime()) ? '' : `${d.toISOString().slice(0, 19).replace('T', ' ')}Z`;
}

/** The columns an accounts export can hold, in the list's order (AbpGuard 0.10.0). */
export const ACCOUNT_EXPORT_COLUMNS = ['username', 'displayName', 'email', 'directory', 'status', 'lastSignIn', 'createdAt'] as const;

/** The columns a groups export can hold, in the list's order (AbpGuard 0.10.0). */
export const GROUP_EXPORT_COLUMNS = ['name', 'kind', 'description', 'directory', 'source', 'members', 'memberGroups'] as const;

export interface AccountExportShape {
  username: string;
  displayName: string;
  email: string | null;
  mailTo?: string | null;
  directoryName: string;
  status: string;
  lastLoginAt: string | null;
  createdAt?: string;
}

/** An account's cells as the file holds them, for the export's preview. */
export function accountCells(a: AccountExportShape): Record<string, string> {
  return {
    username: a.username,
    displayName: a.displayName,
    email: a.mailTo ?? a.email ?? '',
    directory: a.directoryName,
    status: a.status,
    lastSignIn: utcCell(a.lastLoginAt),
    createdAt: utcCell(a.createdAt),
  };
}

export interface GroupExportShape {
  name: string;
  kind: string;
  description: string | null;
  directoryName: string;
  isLocal: boolean;
  directMemberCount: number | string;
  memberGroupCount: number | string;
}

/** A group's cells as the file holds them, for the export's preview. */
export function groupCells(g: GroupExportShape): Record<string, string> {
  return {
    name: g.name,
    kind: g.kind,
    description: g.description ?? '',
    directory: g.directoryName,
    source: g.isLocal ? 'Local' : 'Synced',
    members: String(g.directMemberCount),
    memberGroups: String(g.memberGroupCount),
  };
}
