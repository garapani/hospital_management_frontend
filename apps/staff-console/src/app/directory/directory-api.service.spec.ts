import { TestBed } from '@angular/core/testing';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import { API_BASE_URL, TENANT_ID } from '@org/api-client';
import { DirectoryApiService } from './directory-api.service.js';

describe('DirectoryApiService', () => {
  let service: DirectoryApiService;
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
    service = TestBed.inject(DirectoryApiService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('posts entity ID batches to /directory/resolve', () => {
    const payload = { patientIds: ['p1'], doctorIds: ['d1'] };
    let result: unknown;
    service.resolve(payload).subscribe((res) => (result = res));

    const req = httpMock.expectOne('https://gateway.example/api/directory/resolve');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(payload);
    const body = {
      patients: { p1: { displayName: 'Jane Doe', patientNo: 'PT-1' } },
      doctors: { d1: { displayName: 'Dr. Smith' } },
    };
    req.flush(body);
    expect(result).toEqual(body);
  });
});
