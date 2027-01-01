import { TestBed } from '@angular/core/testing';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { HttpRequest, provideHttpClient } from '@angular/common/http';
import { API_BASE_URL, TENANT_ID } from '@org/api-client';
import { PlatformGstCatalogApiService } from './gst-catalog-api.service.js';

describe('PlatformGstCatalogApiService', () => {
  let service: PlatformGstCatalogApiService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: 'https://gateway.example/api' },
        { provide: TENANT_ID, useValue: 'platform' },
      ],
    });
    service = TestBed.inject(PlatformGstCatalogApiService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('lists the global catalog with and without an effectiveOn date', () => {
    service.list('2027-04-01').subscribe();
    const datedReq = httpMock.expectOne(
      (r: HttpRequest<unknown>) =>
        r.url === 'https://gateway.example/api/platform/gst/hsn-sac-catalog',
    );
    expect(datedReq.request.method).toBe('GET');
    expect(datedReq.request.params.get('effectiveOn')).toBe('2027-04-01');
    datedReq.flush([]);

    service.list().subscribe();
    const plainReq = httpMock.expectOne(
      (r: HttpRequest<unknown>) =>
        r.url === 'https://gateway.example/api/platform/gst/hsn-sac-catalog',
    );
    expect(plainReq.request.params.keys()).toEqual([]);
    plainReq.flush([]);
  });

  it('creates and updates a catalog entry', () => {
    const createDto = {
      code: '30049099',
      description: 'Medicaments',
      category: 'HSN' as const,
      ratePercent: 12,
      effectiveFrom: '2027-04-01',
    };
    service.create(createDto).subscribe();
    const postReq = httpMock.expectOne(
      'https://gateway.example/api/platform/gst/hsn-sac-catalog',
    );
    expect(postReq.request.method).toBe('POST');
    expect(postReq.request.body).toEqual(createDto);
    postReq.flush({ id: 'c1', ...createDto });

    service
      .update('c1', { description: 'Updated', isActive: false })
      .subscribe();
    const patchReq = httpMock.expectOne(
      'https://gateway.example/api/platform/gst/hsn-sac-catalog/c1',
    );
    expect(patchReq.request.method).toBe('PATCH');
    expect(patchReq.request.body).toEqual({
      description: 'Updated',
      isActive: false,
    });
    patchReq.flush({ id: 'c1' });
  });

  it('fetches history and creates/updates rate versions', () => {
    service.getHistory('c1').subscribe();
    const historyReq = httpMock.expectOne(
      'https://gateway.example/api/platform/gst/hsn-sac-catalog/c1/history',
    );
    expect(historyReq.request.method).toBe('GET');
    historyReq.flush({ entry: {}, versions: [], auditTrail: [] });

    service
      .addVersion('c1', { ratePercent: 18, effectiveFrom: '2027-04-01' })
      .subscribe();
    const addReq = httpMock.expectOne(
      'https://gateway.example/api/platform/gst/hsn-sac-catalog/c1/versions',
    );
    expect(addReq.request.method).toBe('POST');
    expect(addReq.request.body).toEqual({
      ratePercent: 18,
      effectiveFrom: '2027-04-01',
    });
    addReq.flush({ id: 'v1' });

    service
      .updateVersion('c1', 'v1', {
        ratePercent: 12,
        effectiveFrom: '2027-05-01',
      })
      .subscribe();
    const updateReq = httpMock.expectOne(
      'https://gateway.example/api/platform/gst/hsn-sac-catalog/c1/versions/v1',
    );
    expect(updateReq.request.method).toBe('PATCH');
    expect(updateReq.request.body).toEqual({
      ratePercent: 12,
      effectiveFrom: '2027-05-01',
    });
    updateReq.flush({ id: 'v1' });
  });
});
