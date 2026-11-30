import type { components } from './api';

type Schemas = components['schemas'];

/** AbpCluster.Backups.HttpApi's types, as its OpenAPI document gives them (`api.d.ts`). */
export type BackupOverview = Schemas['BackupOverviewDto'];
export type BackupRun = Schemas['BackupRunDto'];
export type BackupDestination = Schemas['BackupDestinationDto'];
export type BackupDownloadLink = Schemas['BackupDownloadDto'];
export type BackupSettingsInput = Schemas['BackupSettingsInput'];
