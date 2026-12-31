import { TestBed } from '@angular/core/testing';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { HttpRequest, provideHttpClient } from '@angular/common/http';
import { API_BASE_URL, TENANT_ID } from '@org/api-client';
import { TenantsApiService } from './tenants-api.service.js';

describe('TenantsApiService', () => {
  let service: TenantsApiService;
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
    service = TestBed.inject(TenantsApiService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('provisions a tenant and manages package selection', () => {
    const dto = { hospitalId: 'h1', hospitalName: 'City Hospital', packageCode: 'standard' };
    service.provision(dto).subscribe();
    const provReq = httpMock.expectOne('https://gateway.example/api/tenants');
    expect(provReq.request.method).toBe('POST');
    expect(provReq.request.body).toEqual(dto);
    provReq.flush({ ...dto, adminCredentials: { username: 'admin', password: 'pw' } });

    service.listPackages().subscribe();
    httpMock.expectOne('https://gateway.example/api/packages').flush([]);

    service.setPackage('h1', 'enterprise').subscribe();
    const pkgReq = httpMock.expectOne('https://gateway.example/api/tenants/h1/package');
    expect(pkgReq.request.method).toBe('PATCH');
    expect(pkgReq.request.body).toEqual({ packageCode: 'enterprise' });
    pkgReq.flush({ hospitalId: 'h1', packageCode: 'enterprise' });
  });

  it('lists tenants (unwrapping paginated data) and fetches one tenant', () => {
    let tenants: unknown;
    service.list().subscribe((res) => (tenants = res));
    const listReq = httpMock.expectOne(
      (r: HttpRequest<unknown>) => r.url === 'https://gateway.example/api/tenants',
    );
    expect(listReq.request.params.get('limit')).toBe('100');
    listReq.flush({ data: [{ hospitalId: 'h1' }], meta: { total: 1, page: 1, limit: 100, totalPages: 1 } });
    expect(tenants).toEqual([{ hospitalId: 'h1' }]);

    service.getOne('h1').subscribe();
    httpMock.expectOne('https://gateway.example/api/tenants/h1').flush({ hospitalId: 'h1' });
  });

  it('suspends, reactivates, archives, restores, and purges a tenant', () => {
    service.suspend('h1').subscribe();
    expect(httpMock.expectOne('https://gateway.example/api/tenants/h1/suspend').request.method).toBe('PATCH');

    service.reactivate('h1').subscribe();
    expect(httpMock.expectOne('https://gateway.example/api/tenants/h1/reactivate').request.method).toBe('PATCH');

    service.archive('h1').subscribe();
    expect(httpMock.expectOne('https://gateway.example/api/tenants/h1/archive').request.method).toBe('PATCH');

    service.restore('h1').subscribe();
    expect(httpMock.expectOne('https://gateway.example/api/tenants/h1/restore').request.method).toBe('PATCH');

    service.purge('h1', 'h1').subscribe();
    const purgeReq = httpMock.expectOne('https://gateway.example/api/tenants/h1/purge');
    expect(purgeReq.request.method).toBe('PATCH');
    expect(purgeReq.request.body).toEqual({ confirmHospitalId: 'h1' });
    purgeReq.flush({ purged: 'h1' });
  });

  it('lists and updates tenant roles and fetches audit history', () => {
    service.listRoles('h1').subscribe();
    httpMock.expectOne('https://gateway.example/api/tenants/h1/roles').flush([]);

    service.setRoles('h1', ['r1', 'r2']).subscribe();
    const setRolesReq = httpMock.expectOne('https://gateway.example/api/tenants/h1/roles');
    expect(setRolesReq.request.method).toBe('PATCH');
    expect(setRolesReq.request.body).toEqual({ roleIds: ['r1', 'r2'] });
    setRolesReq.flush([]);

    service.history('h1').subscribe();
    const histReq = httpMock.expectOne(
      (r: HttpRequest<unknown>) => r.url === 'https://gateway.example/api/audit',
    );
    expect(histReq.request.params.get('tableName')).toBe('tenants');
    expect(histReq.request.params.get('recordId')).toBe('h1');
    expect(histReq.request.params.get('limit')).toBe('50');
    histReq.flush({ data: [], meta: { total: 0, page: 1, limit: 50, totalPages: 0 } });
  });
});
