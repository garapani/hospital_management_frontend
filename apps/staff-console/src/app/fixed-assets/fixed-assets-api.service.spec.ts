import { TestBed } from '@angular/core/testing';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { HttpRequest, provideHttpClient } from '@angular/common/http';
import { API_BASE_URL, TENANT_ID } from '@org/api-client';
import { FixedAssetsApiService } from './fixed-assets-api.service.js';

describe('FixedAssetsApiService', () => {
  let service: FixedAssetsApiService;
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
    service = TestBed.inject(FixedAssetsApiService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('lists categories', () => {
    service.listCategories().subscribe();
    httpMock.expectOne('https://gateway.example/api/fixed-assets/categories').flush([]);
  });

  it('creates a category', () => {
    service.createCategory('Medical Equipment').subscribe();

    const req = httpMock.expectOne('https://gateway.example/api/fixed-assets/categories');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ name: 'Medical Equipment' });
    req.flush({});
  });

  it('lists assets filtered by category/condition', () => {
    service.listAssets({ categoryId: 'c1', condition: 'In Service' }).subscribe();

    const req = httpMock.expectOne(
      (r: HttpRequest<unknown>) => r.url === 'https://gateway.example/api/fixed-assets',
    );
    expect(req.request.params.get('categoryId')).toBe('c1');
    expect(req.request.params.get('condition')).toBe('In Service');
    req.flush({ data: [], total: 0 });
  });

  it('creates an asset', () => {
    const dto = { categoryId: 'c1', name: 'MRI Machine', purchaseDate: '2026-01-01', purchaseCost: 5000000 };
    service.createAsset(dto).subscribe();

    const req = httpMock.expectOne('https://gateway.example/api/fixed-assets');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(dto);
    req.flush({});
  });

  it('fetches an asset valuation', () => {
    service.getValuation('a1').subscribe();
    httpMock.expectOne('https://gateway.example/api/fixed-assets/a1/valuation').flush({});
  });

  it('updates an asset via PATCH', () => {
    const dto = { name: 'MRI Machine v2', condition: 'Under Repair' as const };
    let result: unknown;
    service.updateAsset('a1', dto).subscribe((res) => (result = res));

    const req = httpMock.expectOne('https://gateway.example/api/fixed-assets/a1');
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual(dto);
    const updated = { id: 'a1', ...dto };
    req.flush(updated);
    expect(result).toEqual(updated);
  });

  it('runs depreciation accrual for a period via POST', () => {
    const dto = { month: 8, year: 2026 };
    let result: unknown;
    service.runDepreciation(dto).subscribe((res) => (result = res));

    const req = httpMock.expectOne('https://gateway.example/api/fixed-assets/depreciation/run');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(dto);
    const entries = [{ id: 'd1', assetId: 'a1', periodMonth: 8, periodYear: 2026, depreciationAmount: 1000, accumulatedDepreciation: 1000, bookValue: 9000, accruedBy: 'u1' }];
    req.flush(entries);
    expect(result).toEqual(entries);
  });

  it('lists depreciation entries with provided params and omits undefined ones', () => {
    service.listDepreciation({ page: 1, limit: 10 }).subscribe();

    const emptyReq = httpMock.expectOne(
      (r: HttpRequest<unknown>) => r.url === 'https://gateway.example/api/fixed-assets/depreciation',
    );
    expect(emptyReq.request.params.get('page')).toBe('1');
    expect(emptyReq.request.params.get('limit')).toBe('10');
    expect(emptyReq.request.params.has('assetId')).toBe(false);
    expect(emptyReq.request.params.has('month')).toBe(false);
    expect(emptyReq.request.params.has('year')).toBe(false);
    emptyReq.flush({ data: [], meta: { total: 0, page: 1, limit: 10, totalPages: 0 } });

    service.listDepreciation({ assetId: 'a1', month: 8, year: 2026, page: 2, limit: 5 }).subscribe();

    const filteredReq = httpMock.expectOne(
      (r: HttpRequest<unknown>) => r.url === 'https://gateway.example/api/fixed-assets/depreciation',
    );
    expect(filteredReq.request.params.get('assetId')).toBe('a1');
    expect(filteredReq.request.params.get('month')).toBe('8');
    expect(filteredReq.request.params.get('year')).toBe('2026');
    expect(filteredReq.request.params.get('page')).toBe('2');
    expect(filteredReq.request.params.get('limit')).toBe('5');
    filteredReq.flush({ data: [], meta: { total: 0, page: 2, limit: 5, totalPages: 0 } });
  });

  it('disposes an asset via POST', () => {
    const dto = { reason: 'End of life', disposalDate: '2026-08-15', disposalValue: 5000 };
    let result: unknown;
    service.disposeAsset('a1', dto).subscribe((res) => (result = res));

    const req = httpMock.expectOne('https://gateway.example/api/fixed-assets/a1/dispose');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(dto);
    const disposed = { id: 'a1', condition: 'Retired', isActive: false };
    req.flush(disposed);
    expect(result).toEqual(disposed);
  });

  it('transfers an asset to another department via POST', () => {
    const dto = { departmentId: 'dept-2', notes: 'Moved to ICU' };
    let result: unknown;
    service.transferAsset('a1', dto).subscribe((res) => (result = res));

    const req = httpMock.expectOne('https://gateway.example/api/fixed-assets/a1/transfer');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(dto);
    const transferred = { id: 'a1', departmentId: 'dept-2' };
    req.flush(transferred);
    expect(result).toEqual(transferred);
  });
});
