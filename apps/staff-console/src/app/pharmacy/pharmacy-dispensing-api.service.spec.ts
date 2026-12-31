import { TestBed } from '@angular/core/testing';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { HttpRequest, provideHttpClient } from '@angular/common/http';
import { API_BASE_URL, TENANT_ID } from '@org/api-client';
import { PharmacyDispensingApiService } from './pharmacy-dispensing-api.service.js';

describe('PharmacyDispensingApiService', () => {
  let service: PharmacyDispensingApiService;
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
    service = TestBed.inject(PharmacyDispensingApiService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('lists dispensings and pending items with conditional query params', () => {
    service.list({ orderItemId: 'oi-1', status: 'Pending', page: 1, limit: 20 }).subscribe();
    const req = httpMock.expectOne(
      (r: HttpRequest<unknown>) => r.url === 'https://gateway.example/api/pharmacy/dispensings',
    );
    expect(req.request.params.get('orderItemId')).toBe('oi-1');
    expect(req.request.params.get('status')).toBe('Pending');
    expect(req.request.params.get('page')).toBe('1');
    expect(req.request.params.get('limit')).toBe('20');
    req.flush({ data: [], meta: { total: 0, page: 1, limit: 20, totalPages: 0 } });

    service.listPendingItems().subscribe();
    const pendingReq = httpMock.expectOne(
      (r: HttpRequest<unknown>) => r.url === 'https://gateway.example/api/pharmacy/dispensings/pending-items',
    );
    expect(pendingReq.request.params.keys()).toEqual([]);
    pendingReq.flush({ data: [], meta: { total: 0, page: 1, limit: 20, totalPages: 0 } });
  });

  it('fetches dispensing by id and label PDF blob', () => {
    service.getById('d-1').subscribe();
    httpMock.expectOne('https://gateway.example/api/pharmacy/dispensings/d-1').flush({ id: 'd-1' });

    service.getDispensingLabelPdf('d-1').subscribe();
    const pdfReq = httpMock.expectOne('https://gateway.example/api/pharmacy/dispensings/d-1/dispensing-label.pdf');
    expect(pdfReq.request.responseType).toBe('blob');
    pdfReq.flush(new Blob(['pdf'], { type: 'application/pdf' }));
  });

  it('creates order-linked and walk-in sale dispensings', () => {
    const createDto = { orderItemId: 'oi-1', inventoryItemId: 'inv-1', quantity: 2 };
    service.create(createDto).subscribe();
    const createReq = httpMock.expectOne('https://gateway.example/api/pharmacy/dispensings');
    expect(createReq.request.method).toBe('POST');
    expect(createReq.request.body).toEqual(createDto);
    createReq.flush({ id: 'd-1' });

    const walkInDto = { patientId: 'p-1', inventoryItemId: 'inv-1', quantity: 1 };
    service.createWalkInSale(walkInDto).subscribe();
    const walkInReq = httpMock.expectOne('https://gateway.example/api/pharmacy/dispensings/walk-in-sale');
    expect(walkInReq.request.method).toBe('POST');
    expect(walkInReq.request.body).toEqual(walkInDto);
    walkInReq.flush({ id: 'd-2' });
  });

  it('dispenses, cancels, and reverses a dispensing', () => {
    service.dispense('d-1').subscribe();
    const dispenseReq = httpMock.expectOne('https://gateway.example/api/pharmacy/dispensings/d-1/dispense');
    expect(dispenseReq.request.method).toBe('PATCH');
    expect(dispenseReq.request.body).toEqual({});
    dispenseReq.flush({ id: 'd-1', status: 'Dispensed' });

    service.cancel('d-1', 'Out of stock').subscribe();
    const cancelReq = httpMock.expectOne('https://gateway.example/api/pharmacy/dispensings/d-1/cancel');
    expect(cancelReq.request.method).toBe('PATCH');
    expect(cancelReq.request.body).toEqual({ cancelReason: 'Out of stock' });
    cancelReq.flush({ id: 'd-1', status: 'Cancelled' });

    service.reverse('d-1', 'Wrong dose').subscribe();
    const reverseReq = httpMock.expectOne('https://gateway.example/api/pharmacy/dispensings/d-1/reverse');
    expect(reverseReq.request.method).toBe('PATCH');
    expect(reverseReq.request.body).toEqual({ reversalReason: 'Wrong dose' });
    reverseReq.flush({ id: 'd-1', status: 'Reversed' });
  });
});
