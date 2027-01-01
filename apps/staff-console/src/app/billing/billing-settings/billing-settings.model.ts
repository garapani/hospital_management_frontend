export interface BillingSettings {
  id: string;
  gstin: string;
  stateCode: string;
  hospitalLegalName: string;
  defaultTaxPercent: number;
  createdAt: string;
  createdBy: string | null;
  updatedAt: string;
  updatedBy: string | null;
  deletedAt: string | null;
}

/** Write payload for `PATCH /billing/settings` — mirrors backend UpdateBillingSettingsDto. */
export interface UpdateBillingSettingsDto {
  gstin: string;
  stateCode: string;
  hospitalLegalName: string;
  defaultTaxPercent?: number;
}

export type HsnSacCategory = 'HSN' | 'SAC';

/**
 * Tenant-scoped HSN/SAC rate override (flat view). `ratePercent`/`effectiveFrom` represent the
 * version currently effective today, or the latest scheduled version when none is effective yet.
 */
export interface HsnSacTaxRate {
  id: string;
  code: string;
  description: string;
  ratePercent: number;
  category: HsnSacCategory;
  isActive: boolean;
  effectiveFrom: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateHsnSacTaxRateDto {
  code: string;
  description: string;
  ratePercent: number;
  category: HsnSacCategory;
  /** Defaults to today (India business date) on the backend when omitted. */
  effectiveFrom?: string;
}

export interface UpdateHsnSacTaxRateDto {
  description?: string;
  ratePercent?: number;
  category?: HsnSacCategory;
  isActive?: boolean;
  /** Only valid together with `ratePercent`; defaults to today on the backend. */
  effectiveFrom?: string;
}

export interface HsnSacOverrideVersion {
  id: string;
  overrideId: string;
  ratePercent: number;
  effectiveFrom: string;
  /** False for past versions, which are immutable history; true for today/future versions. */
  editable: boolean;
  createdAt: string;
  createdBy: string | null;
  updatedAt: string;
  updatedBy: string | null;
}

export interface HsnSacOverrideAuditRecord {
  id: string;
  tableName: string;
  recordId: string;
  action: string;
  changedByAccountId: string | null;
  correlationId: string | null;
  diff: unknown;
  occurredAt: string;
}

export interface HsnSacOverrideHistory {
  entry: HsnSacTaxRate;
  versions: HsnSacOverrideVersion[];
  auditTrail: HsnSacOverrideAuditRecord[];
}

export interface CreateHsnSacRateOverrideVersionDto {
  ratePercent: number;
  effectiveFrom: string;
}

export interface UpdateHsnSacRateOverrideVersionDto {
  ratePercent?: number;
  effectiveFrom?: string;
}

export interface GstSummaryRow {
  hsnSacCode: string;
  taxPercent: number;
  taxableAmount: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  totalTaxAmount: number;
  /** Distinct non-cancelled invoices contributing to this HSN/SAC + rate bucket. */
  invoiceCount: number;
}

export interface GstSummaryTotals {
  taxableAmount: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  totalTaxAmount: number;
}

export interface GstInvoiceTotals {
  invoiceCount: number;
  taxableAmount: number;
  taxAmount: number;
  totalAmount: number;
}

export interface GstSummaryReport {
  from: string | null;
  to: string | null;
  rows: GstSummaryRow[];
  totals: GstSummaryTotals;
  /** Invoice-header totals for the same range, for reconciliation against the line summary. */
  invoiceTotals: GstInvoiceTotals;
}
