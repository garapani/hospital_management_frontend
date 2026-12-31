export interface FixedAssetCategory {
  id: string;
  name: string;
  isActive: boolean;
}

export type FixedAssetCondition = 'In Service' | 'Under Repair' | 'Retired';
export const FIXED_ASSET_CONDITIONS: FixedAssetCondition[] = ['In Service', 'Under Repair', 'Retired'];

export type Severity = 'success' | 'warn' | 'danger' | 'info' | 'secondary';

export function fixedAssetStatusSeverity(asset: { condition: string; isActive: boolean }): Severity {
  if (!asset.isActive) {
    return 'secondary';
  }
  switch (asset.condition) {
    case 'In Service':
      return 'success';
    case 'Retired':
      return 'danger';
    case 'Under Repair':
      return 'warn';
    default:
      return 'info';
  }
}

export interface FixedAsset {
  id: string;
  assetCode: string;
  categoryId: string;
  name: string;
  description: string | null;
  purchaseDate: string;
  purchaseCost: number;
  supplierName: string | null;
  departmentId: string | null;
  condition: FixedAssetCondition;
  depreciationMethod: string;
  usefulLifeYears: number | null;
  salvageValue: number;
  isActive: boolean;
}

export interface CreateFixedAssetDto {
  categoryId: string;
  name: string;
  description?: string;
  purchaseDate: string;
  purchaseCost: number;
  supplierName?: string;
  departmentId?: string;
  condition?: FixedAssetCondition;
  usefulLifeYears?: number;
  salvageValue?: number;
}

export interface UpdateFixedAssetDto {
  name?: string;
  description?: string;
  purchaseDate?: string;
  purchaseCost?: number;
  supplierName?: string;
  departmentId?: string;
  condition?: FixedAssetCondition;
  usefulLifeYears?: number;
  salvageValue?: number;
}

export interface RunDepreciationDto {
  /** 1-12. */
  month: number;
  /** Valid 4-digit year. */
  year: number;
}

export interface DisposeFixedAssetDto {
  reason: string;
  disposalDate?: string;
  disposalValue?: number;
}

export interface TransferFixedAssetDto {
  departmentId: string;
  notes?: string;
}

export interface AssetDepreciationEntry {
  id: string;
  assetId: string;
  periodMonth: number;
  periodYear: number;
  depreciationAmount: number;
  accumulatedDepreciation: number;
  bookValue: number;
  accruedBy: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface FixedAssetValuation {
  purchaseCost: number;
  salvageValue: number;
  usefulLifeYears: number | null;
  monthsInService: number;
  annualDepreciation: number | null;
  accumulatedDepreciation: number;
  bookValue: number;
}

export interface PaginatedResult<T> {
  data: T[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}
