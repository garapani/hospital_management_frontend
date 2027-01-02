import { TestBed } from '@angular/core/testing';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { HttpRequest, provideHttpClient } from '@angular/common/http';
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

  it('fetches billing settings via GET /billing/settings including defaultTaxPercent', () => {
    let result: unknown;
    service.getSettings().subscribe((res) => (result = res));

    const req = httpMock.expectOne(
      'https://gateway.example/api/billing/settings',
    );
    expect(req.request.method).toBe('GET');
    const body = {
      gstin: '29ABCDE1234F1Z5',
      stateCode: '29',
      hospitalLegalName: 'City Hospital',
      defaultTaxPercent: 12,
    };
    req.flush(body);
    expect(result).toEqual(body);
  });

  it('updates billing settings via PATCH /billing/settings', () => {
    const dto = {
      gstin: '29ABCDE1234F1Z5',
      stateCode: '29',
      hospitalLegalName: 'City Hospital Pvt Ltd',
      defaultTaxPercent: 18,
    };
    let result: unknown;
    service.updateSettings(dto).subscribe((res) => (result = res));

    const req = httpMock.expectOne(
      'https://gateway.example/api/billing/settings',
    );
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual(dto);
    req.flush(dto);
    expect(result).toEqual(dto);
  });

  it('lists, creates, and updates HSN/SAC tax rates with effectiveFrom support', () => {
    service.listHsnSacRates().subscribe();
    httpMock
      .expectOne('https://gateway.example/api/billing/hsn-sac-rates')
      .flush([]);

    const createDto = {
      code: '9993',
      description: 'Healthcare',
      ratePercent: 0,
      category: 'SAC' as const,
      effectiveFrom: '2027-04-01',
    };
    service.createHsnSacRate(createDto).subscribe();
    const postReq = httpMock.expectOne(
      'https://gateway.example/api/billing/hsn-sac-rates',
    );
    expect(postReq.request.method).toBe('POST');
    expect(postReq.request.body).toEqual(createDto);
    postReq.flush({ id: 'r1', ...createDto, isActive: true });

    service
      .updateHsnSacRate('r1', {
        ratePercent: 5,
        isActive: false,
        effectiveFrom: '2027-04-01',
      })
      .subscribe();
    const patchReq = httpMock.expectOne(
      'https://gateway.example/api/billing/hsn-sac-rates/r1',
    );
    expect(patchReq.request.method).toBe('PATCH');
    expect(patchReq.request.body).toEqual({
      ratePercent: 5,
      isActive: false,
      effectiveFrom: '2027-04-01',
    });
    patchReq.flush({ id: 'r1', ratePercent: 5, isActive: false });
  });

  it('fetches override history and adds/edits rate versions', () => {
    service.getHsnSacRateHistory('r1').subscribe();
    const historyReq = httpMock.expectOne(
      'https://gateway.example/api/billing/hsn-sac-rates/r1/history',
    );
    expect(historyReq.request.method).toBe('GET');
    historyReq.flush({ entry: {}, versions: [], auditTrail: [] });

    service
      .addHsnSacRateVersion('r1', {
        ratePercent: 18,
        effectiveFrom: '2027-04-01',
      })
      .subscribe();
    const addReq = httpMock.expectOne(
      'https://gateway.example/api/billing/hsn-sac-rates/r1/versions',
    );
    expect(addReq.request.method).toBe('POST');
    expect(addReq.request.body).toEqual({
      ratePercent: 18,
      effectiveFrom: '2027-04-01',
    });
    addReq.flush({ id: 'v1' });

    service
      .updateHsnSacRateVersion('r1', 'v1', {
        ratePercent: 12,
        effectiveFrom: '2027-05-01',
      })
      .subscribe();
    const updateReq = httpMock.expectOne(
      'https://gateway.example/api/billing/hsn-sac-rates/r1/versions/v1',
    );
    expect(updateReq.request.method).toBe('PATCH');
    expect(updateReq.request.body).toEqual({
      ratePercent: 12,
      effectiveFrom: '2027-05-01',
    });
    updateReq.flush({ id: 'v1' });
  });

  it('fetches GST summary with optional from/to date params', () => {
    service.getGstSummary({ from: '2026-08-01', to: '2026-08-31' }).subscribe();
    const req = httpMock.expectOne(
      (r: HttpRequest<unknown>) =>
        r.url === 'https://gateway.example/api/billing/reports/gst-summary',
    );
    expect(req.request.params.get('from')).toBe('2026-08-01');
    expect(req.request.params.get('to')).toBe('2026-08-31');
    req.flush({
      from: '2026-08-01',
      to: '2026-08-31',
      rows: [],
      totals: {
        taxableAmount: 0,
        cgstAmount: 0,
        sgstAmount: 0,
        igstAmount: 0,
        totalTaxAmount: 0,
      },
      invoiceTotals: {
        invoiceCount: 0,
        taxableAmount: 0,
        taxAmount: 0,
        totalAmount: 0,
      },
    });

    service.getGstSummary().subscribe();
    const emptyReq = httpMock.expectOne(
      (r: HttpRequest<unknown>) =>
        r.url === 'https://gateway.example/api/billing/reports/gst-summary',
    );
    expect(emptyReq.request.params.keys()).toEqual([]);
    emptyReq.flush({
      from: null,
      to: null,
      rows: [],
      totals: {
        taxableAmount: 0,
        cgstAmount: 0,
        sgstAmount: 0,
        igstAmount: 0,
        totalTaxAmount: 0,
      },
      invoiceTotals: {
        invoiceCount: 0,
        taxableAmount: 0,
        taxAmount: 0,
        totalAmount: 0,
      },
    });
  });

  it('lists HSN/SAC templates with an optional effectiveOn date and imports selected codes', () => {
    service.listHsnSacTemplates('2027-04-01').subscribe();
    const listReq = httpMock.expectOne(
      (r: HttpRequest<unknown>) =>
        r.url === 'https://gateway.example/api/billing/hsn-sac-rates/templates',
    );
    expect(listReq.request.method).toBe('GET');
    expect(listReq.request.params.get('effectiveOn')).toBe('2027-04-01');
    listReq.flush([]);

    service.listHsnSacTemplates().subscribe();
    const plainReq = httpMock.expectOne(
      (r: HttpRequest<unknown>) =>
        r.url === 'https://gateway.example/api/billing/hsn-sac-rates/templates',
    );
    expect(plainReq.request.params.keys()).toEqual([]);
    plainReq.flush([]);

    const result = {
      imported: [],
      skipped: [{ code: '9993', reason: 'already-exists' as const }],
    };
    let imported: unknown;
    service
      .importHsnSacTemplates(['9993'])
      .subscribe((res) => (imported = res));
    const importReq = httpMock.expectOne(
      'https://gateway.example/api/billing/hsn-sac-rates/templates/import',
    );
    expect(importReq.request.method).toBe('POST');
    expect(importReq.request.body).toEqual({ codes: ['9993'] });
    importReq.flush(result);
    expect(imported).toEqual(result);
  });

  it('downloads CSV and XLSX GST summary exports as blobs with the date filters', () => {
    service
      .exportGstSummaryCsv({ from: '2026-08-01', to: '2026-08-31' })
      .subscribe();
    const csvReq = httpMock.expectOne(
      (r: HttpRequest<unknown>) =>
        r.url ===
        'https://gateway.example/api/billing/reports/gst-summary/export.csv',
    );
    expect(csvReq.request.method).toBe('GET');
    expect(csvReq.request.responseType).toBe('blob');
    expect(csvReq.request.params.get('from')).toBe('2026-08-01');
    expect(csvReq.request.params.get('to')).toBe('2026-08-31');
    csvReq.flush(new Blob(['a,b'], { type: 'text/csv' }));

    service.exportGstSummaryExcel().subscribe();
    const xlsxReq = httpMock.expectOne(
      (r: HttpRequest<unknown>) =>
        r.url ===
        'https://gateway.example/api/billing/reports/gst-summary/export.xlsx',
    );
    expect(xlsxReq.request.method).toBe('GET');
    expect(xlsxReq.request.responseType).toBe('blob');
    expect(xlsxReq.request.params.keys()).toEqual([]);
    xlsxReq.flush(new Blob(['PK']));
  });
});
