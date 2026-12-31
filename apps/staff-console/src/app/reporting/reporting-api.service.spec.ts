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

  it('fetches event counts and revenue dashboard rows', () => {
    service.getEventCounts().subscribe();
    httpMock.expectOne('https://gateway.example/api/reporting/dashboard/event-counts').flush([]);

    service.getRevenue().subscribe();
    httpMock.expectOne('https://gateway.example/api/reporting/dashboard/revenue').flush([]);
  });

  it('lists events omitting undefined filters', () => {
    service.listEvents({ page: 1, limit: 20 }).subscribe();
    const req = httpMock.expectOne(
      (r: HttpRequest<unknown>) => r.url === 'https://gateway.example/api/reporting/events',
    );
    expect(req.request.params.get('page')).toBe('1');
    expect(req.request.params.has('eventType')).toBe(false);
    req.flush({ data: [], meta: { total: 0, page: 1, limit: 20, totalPages: 0 } });
  });

  it('requests blob exports with optional eventType', () => {
    service.exportEventsCsv('INVOICE_PAID').subscribe();
    const csvReq = httpMock.expectOne(
      (r: HttpRequest<unknown>) => r.url === 'https://gateway.example/api/reporting/events/export.csv',
    );
    expect(csvReq.request.responseType).toBe('blob');
    expect(csvReq.request.params.get('eventType')).toBe('INVOICE_PAID');
    csvReq.flush(new Blob(['ok']));

    service.exportRevenueExcel().subscribe();
    const xlsxReq = httpMock.expectOne('https://gateway.example/api/reporting/dashboard/revenue/export.xlsx');
    expect(xlsxReq.request.responseType).toBe('blob');
    xlsxReq.flush(new Blob(['ok']));
  });
});
