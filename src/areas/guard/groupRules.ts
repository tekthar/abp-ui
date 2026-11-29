// The Groups board's rules, apart from the screens so node's tests can reach them (tests/group-rules.test.mjs). The
// name by language is the dialog's (TranslatedInput's value, through @abpjs/ui/rules): these take it written and split.

/**
 * AbpGuard's own groups (its admins, everyone who may sign in), whose delete it refuses. Their ids are fixed in
 * AbpGuard.Contracts (GuardConstants.AdminsGroupId, UsersGroupId), so a host's own list, which doesn't carry
 * `system`, can tell them too.
 */
export const SYSTEM_GROUP_IDS: readonly string[] = ['00000000-0000-0000-0000-00000000a001', '00000000-0000-0000-0000-00000000a002'];

export function isSystemGroupId(id: string): boolean {
  return SYSTEM_GROUP_IDS.includes(id.toLowerCase());
}

/** The kinds a group made here can be: a group, or an organization customers join by their address's domain. */
export type MadeKind = 'standard' | 'organization';

/** As much of a group as the rules need: AbpGuard's GroupDto, or a host's row (its id, whether it's local, its kind). */
export interface GroupShape {
  id: string;
  isLocal: boolean;
  kind: string;
  /** AbpGuard keeps its members itself (everyone in a directory, an OU). */
  computed?: boolean;
  system?: boolean | null;
}

/** A group made here, whose name, description and domains change in the dialog; any other opens its page. */
export function canEdit(g: GroupShape): boolean {
  return g.isLocal && !g.computed && (g.kind === 'standard' || g.kind === 'organization');
}

/** A group that can be deleted: one made here that isn't AbpGuard's own. */
export function canDelete(g: GroupShape): boolean {
  return canEdit(g) && !(g.system ?? isSystemGroupId(g.id));
}

/** A kind's pill tone (the canvas's board): a group in the info tint, everyone in a directory in success, the rest plain. */
export function kindTone(kind: string): 'info' | 'success' | 'neutral' {
  return kind === 'standard' ? 'info' : kind === 'directory' ? 'success' : 'neutral';
}

/** The dialog's fields besides the name: a description, the kind, an organization's domains (comma-separated). */
export interface GroupForm {
  description: string;
  kind: MadeKind;
  domains: string;
}

/** A group's name as written and in its other languages, as AbpGuard keeps it. */
export interface WrittenName {
  name: string;
  names: Record<string, string>;
}

/** An organization's domains as typed: by commas or lines, trimmed, blanks left out. */
export function domainList(text: string): string[] {
  return text.split(/[,\n]/).map((x) => x.trim()).filter(Boolean);
}

/** What a group's fields hold: empty for a new one, its own for one being changed. */
export function formOf(group?: { description?: string | null; kind: string; emailDomains?: string[] | null }): GroupForm {
  if (!group) return { description: '', kind: 'standard', domains: '' };
  return {
    description: group.description ?? '',
    kind: group.kind === 'organization' ? 'organization' : 'standard',
    domains: (group.emailDomains ?? []).join(', '),
  };
}

/** POST /groups's body (CreateGroupInput): domains only for an organization; an empty description is none. */
export function createBody(form: GroupForm, written: WrittenName) {
  return {
    ...written,
    description: form.description.trim() || null,
    kind: form.kind,
    ...(form.kind === 'organization' ? { emailDomains: domainList(form.domains) } : {}),
  };
}

/**
 * PUT /groups/{id}'s body (UpdateGroupInput). It replaces an organization's attributes and domains, so the attributes
 * (changed on the group's page) go back as they are, and a group that isn't an organization keeps what it has.
 */
export function updateBody(
  form: GroupForm,
  written: WrittenName,
  group: { kind: string; attributes?: Record<string, string> | null; emailDomains?: string[] | null },
) {
  return {
    ...written,
    description: form.description.trim() || null,
    attributes: group.attributes ?? {},
    emailDomains: group.kind === 'organization' ? domainList(form.domains) : (group.emailDomains ?? []),
  };
}
