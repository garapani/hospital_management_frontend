import { Injectable, inject } from '@angular/core';
import { ApiClientService } from '@org/api-client';
import { Observable } from 'rxjs';
import {
  CreateSourceDto,
  PatientReferral,
  RecordReferralDto,
  ReferralListResult,
  ReferralSource,
} from './marketing.model.js';

export interface ListReferralsParams {
  patientId?: string;
  sourceId?: string;
  page?: number;
  limit?: number;
}

@Injectable({ providedIn: 'root' })
export class MarketingApiService {
  private readonly apiClient = inject(ApiClientService);

  // ---------- Referral sources ----------

  listSources(): Observable<ReferralSource[]> {
    return this.apiClient.get<ReferralSource[]>('/marketing/sources');
  }

  createSource(dto: CreateSourceDto): Observable<ReferralSource> {
    return this.apiClient.post<ReferralSource>('/marketing/sources', dto);
  }

  deactivateSource(id: string): Observable<ReferralSource> {
    return this.apiClient.patch<ReferralSource>(`/marketing/sources/${id}/deactivate`, {});
  }

  reactivateSource(id: string): Observable<ReferralSource> {
    return this.apiClient.patch<ReferralSource>(`/marketing/sources/${id}/reactivate`, {});
  }

  // ---------- Patient referrals ----------

  listReferrals(params: ListReferralsParams = {}): Observable<ReferralListResult> {
    const query: Record<string, string | number> = {};
    if (params.patientId) query['patientId'] = params.patientId;
    if (params.sourceId) query['sourceId'] = params.sourceId;
    if (params.page !== undefined) query['page'] = params.page;
    if (params.limit !== undefined) query['limit'] = params.limit;
    return this.apiClient.get<ReferralListResult>('/marketing/referrals', { params: query });
  }

  getReferral(id: string): Observable<PatientReferral> {
    return this.apiClient.get<PatientReferral>(`/marketing/referrals/${id}`);
  }

  recordReferral(dto: RecordReferralDto): Observable<PatientReferral> {
    return this.apiClient.post<PatientReferral>('/marketing/referrals', dto);
  }
}
