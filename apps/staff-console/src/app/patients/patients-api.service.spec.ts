import { TestBed } from '@angular/core/testing';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { HttpRequest, provideHttpClient } from '@angular/common/http';
import { API_BASE_URL, TENANT_ID } from '@org/api-client';
import { PatientsApiService } from './patients-api.service.js';

describe('PatientsApiService', () => {
  let service: PatientsApiService;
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
    service = TestBed.inject(PatientsApiService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('omits q/phoneNumber/patientNo entirely when not provided, instead of sending them as the string "undefined"', () => {
    service.search({ page: 1, limit: 10 }).subscribe();

    const req = httpMock.expectOne(
      (r: HttpRequest<unknown>) =>
        r.url === 'https://gateway.example/api/patients',
    );
    expect(req.request.params.get('page')).toBe('1');
    expect(req.request.params.get('limit')).toBe('10');
    expect(req.request.params.has('q')).toBe(false);
    expect(req.request.params.has('phoneNumber')).toBe(false);
    expect(req.request.params.has('patientNo')).toBe(false);
    req.flush({
      data: [],
      meta: { total: 0, page: 1, limit: 10, totalPages: 0 },
    });
  });

  it('includes q when a search term is provided', () => {
    service.search({ page: 1, limit: 10, q: 'jane' }).subscribe();

    const req = httpMock.expectOne(
      (r: HttpRequest<unknown>) =>
        r.url === 'https://gateway.example/api/patients',
    );
    expect(req.request.params.get('q')).toBe('jane');
    req.flush({
      data: [],
      meta: { total: 0, page: 1, limit: 10, totalPages: 0 },
    });
  });

  it('requests the ID label as a blob, not a JSON-parsed body', () => {
    let result: Blob | undefined;
    service.getIdLabelPdf('patient-1').subscribe((res) => (result = res));

    const req = httpMock.expectOne(
      'https://gateway.example/api/patients/patient-1/id-label.pdf',
    );
    expect(req.request.responseType).toBe('blob');
    const blob = new Blob(['%PDF-fake'], { type: 'application/pdf' });
    req.flush(blob);
    expect(result).toBe(blob);
  });

  it('posts portal invite payload and returns the one-time initial password', () => {
    let result: unknown;
    service
      .inviteToPortal('patient-1', {
        username: 'pmi-1',
        email: 'jane@example.com',
      })
      .subscribe((res) => (result = res));

    const req = httpMock.expectOne(
      'https://gateway.example/api/patients/patient-1/portal-invite',
    );
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      username: 'pmi-1',
      email: 'jane@example.com',
    });
    req.flush({
      id: 'acc-1',
      accountType: 'patient',
      username: 'pmi-1',
      email: 'jane@example.com',
      displayName: 'Jane Doe',
      isActive: true,
      needsPasswordUpdate: true,
      patientId: 'patient-1',
      initialPassword: 'TempPassword123!',
    });
    expect(result).toEqual(
      expect.objectContaining({ initialPassword: 'TempPassword123!' }),
    );
  });

  it('loads patient consents from the patient-scoped endpoint', () => {
    let result: unknown;
    service.getConsents('patient-1').subscribe((rows) => (result = rows));

    const req = httpMock.expectOne(
      'https://gateway.example/api/patients/patient-1/consents',
    );
    expect(req.request.method).toBe('GET');
    req.flush([
      {
        id: 'consent-1',
        patientId: 'patient-1',
        consentType: 'Registration',
        granted: true,
        grantedAt: '2026-12-31T10:00:00.000Z',
        withdrawnAt: null,
      },
    ]);
    expect(result).toEqual([
      expect.objectContaining({ consentType: 'Registration', granted: true }),
    ]);
  });

  it('saves all consent decisions with PUT', () => {
    let result: unknown;
    service
      .updateConsents('patient-1', {
        consents: [
          { consentType: 'Registration', granted: true },
          { consentType: 'Treatment', granted: true },
          { consentType: 'Marketing', granted: false },
        ],
      })
      .subscribe((rows) => (result = rows));

    const req = httpMock.expectOne(
      'https://gateway.example/api/patients/patient-1/consents',
    );
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({
      consents: [
        { consentType: 'Registration', granted: true },
        { consentType: 'Treatment', granted: true },
        { consentType: 'Marketing', granted: false },
      ],
    });
    req.flush([]);
    expect(result).toEqual([]);
  });

  it('loads the current versioned consent notice', () => {
    let result: unknown;
    service.getConsentNotice().subscribe((notice) => (result = notice));

    const req = httpMock.expectOne(
      'https://gateway.example/api/patients/consent-notice',
    );
    expect(req.request.method).toBe('GET');
    req.flush({
      version: 'v1',
      title: 'Patient Privacy and Consent Notice',
      body: 'Notice body',
      contentHash: 'a'.repeat(64),
      effectiveFrom: '2027-01-01T00:00:00.000Z',
    });
    expect(result).toEqual(
      expect.objectContaining({
        version: 'v1',
        title: 'Patient Privacy and Consent Notice',
      }),
    );
  });
});
