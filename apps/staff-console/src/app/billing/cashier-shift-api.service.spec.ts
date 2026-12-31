import { TestBed } from '@angular/core/testing';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { HttpRequest, provideHttpClient } from '@angular/common/http';
import { API_BASE_URL, TENANT_ID } from '@org/api-client';
import { CashierShiftApiService } from './cashier-shift-api.service.js';

describe('CashierShiftApiService', () => {
  let service: CashierShiftApiService;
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
    service = TestBed.inject(CashierShiftApiService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('opens a shift via POST /billing/cashier-shifts', () => {
    const dto = { floatAmount: 2000, notes: 'Morning' };
    service.open(dto).subscribe();

    const req = httpMock.expectOne('https://gateway.example/api/billing/cashier-shifts');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(dto);
    req.flush({ id: 'sh-1', status: 'Open' });
  });

  it('fetches the current open shift', () => {
    service.current().subscribe();
    const req = httpMock.expectOne('https://gateway.example/api/billing/cashier-shifts/current');
    expect(req.request.method).toBe('GET');
    req.flush(null);
  });

  it('lists shifts with optional page/limit params', () => {
    service.list({ page: 2, limit: 15 }).subscribe();
    const req = httpMock.expectOne(
      (r: HttpRequest<unknown>) => r.url === 'https://gateway.example/api/billing/cashier-shifts',
    );
    expect(req.request.params.get('page')).toBe('2');
    expect(req.request.params.get('limit')).toBe('15');
    req.flush({ data: [], meta: { total: 0, page: 2, limit: 15, totalPages: 0 } });

    service.list().subscribe();
    const emptyReq = httpMock.expectOne(
      (r: HttpRequest<unknown>) => r.url === 'https://gateway.example/api/billing/cashier-shifts',
    );
    expect(emptyReq.request.params.has('page')).toBe(false);
    expect(emptyReq.request.params.has('limit')).toBe(false);
    emptyReq.flush({ data: [], meta: { total: 0, page: 1, limit: 20, totalPages: 0 } });
  });

  it('fetches a shift by id and its reconciliation', () => {
    service.findOne('sh-1').subscribe();
    httpMock.expectOne('https://gateway.example/api/billing/cashier-shifts/sh-1').flush({ id: 'sh-1' });

    service.reconciliation('sh-1').subscribe();
    httpMock.expectOne('https://gateway.example/api/billing/cashier-shifts/sh-1/reconciliation').flush({ shift: { id: 'sh-1' }, modes: [] });
  });

  it('closes a shift via POST /billing/cashier-shifts/:id/close', () => {
    const dto = { cashDenominationCounts: { '500': 4 }, modeDeclaredTotals: { Card: 1000 } };
    service.close('sh-1', dto).subscribe();

    const req = httpMock.expectOne('https://gateway.example/api/billing/cashier-shifts/sh-1/close');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(dto);
    req.flush({ shift: { id: 'sh-1', status: 'Closed' }, modes: [] });
  });
});
