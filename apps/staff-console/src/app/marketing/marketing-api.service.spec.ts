import { TestBed } from '@angular/core/testing';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { HttpRequest, provideHttpClient } from '@angular/common/http';
import { API_BASE_URL, TENANT_ID } from '@org/api-client';
import { MarketingApiService } from './marketing-api.service.js';
import { CreateSourceDto, RecordReferralDto } from './marketing.model.js';

describe('MarketingApiService', () => {
  let service: MarketingApiService;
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
    service = TestBed.inject(MarketingApiService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('lists referral sources', () => {
    service.listSources().subscribe();

    const req = httpMock.expectOne('https://gateway.example/api/marketing/sources');
    expect(req.request.method).toBe('GET');
    req.flush([{ id: 'src-1', name: 'Google Ads', sourceType: 'Advertising', isActive: true }]);
  });

  it('creates a referral source', () => {
    const dto: CreateSourceDto = { name: 'City Clinic', sourceType: 'Doctor' };
    service.createSource(dto).subscribe();

    const req = httpMock.expectOne('https://gateway.example/api/marketing/sources');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(dto);
    req.flush({ id: 'src-1', ...dto, isActive: true });
  });

  it('deactivates a referral source', () => {
    service.deactivateSource('src-1').subscribe();

    const req = httpMock.expectOne('https://gateway.example/api/marketing/sources/src-1/deactivate');
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({});
    req.flush({ id: 'src-1', name: 'City Clinic', sourceType: 'Doctor', isActive: false });
  });

  it('reactivates a referral source', () => {
    service.reactivateSource('src-1').subscribe();

    const req = httpMock.expectOne('https://gateway.example/api/marketing/sources/src-1/reactivate');
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({});
    req.flush({ id: 'src-1', name: 'City Clinic', sourceType: 'Doctor', isActive: true });
  });

  it('lists referrals filtered by patientId/sourceId/page/limit without sending undefined values', () => {
    service
      .listReferrals({ patientId: 'pat-1', sourceId: 'src-1', page: 2, limit: 10 })
      .subscribe();

    const req = httpMock.expectOne(
      (r: HttpRequest<unknown>) => r.url === 'https://gateway.example/api/marketing/referrals',
    );
    expect(req.request.method).toBe('GET');
    expect(req.request.params.get('patientId')).toBe('pat-1');
    expect(req.request.params.get('sourceId')).toBe('src-1');
    expect(req.request.params.get('page')).toBe('2');
    expect(req.request.params.get('limit')).toBe('10');
    expect(req.request.params.keys().sort()).toEqual(['limit', 'page', 'patientId', 'sourceId']);
    req.flush({ data: [], meta: { total: 0, page: 2, limit: 10, totalPages: 0 } });
  });

  it('lists referrals without filters omitting undefined keys', () => {
    service.listReferrals().subscribe();

    const req = httpMock.expectOne('https://gateway.example/api/marketing/referrals');
    expect(req.request.method).toBe('GET');
    expect(req.request.params.keys()).toEqual([]);
    req.flush({ data: [], meta: { total: 0, page: 1, limit: 20, totalPages: 0 } });
  });

  it('gets a single referral by id', () => {
    service.getReferral('ref-1').subscribe();

    const req = httpMock.expectOne('https://gateway.example/api/marketing/referrals/ref-1');
    expect(req.request.method).toBe('GET');
    req.flush({ id: 'ref-1', patientId: 'pat-1', sourceId: 'src-1' });
  });

  it('records a patient referral', () => {
    const dto: RecordReferralDto = {
      patientId: 'pat-1',
      sourceId: 'src-1',
      referredByDoctorId: 'doc-1',
      referredAt: '2026-09-01T10:00:00.000Z',
      notes: 'Referred for cardio consult',
    };
    service.recordReferral(dto).subscribe();

    const req = httpMock.expectOne('https://gateway.example/api/marketing/referrals');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(dto);
    req.flush({ id: 'ref-1', ...dto, recordedBy: 'user-1', createdAt: '2026-09-01T10:00:00.000Z' });
  });
});
