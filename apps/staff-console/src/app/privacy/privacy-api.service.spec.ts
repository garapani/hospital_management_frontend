import { TestBed } from '@angular/core/testing';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { HttpRequest, provideHttpClient } from '@angular/common/http';
import { API_BASE_URL, TENANT_ID } from '@org/api-client';
import { PrivacyApiService } from './privacy-api.service.js';

describe('PrivacyApiService', () => {
  let service: PrivacyApiService;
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
    service = TestBed.inject(PrivacyApiService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('lists data-subject requests with only the provided query params', () => {
    service.listDataSubjectRequests({ page: 1, limit: 20 }).subscribe();

    const req = httpMock.expectOne(
      (r: HttpRequest<unknown>) =>
        r.url === 'https://gateway.example/api/privacy/data-subject-requests',
    );
    expect(req.request.method).toBe('GET');
    expect(req.request.params.get('page')).toBe('1');
    expect(req.request.params.get('limit')).toBe('20');
    expect(req.request.params.has('status')).toBe(false);
    expect(req.request.params.has('requestType')).toBe(false);
    expect(req.request.params.has('patientId')).toBe(false);
    req.flush({
      data: [],
      meta: { total: 0, page: 1, limit: 20, totalPages: 0 },
    });
  });

  it('forwards data-subject request filters', () => {
    service
      .listDataSubjectRequests({
        status: 'Open',
        requestType: 'Correction',
        patientId: 'patient-1',
      })
      .subscribe();

    const req = httpMock.expectOne(
      (r: HttpRequest<unknown>) =>
        r.url === 'https://gateway.example/api/privacy/data-subject-requests',
    );
    expect(req.request.params.get('status')).toBe('Open');
    expect(req.request.params.get('requestType')).toBe('Correction');
    expect(req.request.params.get('patientId')).toBe('patient-1');
    req.flush({
      data: [],
      meta: { total: 0, page: 1, limit: 20, totalPages: 0 },
    });
  });

  it('creates, reads, and updates a data-subject request', () => {
    const dto = {
      patientId: 'patient-1',
      requestType: 'Access' as const,
      requesterName: 'Asha Rao',
      description: 'Copy of records',
    };
    service.createDataSubjectRequest(dto).subscribe();
    const createReq = httpMock.expectOne(
      'https://gateway.example/api/privacy/data-subject-requests',
    );
    expect(createReq.request.method).toBe('POST');
    expect(createReq.request.body).toEqual(dto);
    createReq.flush({ id: 'dsr-1' });

    service.getDataSubjectRequest('dsr-1').subscribe();
    const getReq = httpMock.expectOne(
      'https://gateway.example/api/privacy/data-subject-requests/dsr-1',
    );
    expect(getReq.request.method).toBe('GET');
    getReq.flush({ id: 'dsr-1' });

    service
      .updateDataSubjectRequest('dsr-1', {
        status: 'Completed',
        resolution: 'Copy provided',
      })
      .subscribe();
    const patchReq = httpMock.expectOne(
      'https://gateway.example/api/privacy/data-subject-requests/dsr-1',
    );
    expect(patchReq.request.method).toBe('PATCH');
    expect(patchReq.request.body).toEqual({
      status: 'Completed',
      resolution: 'Copy provided',
    });
    patchReq.flush({ id: 'dsr-1', status: 'Completed' });
  });

  it('lists grievances with only the provided query params', () => {
    service.listGrievances({ page: 2, limit: 10 }).subscribe();

    const req = httpMock.expectOne(
      (r: HttpRequest<unknown>) =>
        r.url === 'https://gateway.example/api/privacy/grievances',
    );
    expect(req.request.method).toBe('GET');
    expect(req.request.params.get('page')).toBe('2');
    expect(req.request.params.get('limit')).toBe('10');
    expect(req.request.params.has('status')).toBe(false);
    expect(req.request.params.has('patientId')).toBe(false);
    req.flush({
      data: [],
      meta: { total: 0, page: 2, limit: 10, totalPages: 0 },
    });
  });

  it('forwards grievance filters', () => {
    service
      .listGrievances({ status: 'Resolved', patientId: 'patient-2' })
      .subscribe();

    const req = httpMock.expectOne(
      (r: HttpRequest<unknown>) =>
        r.url === 'https://gateway.example/api/privacy/grievances',
    );
    expect(req.request.params.get('status')).toBe('Resolved');
    expect(req.request.params.get('patientId')).toBe('patient-2');
    req.flush({
      data: [],
      meta: { total: 0, page: 1, limit: 20, totalPages: 0 },
    });
  });

  it('creates, reads, and updates a grievance', () => {
    const dto = {
      patientId: 'patient-1',
      subject: 'Billing desk behaviour',
      description: 'Staff were rude',
      requesterName: 'Asha Rao',
    };
    service.createGrievance(dto).subscribe();
    const createReq = httpMock.expectOne(
      'https://gateway.example/api/privacy/grievances',
    );
    expect(createReq.request.method).toBe('POST');
    expect(createReq.request.body).toEqual(dto);
    createReq.flush({ id: 'gr-1' });

    service.getGrievance('gr-1').subscribe();
    const getReq = httpMock.expectOne(
      'https://gateway.example/api/privacy/grievances/gr-1',
    );
    expect(getReq.request.method).toBe('GET');
    getReq.flush({ id: 'gr-1' });

    service
      .updateGrievance('gr-1', {
        status: 'Resolved',
        resolution: 'Apology issued',
      })
      .subscribe();
    const patchReq = httpMock.expectOne(
      'https://gateway.example/api/privacy/grievances/gr-1',
    );
    expect(patchReq.request.method).toBe('PATCH');
    expect(patchReq.request.body).toEqual({
      status: 'Resolved',
      resolution: 'Apology issued',
    });
    patchReq.flush({ id: 'gr-1', status: 'Resolved' });
  });

  it('lists and saves retention policies and runs the dry-run evaluation', () => {
    service.listRetentionPolicies().subscribe();
    const listReq = httpMock.expectOne(
      'https://gateway.example/api/privacy/retention-policies',
    );
    expect(listReq.request.method).toBe('GET');
    listReq.flush({ categories: [] });

    service
      .upsertRetentionPolicy('Clinical', {
        enabled: true,
        retentionDays: 365,
        notes: 'Internal policy',
      })
      .subscribe();
    const putReq = httpMock.expectOne(
      'https://gateway.example/api/privacy/retention-policies/Clinical',
    );
    expect(putReq.request.method).toBe('PUT');
    expect(putReq.request.body).toEqual({
      enabled: true,
      retentionDays: 365,
      notes: 'Internal policy',
    });
    putReq.flush({ category: 'Clinical' });

    service.evaluateRetentionPolicies().subscribe();
    const evalReq = httpMock.expectOne(
      'https://gateway.example/api/privacy/retention-policies/evaluate',
    );
    expect(evalReq.request.method).toBe('POST');
    expect(evalReq.request.body).toEqual({});
    evalReq.flush({
      dryRun: true,
      deletionsPerformed: 0,
      evaluatedAt: '2027-01-01T10:00:00.000Z',
      policies: [],
    });
  });

  it('lists and saves breach contacts', () => {
    service.listBreachContacts().subscribe();
    const listReq = httpMock.expectOne(
      'https://gateway.example/api/privacy/breach-contacts',
    );
    expect(listReq.request.method).toBe('GET');
    listReq.flush({ contacts: [] });

    service
      .upsertBreachContact('DPO', {
        name: 'Priya Sharma',
        email: 'dpo@hospital.example',
        phone: null,
      })
      .subscribe();
    const putReq = httpMock.expectOne(
      'https://gateway.example/api/privacy/breach-contacts/DPO',
    );
    expect(putReq.request.method).toBe('PUT');
    expect(putReq.request.body).toEqual({
      name: 'Priya Sharma',
      email: 'dpo@hospital.example',
      phone: null,
    });
    putReq.flush({ role: 'DPO', name: 'Priya Sharma' });
  });
});
