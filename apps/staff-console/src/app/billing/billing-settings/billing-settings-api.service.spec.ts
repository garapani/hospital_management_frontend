import { TestBed } from '@angular/core/testing';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import { API_BASE_URL, TENANT_ID } from '@org/api-client';
import { BillingSettingsApiService } from './billing-settings-api.service.js';

describe('BillingSettingsApiService', () => {
  let service: BillingSettingsApiService;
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
    service = TestBed.inject(BillingSettingsApiService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('fetches billing settings via GET /billing/settings', () => {
    let result: unknown;
    service.getSettings().subscribe((res) => (result = res));

    const req = httpMock.expectOne('https://gateway.example/api/billing/settings');
    expect(req.request.method).toBe('GET');
    const body = { legalName: 'City Hospital', taxRate: 18 };
    req.flush(body);
    expect(result).toEqual(body);
  });

  it('updates billing settings via PATCH /billing/settings', () => {
    const dto = { legalName: 'City Hospital Pvt Ltd' };
    let result: unknown;
    service.updateSettings(dto).subscribe((res) => (result = res));

    const req = httpMock.expectOne('https://gateway.example/api/billing/settings');
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual(dto);
    req.flush(dto);
    expect(result).toEqual(dto);
  });
});
