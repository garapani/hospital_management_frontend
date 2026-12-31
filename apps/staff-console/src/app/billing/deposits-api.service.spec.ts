import { TestBed } from '@angular/core/testing';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { HttpRequest, provideHttpClient } from '@angular/common/http';
import { API_BASE_URL, TENANT_ID } from '@org/api-client';
import { DepositsApiService } from './deposits-api.service.js';

describe('DepositsApiService', () => {
  let service: DepositsApiService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: 'https://gateway.example/api' },
        { provide: TENANT_ID, useValue: 'demo' },
      ],
    });
    service = TestBed.inject(DepositsApiService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('lists deposits with provided params and omits undefined ones', () => {
    let result: unknown;
    service.list({ page: 2, limit: 10 }).subscribe((res) => (result = res));

    const req = httpMock.expectOne(
      (r: HttpRequest<unknown>) =>
        r.url === 'https://gateway.example/api/billing/deposits',
    );
    expect(req.request.params.get('page')).toBe('2');
    expect(req.request.params.get('limit')).toBe('10');
    expect(req.request.params.has('patientId')).toBe(false);

    const body = { data: [], meta: { total: 0, page: 2, limit: 10, totalPages: 0 } };
    req.flush(body);
    expect(result).toEqual(body);
  });

  it('includes patientId in the query when provided', () => {
    service.list({ patientId: 'patient-1', page: 1, limit: 20 }).subscribe();

    const req = httpMock.expectOne(
      (r: HttpRequest<unknown>) =>
        r.url === 'https://gateway.example/api/billing/deposits',
    );
    expect(req.request.params.get('patientId')).toBe('patient-1');
    req.flush({ data: [], meta: { total: 0, page: 1, limit: 20, totalPages: 0 } });
  });

  it('creates a deposit via POST /billing/deposits', () => {
    const dto = { patientId: 'patient-1', amount: 1500, notes: 'Admission advance' };
    let result: unknown;
    service.create(dto).subscribe((res) => (result = res));

    const req = httpMock.expectOne('https://gateway.example/api/billing/deposits');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(dto);
    const created = { id: 'dep-1', ...dto, balance: 1500, receivedBy: 'u1', receivedAt: '2026-08-09T00:00:00Z', refundedBy: null, refundedAt: null };
    req.flush(created);
    expect(result).toEqual(created);
  });

  it('refunds a deposit via PATCH /billing/deposits/:id/refund', () => {
    const dto = { amount: 500 };
    let result: unknown;
    service.refund('dep-1', dto).subscribe((res) => (result = res));

    const req = httpMock.expectOne('https://gateway.example/api/billing/deposits/dep-1/refund');
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual(dto);
    const refunded = { id: 'dep-1', balance: 1000 };
    req.flush(refunded);
    expect(result).toEqual(refunded);
  });
});
