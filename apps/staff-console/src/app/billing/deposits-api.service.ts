import { Injectable, inject } from '@angular/core';
import { ApiClientService } from '@org/api-client';
import { Observable } from 'rxjs';

export interface Deposit {
  id: string;
  patientId: string;
  amount: number;
  balance: number;
  receivedBy: string;
  receivedAt: string;
  notes: string | null;
  refundedBy: string | null;
  refundedAt: string | null;
}

export interface DepositListResult {
  data: Deposit[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface CreateDepositDto {
  patientId: string;
  amount: number;
  notes?: string;
}

export interface RefundDepositDto {
  amount: number;
}

export interface ListDepositsParams {
  patientId?: string;
  page?: number;
  limit?: number;
}

@Injectable({ providedIn: 'root' })
export class DepositsApiService {
  private readonly apiClient = inject(ApiClientService);

  create(dto: CreateDepositDto): Observable<Deposit> {
    return this.apiClient.post<Deposit>('/billing/deposits', dto);
  }

  list(params: ListDepositsParams = {}): Observable<DepositListResult> {
    const query: Record<string, string | number> = {};
    if (params.patientId) {
      query['patientId'] = params.patientId;
    }
    if (params.page !== undefined) {
      query['page'] = params.page;
    }
    if (params.limit !== undefined) {
      query['limit'] = params.limit;
    }
    return this.apiClient.get<DepositListResult>('/billing/deposits', { params: query });
  }

  refund(id: string, dto: RefundDepositDto): Observable<Deposit> {
    return this.apiClient.patch<Deposit>(`/billing/deposits/${id}/refund`, dto);
  }
}
