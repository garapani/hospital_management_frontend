import { TestBed } from '@angular/core/testing';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { HttpRequest, provideHttpClient } from '@angular/common/http';
import { API_BASE_URL, TENANT_ID } from '@org/api-client';
import { UsersApiService } from './users-api.service.js';

describe('UsersApiService', () => {
  let service: UsersApiService;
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
    service = TestBed.inject(UsersApiService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('lists accounts with limit and offset defaults', () => {
    service.list().subscribe();
    const req = httpMock.expectOne(
      (r: HttpRequest<unknown>) => r.url === 'https://gateway.example/api/accounts',
    );
    expect(req.request.params.get('limit')).toBe('50');
    expect(req.request.params.get('offset')).toBe('0');
    req.flush({ items: [], total: 0 });
  });

  it('updates ward, resets password, and manages roles', () => {
    service.setWard('u1', null).subscribe();
    const wardReq = httpMock.expectOne('https://gateway.example/api/accounts/u1/ward');
    expect(wardReq.request.method).toBe('PATCH');
    expect(wardReq.request.body).toEqual({ wardId: null });
    wardReq.flush({});

    service.resetPassword('u1').subscribe();
    const resetReq = httpMock.expectOne('https://gateway.example/api/accounts/u1/reset-password');
    expect(resetReq.request.method).toBe('POST');
    expect(resetReq.request.body).toEqual({});
    resetReq.flush({ success: true, initialPassword: 'secret' });

    service.revokeRole('u1', 'role-1').subscribe();
    const revokeReq = httpMock.expectOne('https://gateway.example/api/accounts/u1/roles/role-1');
    expect(revokeReq.request.method).toBe('DELETE');
    revokeReq.flush(null);
  });

  it('lists directory entries filtered by role', () => {
    service.listDirectory('Doctor').subscribe();
    const req = httpMock.expectOne(
      (r: HttpRequest<unknown>) => r.url === 'https://gateway.example/api/accounts/directory',
    );
    expect(req.request.params.get('role')).toBe('Doctor');
    req.flush([]);
  });
});
