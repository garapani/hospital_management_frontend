import { TestBed } from '@angular/core/testing';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { HttpRequest, provideHttpClient } from '@angular/common/http';
import { API_BASE_URL, TENANT_ID } from '@org/api-client';
import { SubscriptionsApiService } from './subscriptions-api.service.js';

describe('SubscriptionsApiService', () => {
  let service: SubscriptionsApiService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: 'https://gateway.example/api' },
        { provide: TENANT_ID, useValue: 'platform' },
      ],
    });
    service = TestBed.inject(SubscriptionsApiService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('lists all subscriptions without query params when omitted', () => {
    let result: unknown;
    service.listAllSubscriptions().subscribe((res) => (result = res));

    const req = httpMock.expectOne(
      (r: HttpRequest<unknown>) =>
        r.url === 'https://gateway.example/api/platform/billing/subscriptions',
    );
    expect(req.request.method).toBe('GET');
    expect(req.request.params.has('page')).toBe(false);
    expect(req.request.params.has('limit')).toBe(false);
    const body = { data: [], meta: { total: 0, page: 1, limit: 20, totalPages: 0 } };
    req.flush(body);
    expect(result).toEqual(body);
  });

  it('passes page and limit query params when provided', () => {
    let result: unknown;
    service.listAllSubscriptions({ page: 2, limit: 10 }).subscribe((res) => (result = res));

    const req = httpMock.expectOne(
      (r: HttpRequest<unknown>) =>
        r.url === 'https://gateway.example/api/platform/billing/subscriptions',
    );
    expect(req.request.method).toBe('GET');
    expect(req.request.params.get('page')).toBe('2');
    expect(req.request.params.get('limit')).toBe('10');
    const body = {
      data: [{ id: 'sub-1', tenantId: 'h1', packageCode: 'core', billingCycle: 'monthly', pricePerCycle: 5000, status: 'active', currentPeriodStart: '2026-08-01', currentPeriodEnd: '2026-09-01', createdAt: '2026-08-01' }],
      meta: { total: 1, page: 2, limit: 10, totalPages: 1 },
    };
    req.flush(body);
    expect(result).toEqual(body);
  });
});
