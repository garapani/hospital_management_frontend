import { Injectable, inject } from '@angular/core';
import { ApiClientService } from '@org/api-client';
import { Observable } from 'rxjs';
import {
  BillingSettings,
  CreateHsnSacRateOverrideVersionDto,
  CreateHsnSacTaxRateDto,
  GstSummaryReport,
  HsnSacOverrideHistory,
  HsnSacOverrideVersion,
  HsnSacTemplateEntry,
  HsnSacTemplateImportResult,
  HsnSacTaxRate,
  UpdateBillingSettingsDto,
  UpdateHsnSacRateOverrideVersionDto,
  UpdateHsnSacTaxRateDto,
} from './billing-settings.model.js';

@Injectable({ providedIn: 'root' })
export class BillingSettingsApiService {
  private readonly apiClient = inject(ApiClientService);

  getSettings(): Observable<BillingSettings | null> {
    return this.apiClient.get<BillingSettings | null>('/billing/settings');
  }

  updateSettings(dto: UpdateBillingSettingsDto): Observable<BillingSettings> {
    return this.apiClient.patch<BillingSettings>('/billing/settings', dto);
  }

  listHsnSacRates(): Observable<HsnSacTaxRate[]> {
    return this.apiClient.get<HsnSacTaxRate[]>('/billing/hsn-sac-rates');
  }

  createHsnSacRate(dto: CreateHsnSacTaxRateDto): Observable<HsnSacTaxRate> {
    return this.apiClient.post<HsnSacTaxRate>('/billing/hsn-sac-rates', dto);
  }

  updateHsnSacRate(
    id: string,
    dto: UpdateHsnSacTaxRateDto,
  ): Observable<HsnSacTaxRate> {
    return this.apiClient.patch<HsnSacTaxRate>(
      `/billing/hsn-sac-rates/${id}`,
      dto,
    );
  }

  getHsnSacRateHistory(id: string): Observable<HsnSacOverrideHistory> {
    return this.apiClient.get<HsnSacOverrideHistory>(
      `/billing/hsn-sac-rates/${id}/history`,
    );
  }

  addHsnSacRateVersion(
    id: string,
    dto: CreateHsnSacRateOverrideVersionDto,
  ): Observable<HsnSacOverrideVersion> {
    return this.apiClient.post<HsnSacOverrideVersion>(
      `/billing/hsn-sac-rates/${id}/versions`,
      dto,
    );
  }

  updateHsnSacRateVersion(
    id: string,
    versionId: string,
    dto: UpdateHsnSacRateOverrideVersionDto,
  ): Observable<HsnSacOverrideVersion> {
    return this.apiClient.patch<HsnSacOverrideVersion>(
      `/billing/hsn-sac-rates/${id}/versions/${versionId}`,
      dto,
    );
  }

  /**
   * Browse the platform-global HSN/SAC template library (reference data only — nothing applies
   * to this tenant's invoices until imported).
   */
  listHsnSacTemplates(effectiveOn?: string): Observable<HsnSacTemplateEntry[]> {
    const query: Record<string, string> = {};
    if (effectiveOn) {
      query['effectiveOn'] = effectiveOn;
    }
    return this.apiClient.get<HsnSacTemplateEntry[]>(
      '/billing/hsn-sac-rates/templates',
      Object.keys(query).length > 0 ? { params: query } : undefined,
    );
  }

  /** Copy the selected template codes (with every rate version) into this tenant's catalog. */
  importHsnSacTemplates(
    codes: string[],
  ): Observable<HsnSacTemplateImportResult> {
    return this.apiClient.post<HsnSacTemplateImportResult>(
      '/billing/hsn-sac-rates/templates/import',
      { codes },
    );
  }

  getGstSummary(
    params: { from?: string; to?: string } = {},
  ): Observable<GstSummaryReport> {
    return this.apiClient.get<GstSummaryReport>(
      '/billing/reports/gst-summary',
      {
        params: this.gstSummaryQuery(params),
      },
    );
  }

  exportGstSummaryCsv(
    params: { from?: string; to?: string } = {},
  ): Observable<Blob> {
    return this.apiClient.getBlob('/billing/reports/gst-summary/export.csv', {
      params: this.gstSummaryQuery(params),
    });
  }

  exportGstSummaryExcel(
    params: { from?: string; to?: string } = {},
  ): Observable<Blob> {
    return this.apiClient.getBlob('/billing/reports/gst-summary/export.xlsx', {
      params: this.gstSummaryQuery(params),
    });
  }

  private gstSummaryQuery(params: {
    from?: string;
    to?: string;
  }): Record<string, string> {
    const query: Record<string, string> = {};
    if (params.from) {
      query['from'] = params.from;
    }
    if (params.to) {
      query['to'] = params.to;
    }
    return query;
  }
}
