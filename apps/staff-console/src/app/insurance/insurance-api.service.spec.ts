import { TestBed } from '@angular/core/testing';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { HttpRequest, provideHttpClient } from '@angular/common/http';
import { API_BASE_URL, TENANT_ID } from '@org/api-client';
import { InsuranceApiService } from './insurance-api.service.js';

describe('InsuranceApiService', () => {
  let service: InsuranceApiService;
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
    service = TestBed.inject(InsuranceApiService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('lists and creates payers', () => {
    service.listPayers().subscribe();
    httpMock
      .expectOne('https://gateway.example/api/insurance/payers')
      .flush([]);

    service.createPayer({ name: 'Star Health', type: 'Private' }).subscribe();
    const createReq = httpMock.expectOne(
      'https://gateway.example/api/insurance/payers',
    );
    expect(createReq.request.method).toBe('POST');
    expect(createReq.request.body).toEqual({
      name: 'Star Health',
      type: 'Private',
    });
    createReq.flush({});
  });

  it('lists policies omitting undefined params and checks coverage', () => {
    service.listPolicies({ page: 1, limit: 10 }).subscribe();
    const req = httpMock.expectOne(
      (r: HttpRequest<unknown>) =>
        r.url === 'https://gateway.example/api/insurance/policies',
    );
    expect(req.request.params.get('page')).toBe('1');
    expect(req.request.params.has('patientId')).toBe(false);
    req.flush({
      data: [],
      meta: { total: 0, page: 1, limit: 10, totalPages: 0 },
    });

    service.checkCoverage('pol-1', '2026-08-01').subscribe();
    const covReq = httpMock.expectOne(
      (r: HttpRequest<unknown>) =>
        r.url ===
        'https://gateway.example/api/insurance/policies/pol-1/coverage',
    );
    expect(covReq.request.params.get('date')).toBe('2026-08-01');
    covReq.flush({ covered: true });
  });

  it('runs claim lifecycle endpoints', () => {
    service.listClaims({ status: 'Submitted', page: 2, limit: 5 }).subscribe();
    const listReq = httpMock.expectOne(
      (r: HttpRequest<unknown>) =>
        r.url === 'https://gateway.example/api/insurance/claims',
    );
    expect(listReq.request.params.get('status')).toBe('Submitted');
    expect(listReq.request.params.has('patientId')).toBe(false);
    listReq.flush({
      data: [],
      meta: { total: 0, page: 2, limit: 5, totalPages: 0 },
    });

    service.submitClaim('c1').subscribe();
    const submitReq = httpMock.expectOne(
      'https://gateway.example/api/insurance/claims/c1/submit',
    );
    expect(submitReq.request.method).toBe('POST');
    submitReq.flush({});

    service.approveClaim('c1', 5000).subscribe();
    const approveReq = httpMock.expectOne(
      'https://gateway.example/api/insurance/claims/c1/approve',
    );
    expect(approveReq.request.body).toEqual({ amountApproved: 5000 });
    approveReq.flush({});

    service.rejectClaim('c1', 'Missing docs').subscribe();
    const rejectReq = httpMock.expectOne(
      'https://gateway.example/api/insurance/claims/c1/reject',
    );
    expect(rejectReq.request.body).toEqual({ remarks: 'Missing docs' });
    rejectReq.flush({});

    service.markClaimPaid('c1').subscribe();
    const payReq = httpMock.expectOne(
      'https://gateway.example/api/insurance/claims/c1/pay',
    );
    expect(payReq.request.method).toBe('POST');
    payReq.flush({});
  });
});
