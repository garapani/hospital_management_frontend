import { TestBed } from '@angular/core/testing';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { HttpRequest, provideHttpClient } from '@angular/common/http';
import { API_BASE_URL, TENANT_ID } from '@org/api-client';
import { MasterDataApiService } from './master-data-api.service.js';

describe('MasterDataApiService', () => {
  let service: MasterDataApiService;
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
    service = TestBed.inject(MasterDataApiService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('lists departments and unwraps paginated data', () => {
    let result: unknown;
    service.listDepartments().subscribe((res) => (result = res));

    const req = httpMock.expectOne(
      (r: HttpRequest<unknown>) => r.url === 'https://gateway.example/api/departments',
    );
    expect(req.request.params.get('limit')).toBe('100');
    const items = [{ id: 'd1', departmentName: 'Cardiology' }];
    req.flush({ data: items, meta: { total: 1, page: 1, limit: 100, totalPages: 1 } });
    expect(result).toEqual(items);
  });

  it('lists wards and beds by ward', () => {
    service.listWards().subscribe();
    httpMock
      .expectOne((r: HttpRequest<unknown>) => r.url === 'https://gateway.example/api/wards')
      .flush({ data: [], meta: { total: 0, page: 1, limit: 100, totalPages: 0 } });

    service.listBedsByWard('w1').subscribe();
    const bedsReq = httpMock.expectOne(
      (r: HttpRequest<unknown>) => r.url === 'https://gateway.example/api/wards/w1/beds',
    );
    expect(bedsReq.request.params.get('limit')).toBe('100');
    bedsReq.flush({ data: [], meta: { total: 0, page: 1, limit: 100, totalPages: 0 } });
  });

  it('deactivates and reactivates departments and manages roles', () => {
    service.deactivateDepartment('d1').subscribe();
    const deactivateReq = httpMock.expectOne('https://gateway.example/api/departments/d1/deactivate');
    expect(deactivateReq.request.method).toBe('PATCH');
    deactivateReq.flush({});

    service.reactivateDepartment('d1').subscribe();
    const reactivateReq = httpMock.expectOne('https://gateway.example/api/departments/d1/reactivate');
    expect(reactivateReq.request.method).toBe('PATCH');
    reactivateReq.flush({});

    service.getRoles().subscribe();
    httpMock.expectOne('https://gateway.example/api/roles').flush([]);
  });
});
