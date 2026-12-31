import { Injectable, inject } from '@angular/core';
import { ApiClientService } from '@org/api-client';
import { Observable } from 'rxjs';
import {
  ChargeCaptureResult,
  CreateInvoiceDto,
  CreateReturnDto,
  Invoice,
  InvoiceListResult,
  InvoiceReturn,
  InvoiceWithReturns,
  Payment,
  RecordPaymentDto,
  ReRunChargeCaptureDto,
} from './invoice.model.js';

export interface ListInvoicesParams {
  patientId?: string;
  page?: number;
  limit?: number;
}

@Injectable({ providedIn: 'root' })
export class InvoicesApiService {
  private readonly apiClient = inject(ApiClientService);

  create(dto: CreateInvoiceDto): Observable<InvoiceWithReturns> {
    return this.apiClient.post<InvoiceWithReturns>('/billing/invoices', dto);
  }

  captureCharge(dto: ReRunChargeCaptureDto): Observable<ChargeCaptureResult> {
    return this.apiClient.post<ChargeCaptureResult>('/billing/invoices/charge-capture', dto);
  }

  list(params: ListInvoicesParams = {}): Observable<InvoiceListResult> {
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
    return this.apiClient.get<InvoiceListResult>('/billing/invoices', { params: query });
  }

  findOne(id: string): Observable<InvoiceWithReturns> {
    return this.apiClient.get<InvoiceWithReturns>(`/billing/invoices/${id}`);
  }

  getInvoicePdf(id: string): Observable<Blob> {
    return this.apiClient.getBlob(`/billing/invoices/${id}/invoice.pdf`);
  }

  recordPayment(id: string, dto: RecordPaymentDto): Observable<Payment> {
    return this.apiClient.post<Payment>(`/billing/invoices/${id}/payments`, dto);
  }

  cancel(id: string): Observable<Invoice> {
    return this.apiClient.patch<Invoice>(`/billing/invoices/${id}/cancel`, {});
  }

  createReturn(id: string, dto: CreateReturnDto): Observable<InvoiceReturn> {
    return this.apiClient.post<InvoiceReturn>(`/billing/invoices/${id}/returns`, dto);
  }
}
