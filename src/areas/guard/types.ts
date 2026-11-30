import type { components } from './api';

type Schemas = components['schemas'];

/** AbpGuard.HttpApi's types, as its OpenAPI document gives them (`api.d.ts`). */
export type GuardTypes = Schemas;
export type AccountDto = Schemas['AccountDto'];
export type AccountCanDto = Schemas['AccountCanDto'];
export type AccountDetailDto = Schemas['AccountDetailDto'];
export type AccountSummaryDto = Schemas['AccountSummaryDto'];
export type AccountEmailsDto = Schemas['AccountEmailsDto'];
export type AccountNameDto = Schemas['AccountNameDto'];
export type AccountMergeDto = Schemas['AccountMergeDto'];
export type MergeCountDto = Schemas['MergeCountDto'];
export type MergePreviewDto = Schemas['MergePreviewDto'];
export type DuplicateDto = Schemas['DuplicateDto'];
export type IdentityDto = Schemas['IdentityDto'];
export type DirectoryDto = Schemas['DirectoryDto'];
export type DirectoryInput = Schemas['DirectoryInput'];
export type DirectoryTypeDto = Schemas['DirectoryTypeDto'];
export type DirectorySettingDefinition = Schemas['DirectorySettingDefinition'];
export type SyncRunDto = Schemas['SyncRunDto'];
export type ConnectionTestResult = Schemas['ConnectionTestResult'];
export type GroupDto = Schemas['GroupDto'];
export type GroupDetailDto = Schemas['GroupDetailDto'];
export type GroupMemberDto = Schemas['GroupMemberDto'];
export type EffectiveGroupDto = Schemas['EffectiveGroupDto'];
export type EffectiveMemberDto = Schemas['EffectiveMemberDto'];
export type SecondFactorDto = Schemas['SecondFactorDto'];
export type MySecondFactorsDto = Schemas['MySecondFactorsDto'];
export type AppEnrolmentDto = Schemas['AppEnrolmentDto'];
export type SecondFactorSenderDto = Schemas['SecondFactorSenderDto'];
export type SignUpSettingsDto = Schemas['SignUpSettingsDto'];
export type SignUpSettingsInput = Schemas['SignUpSettingsInput'];
export type SignUpDirectoryDto = Schemas['SignUpDirectoryDto'];
export type AnonymousGrantDto = Schemas['AnonymousGrantDto'];
export type AccountPage = Schemas['GuardPagedResultDtoOfAccountDto'];
export type GroupPage = Schemas['GuardPagedResultDtoOfGroupDto'];
/** A grouped list's group with its total under the same filters (0.9.0). */
export type ListGroupDto = Schemas['ListGroupDto'];
export type AnonymousPlaceDto = Schemas['AnonymousPlaceDto'];
export type AnonymousRoleDto = Schemas['AnonymousRoleDto'];
export type GiveAnonymousRoleInput = Schemas['GiveAnonymousRoleInput'];
export type ChangeAnonymousRoleInput = Schemas['ChangeAnonymousRoleInput'];
export type InvitationInput = Schemas['InvitationInput'];
export type InvitePersonInput = Schemas['InvitePersonInput'];
export type InvitationResultDto = Schemas['InvitationResultDto'];
export type InvitationRefusedDto = Schemas['InvitationRefusedDto'];
export type PasswordPolicyDto = Schemas['PasswordPolicyDto'];

/** A directory's sign-in test, step by step (POST directories/{id}/test-login: its document names no answer). */
export type TestLoginStepName = 'Connection' | 'FindUser' | 'Authenticate' | 'Precedence';

export interface TestLoginResult {
  steps: { step: TestLoginStepName | string; succeeded: boolean; message: string }[];
}

/** An account's status as the API sends it; a status this version doesn't know is shown as sent. */
export type AccountStatus = 'Active' | 'Inactive' | 'Locked';

/** A connector plugin's state, as the directories' list names it. */
export type PluginState = 'Installed' | 'Enabled' | 'Disabled' | 'Failed';

/** A number the API may give as a string (its 64-bit counts). */
export const num = (value: number | string | null | undefined): number =>
  value == null || value === '' ? 0 : typeof value === 'number' ? value : Number(value);
/** A scope's members (AbpGuard 0.10.0): `GET /scopes/{scopeKey}/members`. */
export type ScopeMembersDto = Schemas['ScopeMembersDto'];
export type ScopeMemberDto = Schemas['ScopeMemberDto'];
export type ScopeRoleDto = Schemas['ScopeRoleDto'];
export type AddScopeMemberInput = Schemas['AddScopeMemberInput'];
export type ChangeScopeMemberInput = Schemas['ChangeScopeMemberInput'];
/** People and groups a scope's editor may add (AbpGuard 0.11.0): `GET /scopes/{scopeKey}/members/candidates`. */
export type ScopeCandidatesDto = Schemas['ScopeCandidatesDto'];
/** Where the person is signed in (`/me/sessions`), and what ending them all but this one ended. */
export type AccountSessionDto = Schemas['AccountSessionDto'];
export type SessionsEndedDto = Schemas['SessionsEndedDto'];
/** Personal access tokens (`/me/tokens`), a new one with its secret shown once, and the site's limits on them. */
export type PersonalTokenDto = Schemas['PersonalTokenDto'];
export type NewPersonalTokenDto = Schemas['NewPersonalTokenDto'];
export type TokenLimitsDto = Schemas['TokenLimitsDto'];
/** Apps allowed to act for the person (`/me/apps`), the site's apps (`/oauth/apps`), and an app asking for consent. */
export type OAuthGrantDto = Schemas['OAuthGrantDto'];
export type OAuthAppDto = Schemas['OAuthAppDto'];
export type NewOAuthAppDto = Schemas['NewOAuthAppDto'];
export type OAuthClientDto = Schemas['OAuthClientDto'];
/** The site's security log (`/security-events`), a page of it, and the security feed with its secret, a test send and an alert. */
export type SecurityEventDto = Schemas['SecurityEventDto'];
export type SecurityEventPageDto = Schemas['SecurityEventPageDto'];
export type SecurityFeedDto = Schemas['SecurityFeedDto'];
export type SecurityFeedSecretDto = Schemas['SecurityFeedSecretDto'];
export type SecurityAlertDto = Schemas['SecurityAlert'];
/** What sending the feed's queued events answered: how many went, and the feed after. */
export interface SecurityFeedSendDto {
  sent: number;
  feed: SecurityFeedDto;
}
/** The second-factor methods the site offers (`/security/second-factor`). */
export type SecondFactorSettingsDto = Schemas['SecondFactorSettingsDto'];
/** A text in English and Arabic, as the privacy screens' stores and rules name themselves. */
export type LocalizedText = Schemas['LocalizedText'];
/** What erasing someone would do (`/accounts/{id}/erasure/preview`), and a legal hold that stops it (`/privacy/holds`). */
export type ErasurePreviewDto = Schemas['ErasurePreviewDto'];
export type LegalHoldDto = Schemas['LegalHoldDto'];
/** An erasure's state as the API sends it (its document says only `string`). */
export type ErasureState = 'requested' | 'withdrawn' | 'declined' | 'running' | 'done';
/** An erasure, or a person's request for one, with its state named. */
export type ErasureDto = Schemas['ErasureDto'] & { state: ErasureState };
/** Retention (`/privacy/retention`): each rule's period, and whether the periods are confirmed. */
export type RetentionDto = Schemas['RetentionDto'];
export type RetentionRuleDto = Schemas['RetentionRuleDto'];
/** The privacy notice as anyone reads it (`/privacy-notice`), its versions for admins, and the person's consent (`/me/privacy`). */
export type PrivacyNoticeDto = Schemas['PrivacyNoticeDto'];
export type PrivacyNoticeVersionDto = Schemas['PrivacyNoticeVersionDto'];
export type MyPrivacyDto = Schemas['MyPrivacyDto'];
export type ConsentStoreDto = Schemas['ConsentStoreDto'];
export type ConsentWithdrawalDto = Schemas['ConsentWithdrawalDto'];
export type SignInLook = Schemas['SignInLookDto'];
export type SignInLookInput = Schemas['SignInLookInput'];
export type SignInPicture = Schemas['SignInPictureDto'];
