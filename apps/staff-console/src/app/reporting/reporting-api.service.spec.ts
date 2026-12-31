import { TestBed } from '@angular/core/testing';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { HttpRequest, provideHttpClient } from '@angular/common/http';
import { API_BASE_URL, TENANT_ID } from '@org/api-client';
import { ReportingApiService } from './reporting-api.service.js';

describe('ReportingApiService', () => {
  let service: ReportingApiService;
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
    service = TestBed.inject(ReportingApiService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('fetches the overview with the selected date range and omits empty filters', () => {
    service.getOverview({ from: '2026-01-01', to: '2026-01-31' }).subscribe();
    const overviewReq = httpMock.expectOne(
      (r: HttpRequest<unknown>) => r.url === 'https://gateway.example/api/reporting/dashboard/overview',
    );
    expect(overviewReq.request.params.get('from')).toBe('2026-01-01');
    expect(overviewReq.request.params.get('to')).toBe('2026-01-31');
    overviewReq.flush({});

    service.getOverview().subscribe();
    const noFilterReq = httpMock.expectOne(
      (r: HttpRequest<unknown>) => r.url === 'https://gateway.example/api/reporting/dashboard/overview',
    );
    expect(noFilterReq.request.params.has('from')).toBe(false);
    expect(noFilterReq.request.params.has('to')).toBe(false);
    noFilterReq.flush({});
  });

  it('fetches event counts and revenue dashboard rows with optional dates', () => {
    service.getEventCounts({ from: '2026-01-01' }).subscribe();
    const countsReq = httpMock.expectOne(
      (r: HttpRequest<unknown>) => r.url === 'https://gateway.example/api/reporting/dashboard/event-counts',
    );
    expect(countsReq.request.params.get('from')).toBe('2026-01-01');
    countsReq.flush([]);

    service.getRevenue({ to: '2026-01-31' }).subscribe();
    const revenueReq = httpMock.expectOne(
      (r: HttpRequest<unknown>) => r.url === 'https://gateway.example/api/reporting/dashboard/revenue',
    );
    expect(revenueReq.request.params.get('to')).toBe('2026-01-31');
    revenueReq.flush([]);
  });

  it('lists events omitting undefined filters', () => {
    service.listEvents({ page: 1, limit: 20 }).subscribe();
    const req = httpMock.expectOne(
      (r: HttpRequest<unknown>) => r.url === 'https://gateway.example/api/reporting/events',
    );
    expect(req.request.params.get('page')).toBe('1');
    expect(req.request.params.has('eventType')).toBe(false);
    expect(req.request.params.has('from')).toBe(false);
    req.flush({ data: [], meta: { total: 0, page: 1, limit: 20, totalPages: 0 } });

    service.listEvents({ eventType: 'PaymentRecorded', from: '2026-01-01', to: '2026-01-31' }).subscribe();
    const filteredReq = httpMock.expectOne(
      (r: HttpRequest<unknown>) => r.url === 'https://gateway.example/api/reporting/events',
    );
    expect(filteredReq.request.params.get('eventType')).toBe('PaymentRecorded');
    expect(filteredReq.request.params.get('from')).toBe('2026-01-01');
    expect(filteredReq.request.params.get('to')).toBe('2026-01-31');
    filteredReq.flush({ data: [], meta: { total: 0, page: 1, limit: 20, totalPages: 0 } });
  });

  it('requests blob exports with optional eventType', () => {
    service.exportEventsCsv({ eventType: 'INVOICE_PAID', from: '2026-01-01', to: '2026-01-31' }).subscribe();
    const csvReq = httpMock.expectOne(
      (r: HttpRequest<unknown>) => r.url === 'https://gateway.example/api/reporting/events/export.csv',
    );
    expect(csvReq.request.responseType).toBe('blob');
    expect(csvReq.request.params.get('eventType')).toBe('INVOICE_PAID');
    expect(csvReq.request.params.get('from')).toBe('2026-01-01');
    expect(csvReq.request.params.get('to')).toBe('2026-01-31');
    csvReq.flush(new Blob(['ok']));

    service.exportRevenueExcel({ from: '2026-01-01' }).subscribe();
    const xlsxReq = httpMock.expectOne(
      (r: HttpRequest<unknown>) =>
        r.url === 'https://gateway.example/api/reporting/dashboard/revenue/export.xlsx',
    );
    expect(xlsxReq.request.responseType).toBe('blob');
    expect(xlsxReq.request.params.get('from')).toBe('2026-01-01');
    xlsxReq.flush(new Blob(['ok']));
  });
});
