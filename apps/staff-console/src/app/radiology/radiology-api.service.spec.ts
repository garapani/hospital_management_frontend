import { TestBed } from '@angular/core/testing';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { HttpRequest, provideHttpClient } from '@angular/common/http';
import { API_BASE_URL, TENANT_ID } from '@org/api-client';
import { RadiologyApiService } from './radiology-api.service.js';

describe('RadiologyApiService', () => {
  let service: RadiologyApiService;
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
    service = TestBed.inject(RadiologyApiService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('lists requisitions omitting undefined filters', () => {
    service.list({ page: 1, limit: 10 }).subscribe();
    const req = httpMock.expectOne(
      (r: HttpRequest<unknown>) =>
        r.url === 'https://gateway.example/api/radiology/requisitions',
    );
    expect(req.request.params.get('page')).toBe('1');
    expect(req.request.params.has('status')).toBe(false);
    expect(req.request.params.has('orderItemId')).toBe(false);
    req.flush({
      data: [],
      meta: { total: 0, page: 1, limit: 10, totalPages: 0 },
    });
  });

  it('handles scan, report, verify, and cancel endpoints', () => {
    service.markScanned('r1').subscribe();
    const scanReq = httpMock.expectOne(
      'https://gateway.example/api/radiology/requisitions/r1/mark-scanned',
    );
    expect(scanReq.request.method).toBe('PATCH');
    scanReq.flush({});

    service.enterReport('r1', { reportText: 'Normal' }).subscribe();
    const reportReq = httpMock.expectOne(
      'https://gateway.example/api/radiology/requisitions/r1/report',
    );
    expect(reportReq.request.method).toBe('POST');
    expect(reportReq.request.body).toEqual({ reportText: 'Normal' });
    reportReq.flush({});

    service.verify('r1').subscribe();
    const verifyReq = httpMock.expectOne(
      'https://gateway.example/api/radiology/requisitions/r1/verify',
    );
    expect(verifyReq.request.method).toBe('PATCH');
    verifyReq.flush({});

    service.cancel('r1', 'Duplicate').subscribe();
    const cancelReq = httpMock.expectOne(
      'https://gateway.example/api/radiology/requisitions/r1/cancel',
    );
    expect(cancelReq.request.method).toBe('PATCH');
    expect(cancelReq.request.body).toEqual({ cancelReason: 'Duplicate' });
    cancelReq.flush({});
  });

  it('lists imaging types and items by type', () => {
    service.listImagingTypes().subscribe();
    httpMock.expectOne('https://gateway.example/api/radiology/types').flush([]);

    service.listItemsByType('t1').subscribe();
    httpMock
      .expectOne('https://gateway.example/api/radiology/types/t1/items')
      .flush([]);
  });

  it('creates and updates imaging items including hsnSacCode', () => {
    service
      .createItem({
        imagingTypeId: 't1',
        name: 'Chest X-Ray',
        procedureCode: 'CXR',
        displaySequence: 1,
        price: 500,
        hsnSacCode: '9993',
      })
      .subscribe();
    const createReq = httpMock.expectOne(
      'https://gateway.example/api/radiology/items',
    );
    expect(createReq.request.method).toBe('POST');
    expect(createReq.request.body).toEqual({
      imagingTypeId: 't1',
      name: 'Chest X-Ray',
      procedureCode: 'CXR',
      displaySequence: 1,
      price: 500,
      hsnSacCode: '9993',
    });
    createReq.flush({ id: 'i1' });

    service.updateItem('i1', { hsnSacCode: null, price: 600 }).subscribe();
    const updateReq = httpMock.expectOne(
      'https://gateway.example/api/radiology/items/i1',
    );
    expect(updateReq.request.method).toBe('PATCH');
    expect(updateReq.request.body).toEqual({ hsnSacCode: null, price: 600 });
    updateReq.flush({ id: 'i1' });
  });
});
