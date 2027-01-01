import { Injectable, inject } from '@angular/core';
import { ApiClientService } from '@org/api-client';
import { Observable } from 'rxjs';
import {
  CreatePlatformHsnSacCatalogEntryDto,
  CreatePlatformHsnSacRateVersionDto,
  HsnSacCatalogEntry,
  HsnSacCatalogHistory,
  HsnSacCatalogVersion,
  UpdatePlatformHsnSacCatalogEntryDto,
  UpdatePlatformHsnSacRateVersionDto,
} from './gst-catalog.model.js';

/**
 * Platform-global HSN/SAC catalog (public schema), editable by Super Admin only. Writes and
 * history are gated by `billing.gst-catalog.manage`; the list read uses `billing.read`.
 */
@Injectable({ providedIn: 'root' })
export class PlatformGstCatalogApiService {
  private readonly api = inject(ApiClientService);

  list(effectiveOn?: string): Observable<HsnSacCatalogEntry[]> {
    const query: Record<string, string> = {};
    if (effectiveOn) {
      query['effectiveOn'] = effectiveOn;
    }
    return this.api.get<HsnSacCatalogEntry[]>('/platform/gst/hsn-sac-catalog', {
      params: query,
    });
  }

  create(
    dto: CreatePlatformHsnSacCatalogEntryDto,
  ): Observable<HsnSacCatalogEntry> {
    return this.api.post<HsnSacCatalogEntry>(
      '/platform/gst/hsn-sac-catalog',
      dto,
    );
  }

  update(
    id: string,
    dto: UpdatePlatformHsnSacCatalogEntryDto,
  ): Observable<HsnSacCatalogEntry> {
    return this.api.patch<HsnSacCatalogEntry>(
      `/platform/gst/hsn-sac-catalog/${id}`,
      dto,
    );
  }

  getHistory(id: string): Observable<HsnSacCatalogHistory> {
    return this.api.get<HsnSacCatalogHistory>(
      `/platform/gst/hsn-sac-catalog/${id}/history`,
    );
  }

  addVersion(
    id: string,
    dto: CreatePlatformHsnSacRateVersionDto,
  ): Observable<HsnSacCatalogVersion> {
    return this.api.post<HsnSacCatalogVersion>(
      `/platform/gst/hsn-sac-catalog/${id}/versions`,
      dto,
    );
  }

  updateVersion(
    id: string,
    versionId: string,
    dto: UpdatePlatformHsnSacRateVersionDto,
  ): Observable<HsnSacCatalogVersion> {
    return this.api.patch<HsnSacCatalogVersion>(
      `/platform/gst/hsn-sac-catalog/${id}/versions/${versionId}`,
      dto,
    );
  }
}
