import { Injectable, inject } from '@angular/core';
import { ApiClientService } from '@org/api-client';
import { Observable } from 'rxjs';
import {
  BillingSettings,
  CreateHsnSacTaxRateDto,
  GstSummaryReport,
  HsnSacTaxRate,
  UpdateHsnSacTaxRateDto,
} from './billing-settings.model.js';

@Injectable({ providedIn: 'root' })
export class BillingSettingsApiService {
  private readonly api = inject(ApiClientService);

  getSettings(): Observable<BillingSettings | null> {
    return this.api.get<BillingSettings | null>('/billing/settings');
  }

  updateSettings(dto: Partial<BillingSettings>): Observable<BillingSettings> {
    return this.api.patch<BillingSettings>('/billing/settings', dto);
  }

  listHsnSacRates(): Observable<HsnSacTaxRate[]> {
    return this.api.get<HsnSacTaxRate[]>('/billing/hsn-sac-rates');
  }

  createHsnSacRate(dto: CreateHsnSacTaxRateDto): Observable<HsnSacTaxRate> {
    return this.api.post<HsnSacTaxRate>('/billing/hsn-sac-rates', dto);
  }

  updateHsnSacRate(id: string, dto: UpdateHsnSacTaxRateDto): Observable<HsnSacTaxRate> {
    return this.api.patch<HsnSacTaxRate>(`/billing/hsn-sac-rates/${id}`, dto);
  }

  getGstSummary(params: { from?: string; to?: string } = {}): Observable<GstSummaryReport> {
    const query: Record<string, string> = {};
    if (params.from) {
      query['from'] = params.from;
    }
    if (params.to) {
      query['to'] = params.to;
    }
    return this.api.get<GstSummaryReport>('/billing/reports/gst-summary', { params: query });
  }
}
