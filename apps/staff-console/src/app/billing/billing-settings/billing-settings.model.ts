export interface BillingSettings {
  gstin: string;
  stateCode: string;
  hospitalLegalName: string;
}

export type HsnSacCategory = 'HSN' | 'SAC';

export interface HsnSacTaxRate {
  id: string;
  code: string;
  description: string;
  ratePercent: number;
  category: HsnSacCategory;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateHsnSacTaxRateDto {
  code: string;
  description: string;
  ratePercent: number;
  category: HsnSacCategory;
}

export interface UpdateHsnSacTaxRateDto {
  description?: string;
  ratePercent?: number;
  category?: HsnSacCategory;
  isActive?: boolean;
}

export interface GstSummaryRow {
  hsnSacCode: string;
  taxPercent: number;
  taxableAmount: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  totalTaxAmount: number;
}

export interface GstSummaryTotals {
  taxableAmount: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  totalTaxAmount: number;
}

export interface GstSummaryReport {
  from: string | null;
  to: string | null;
  rows: GstSummaryRow[];
  totals: GstSummaryTotals;
}
