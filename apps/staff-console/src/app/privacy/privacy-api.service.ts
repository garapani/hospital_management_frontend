import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiClientService } from '@org/api-client';
import {
  BreachContact,
  BreachContactListResponse,
  BreachContactRole,
  CreateDataSubjectRequestDto,
  CreateGrievanceDto,
  DataSubjectRequest,
  Grievance,
  ListDataSubjectRequestsParams,
  ListGrievancesParams,
  PrivacyListResult,
  RetentionCategory,
  RetentionEvaluationResponse,
  RetentionPolicy,
  RetentionPolicyListResponse,
  UpdateDataSubjectRequestDto,
  UpdateGrievanceDto,
  UpsertBreachContactDto,
  UpsertRetentionPolicyDto,
} from './privacy.model.js';

/**
 * DPDP staff-mediated data-subject requests and grievance intake (backend Phase 8.5).
 * Uses `this.apiClient` so the OpenAPI contract check discovers every operation.
 */
@Injectable({ providedIn: 'root' })
export class PrivacyApiService {
  private readonly apiClient = inject(ApiClientService);

  listDataSubjectRequests(
    params: ListDataSubjectRequestsParams = {},
  ): Observable<PrivacyListResult<DataSubjectRequest>> {
    const query: Record<string, string | number> = {};
    if (params.patientId !== undefined) query['patientId'] = params.patientId;
    if (params.requestType !== undefined)
      query['requestType'] = params.requestType;
    if (params.status !== undefined) query['status'] = params.status;
    if (params.page !== undefined) query['page'] = params.page;
    if (params.limit !== undefined) query['limit'] = params.limit;
    return this.apiClient.get<PrivacyListResult<DataSubjectRequest>>(
      '/privacy/data-subject-requests',
      { params: query },
    );
  }

  getDataSubjectRequest(id: string): Observable<DataSubjectRequest> {
    return this.apiClient.get<DataSubjectRequest>(
      `/privacy/data-subject-requests/${id}`,
    );
  }

  createDataSubjectRequest(
    dto: CreateDataSubjectRequestDto,
  ): Observable<DataSubjectRequest> {
    return this.apiClient.post<DataSubjectRequest>(
      '/privacy/data-subject-requests',
      dto,
    );
  }

  updateDataSubjectRequest(
    id: string,
    dto: UpdateDataSubjectRequestDto,
  ): Observable<DataSubjectRequest> {
    return this.apiClient.patch<DataSubjectRequest>(
      `/privacy/data-subject-requests/${id}`,
      dto,
    );
  }

  listGrievances(
    params: ListGrievancesParams = {},
  ): Observable<PrivacyListResult<Grievance>> {
    const query: Record<string, string | number> = {};
    if (params.patientId !== undefined) query['patientId'] = params.patientId;
    if (params.status !== undefined) query['status'] = params.status;
    if (params.page !== undefined) query['page'] = params.page;
    if (params.limit !== undefined) query['limit'] = params.limit;
    return this.apiClient.get<PrivacyListResult<Grievance>>(
      '/privacy/grievances',
      { params: query },
    );
  }

  getGrievance(id: string): Observable<Grievance> {
    return this.apiClient.get<Grievance>(`/privacy/grievances/${id}`);
  }

  createGrievance(dto: CreateGrievanceDto): Observable<Grievance> {
    return this.apiClient.post<Grievance>('/privacy/grievances', dto);
  }

  updateGrievance(id: string, dto: UpdateGrievanceDto): Observable<Grievance> {
    return this.apiClient.patch<Grievance>(`/privacy/grievances/${id}`, dto);
  }

  listRetentionPolicies(): Observable<RetentionPolicyListResponse> {
    return this.apiClient.get<RetentionPolicyListResponse>(
      '/privacy/retention-policies',
    );
  }

  upsertRetentionPolicy(
    category: RetentionCategory,
    dto: UpsertRetentionPolicyDto,
  ): Observable<RetentionPolicy> {
    return this.apiClient.put<RetentionPolicy>(
      `/privacy/retention-policies/${category}`,
      dto,
    );
  }

  evaluateRetentionPolicies(): Observable<RetentionEvaluationResponse> {
    return this.apiClient.post<RetentionEvaluationResponse>(
      '/privacy/retention-policies/evaluate',
      {},
    );
  }

  listBreachContacts(): Observable<BreachContactListResponse> {
    return this.apiClient.get<BreachContactListResponse>(
      '/privacy/breach-contacts',
    );
  }

  upsertBreachContact(
    role: BreachContactRole,
    dto: UpsertBreachContactDto,
  ): Observable<BreachContact> {
    return this.apiClient.put<BreachContact>(
      `/privacy/breach-contacts/${role}`,
      dto,
    );
  }
}
