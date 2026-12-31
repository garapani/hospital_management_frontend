import { Injectable, inject } from '@angular/core';
import { ApiClientService } from '@org/api-client';
import { Observable } from 'rxjs';
import {
  AssetDepreciationEntry,
  CreateFixedAssetDto,
  DisposeFixedAssetDto,
  FixedAsset,
  FixedAssetCategory,
  FixedAssetCondition,
  FixedAssetValuation,
  PaginatedResult,
  RunDepreciationDto,
  TransferFixedAssetDto,
  UpdateFixedAssetDto,
} from './fixed-assets.model.js';

export interface ListAssetsParams {
  categoryId?: string;
  condition?: FixedAssetCondition;
  page?: number;
  limit?: number;
}

export interface ListDepreciationParams {
  assetId?: string;
  month?: number;
  year?: number;
  page?: number;
  limit?: number;
}

@Injectable({ providedIn: 'root' })
export class FixedAssetsApiService {
  private readonly apiClient = inject(ApiClientService);

  listCategories(): Observable<FixedAssetCategory[]> {
    return this.apiClient.get<FixedAssetCategory[]>('/fixed-assets/categories');
  }

  createCategory(name: string): Observable<FixedAssetCategory> {
    return this.apiClient.post<FixedAssetCategory>('/fixed-assets/categories', { name });
  }

  deactivateCategory(id: string): Observable<FixedAssetCategory> {
    return this.apiClient.patch<FixedAssetCategory>(`/fixed-assets/categories/${id}/deactivate`, {});
  }

  reactivateCategory(id: string): Observable<FixedAssetCategory> {
    return this.apiClient.patch<FixedAssetCategory>(`/fixed-assets/categories/${id}/reactivate`, {});
  }

  listAssets(params: ListAssetsParams = {}): Observable<PaginatedResult<FixedAsset>> {
    const query: Record<string, string | number> = {};
    if (params.categoryId) query['categoryId'] = params.categoryId;
    if (params.condition) query['condition'] = params.condition;
    if (params.page !== undefined) query['page'] = params.page;
    if (params.limit !== undefined) query['limit'] = params.limit;
    return this.apiClient.get<PaginatedResult<FixedAsset>>('/fixed-assets', { params: query });
  }

  createAsset(dto: CreateFixedAssetDto): Observable<FixedAsset> {
    return this.apiClient.post<FixedAsset>('/fixed-assets', dto);
  }

  getValuation(id: string): Observable<FixedAssetValuation> {
    return this.apiClient.get<FixedAssetValuation>(`/fixed-assets/${id}/valuation`);
  }

  updateAsset(id: string, dto: UpdateFixedAssetDto): Observable<FixedAsset> {
    return this.apiClient.patch<FixedAsset>(`/fixed-assets/${id}`, dto);
  }

  runDepreciation(dto: RunDepreciationDto): Observable<AssetDepreciationEntry[]> {
    return this.apiClient.post<AssetDepreciationEntry[]>('/fixed-assets/depreciation/run', dto);
  }

  listDepreciation(params: ListDepreciationParams = {}): Observable<PaginatedResult<AssetDepreciationEntry>> {
    const query: Record<string, string | number> = {};
    if (params.assetId) query['assetId'] = params.assetId;
    if (params.month !== undefined) query['month'] = params.month;
    if (params.year !== undefined) query['year'] = params.year;
    if (params.page !== undefined) query['page'] = params.page;
    if (params.limit !== undefined) query['limit'] = params.limit;
    return this.apiClient.get<PaginatedResult<AssetDepreciationEntry>>('/fixed-assets/depreciation', { params: query });
  }

  deactivateAsset(id: string): Observable<FixedAsset> {
    return this.apiClient.patch<FixedAsset>(`/fixed-assets/${id}/deactivate`, {});
  }

  reactivateAsset(id: string): Observable<FixedAsset> {
    return this.apiClient.patch<FixedAsset>(`/fixed-assets/${id}/reactivate`, {});
  }

  disposeAsset(id: string, dto: DisposeFixedAssetDto): Observable<FixedAsset> {
    return this.apiClient.post<FixedAsset>(`/fixed-assets/${id}/dispose`, dto);
  }

  transferAsset(id: string, dto: TransferFixedAssetDto): Observable<FixedAsset> {
    return this.apiClient.post<FixedAsset>(`/fixed-assets/${id}/transfer`, dto);
  }
}
