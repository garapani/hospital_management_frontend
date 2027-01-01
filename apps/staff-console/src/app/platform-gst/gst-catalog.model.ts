export type HsnSacCategory = 'HSN' | 'SAC';

export interface HsnSacCatalogEntry {
  id: string;
  code: string;
  description: string;
  category: HsnSacCategory;
  isActive: boolean;
  /** Effective rate for the requested effectiveOn date (default today, India date), or null. */
  effectiveRatePercent: number | null;
  effectiveFrom: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface HsnSacCatalogVersion {
  id: string;
  catalogId: string;
  ratePercent: number;
  effectiveFrom: string;
  /** False for past versions (immutable history); true for today/future versions. */
  editable: boolean;
  createdAt: string;
  createdBy: string | null;
  updatedAt: string;
  updatedBy: string | null;
}

export interface HsnSacRateAuditRecord {
  id: string;
  action: string;
  versionId: string | null;
  actorAccountId: string | null;
  correlationId: string | null;
  before: unknown;
  after: unknown;
  occurredAt: string;
}

export interface HsnSacCatalogHistory {
  entry: HsnSacCatalogEntry;
  versions: HsnSacCatalogVersion[];
  auditTrail: HsnSacRateAuditRecord[];
}

export interface CreatePlatformHsnSacCatalogEntryDto {
  code: string;
  description: string;
  category: HsnSacCategory;
  ratePercent: number;
  effectiveFrom: string;
}

export interface UpdatePlatformHsnSacCatalogEntryDto {
  description?: string;
  category?: HsnSacCategory;
  isActive?: boolean;
}

export interface CreatePlatformHsnSacRateVersionDto {
  ratePercent: number;
  effectiveFrom: string;
}

export interface UpdatePlatformHsnSacRateVersionDto {
  ratePercent?: number;
  effectiveFrom?: string;
}
