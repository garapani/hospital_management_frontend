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
  HsnSacTaxRate,
  UpdateBillingSettingsDto,
  UpdateHsnSacRateOverrideVersionDto,
  UpdateHsnSacTaxRateDto,
} from './billing-settings.model.js';

@Injectable({ providedIn: 'root' })
export class BillingSettingsApiService {
  private readonly api = inject(ApiClientService);

  getSettings(): Observable<BillingSettings | null> {
    return this.api.get<BillingSettings | null>('/billing/settings');
  }

  updateSettings(dto: UpdateBillingSettingsDto): Observable<BillingSettings> {
    return this.api.patch<BillingSettings>('/billing/settings', dto);
  }

  listHsnSacRates(): Observable<HsnSacTaxRate[]> {
    return this.api.get<HsnSacTaxRate[]>('/billing/hsn-sac-rates');
  }

  createHsnSacRate(dto: CreateHsnSacTaxRateDto): Observable<HsnSacTaxRate> {
    return this.api.post<HsnSacTaxRate>('/billing/hsn-sac-rates', dto);
  }

  updateHsnSacRate(
    id: string,
    dto: UpdateHsnSacTaxRateDto,
  ): Observable<HsnSacTaxRate> {
    return this.api.patch<HsnSacTaxRate>(`/billing/hsn-sac-rates/${id}`, dto);
  }

  getHsnSacRateHistory(id: string): Observable<HsnSacOverrideHistory> {
    return this.api.get<HsnSacOverrideHistory>(
      `/billing/hsn-sac-rates/${id}/history`,
    );
  }

  addHsnSacRateVersion(
    id: string,
    dto: CreateHsnSacRateOverrideVersionDto,
  ): Observable<HsnSacOverrideVersion> {
    return this.api.post<HsnSacOverrideVersion>(
      `/billing/hsn-sac-rates/${id}/versions`,
      dto,
    );
  }

  updateHsnSacRateVersion(
    id: string,
    versionId: string,
    dto: UpdateHsnSacRateOverrideVersionDto,
  ): Observable<HsnSacOverrideVersion> {
    return this.api.patch<HsnSacOverrideVersion>(
      `/billing/hsn-sac-rates/${id}/versions/${versionId}`,
      dto,
    );
  }

  getGstSummary(
    params: { from?: string; to?: string } = {},
  ): Observable<GstSummaryReport> {
    return this.api.get<GstSummaryReport>('/billing/reports/gst-summary', {
      params: this.gstSummaryQuery(params),
    });
  }

  exportGstSummaryCsv(
    params: { from?: string; to?: string } = {},
  ): Observable<Blob> {
    return this.api.getBlob('/billing/reports/gst-summary/export.csv', {
      params: this.gstSummaryQuery(params),
    });
  }

  exportGstSummaryExcel(
    params: { from?: string; to?: string } = {},
  ): Observable<Blob> {
    return this.api.getBlob('/billing/reports/gst-summary/export.xlsx', {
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
