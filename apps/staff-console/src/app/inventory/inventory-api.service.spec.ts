import { TestBed } from '@angular/core/testing';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { HttpRequest, provideHttpClient } from '@angular/common/http';
import { API_BASE_URL, TENANT_ID } from '@org/api-client';
import { InventoryApiService } from './inventory-api.service.js';

describe('InventoryApiService', () => {
  let service: InventoryApiService;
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
    service = TestBed.inject(InventoryApiService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('lists and creates categories, sub-categories, items, and vendors', () => {
    service.listCategories().subscribe();
    httpMock
      .expectOne('https://gateway.example/api/inventory/categories')
      .flush([]);

    service.createCategory({ name: 'Consumables' }).subscribe();
    const catReq = httpMock.expectOne(
      'https://gateway.example/api/inventory/categories',
    );
    expect(catReq.request.method).toBe('POST');
    expect(catReq.request.body).toEqual({ name: 'Consumables' });
    catReq.flush({ id: 'c1', name: 'Consumables' });

    let subCats: unknown;
    service.listSubCategories('c1').subscribe((res) => (subCats = res));
    const subReq = httpMock.expectOne(
      (r: HttpRequest<unknown>) =>
        r.url ===
        'https://gateway.example/api/inventory/categories/c1/sub-categories',
    );
    expect(subReq.request.params.get('limit')).toBe('100');
    subReq.flush({
      data: [{ id: 'sc1' }],
      meta: { total: 1, page: 1, limit: 100, totalPages: 1 },
    });
    expect(subCats).toEqual([{ id: 'sc1' }]);

    service
      .createSubCategory({ categoryId: 'c1', name: 'Syringes' })
      .subscribe();
    httpMock
      .expectOne('https://gateway.example/api/inventory/sub-categories')
      .flush({ id: 'sc1' });

    let items: unknown;
    service.listItemsBySubCategory('sc1').subscribe((res) => (items = res));
    const itemListReq = httpMock.expectOne(
      (r: HttpRequest<unknown>) =>
        r.url ===
        'https://gateway.example/api/inventory/sub-categories/sc1/items',
    );
    expect(itemListReq.request.params.get('limit')).toBe('100');
    itemListReq.flush({
      data: [{ id: 'i1' }],
      meta: { total: 1, page: 1, limit: 100, totalPages: 1 },
    });
    expect(items).toEqual([{ id: 'i1' }]);

    service
      .createItem({
        subCategoryId: 'sc1',
        name: '5ml Syringe',
        code: 'SYR-5',
        unitOfMeasure: 'pcs',
        hsnSacCode: '90183100',
      })
      .subscribe();
    const itemCreateReq = httpMock.expectOne(
      'https://gateway.example/api/inventory/items',
    );
    expect(itemCreateReq.request.method).toBe('POST');
    expect(itemCreateReq.request.body).toEqual({
      subCategoryId: 'sc1',
      name: '5ml Syringe',
      code: 'SYR-5',
      unitOfMeasure: 'pcs',
      hsnSacCode: '90183100',
    });
    itemCreateReq.flush({ id: 'i1' });

    service.updateItem('i1', { hsnSacCode: null, salePrice: 12 }).subscribe();
    const itemUpdateReq = httpMock.expectOne(
      'https://gateway.example/api/inventory/items/i1',
    );
    expect(itemUpdateReq.request.method).toBe('PATCH');
    expect(itemUpdateReq.request.body).toEqual({
      hsnSacCode: null,
      salePrice: 12,
    });
    itemUpdateReq.flush({ id: 'i1' });

    let vendors: unknown;
    service.listVendors().subscribe((res) => (vendors = res));
    const vendorReq = httpMock.expectOne(
      (r: HttpRequest<unknown>) =>
        r.url === 'https://gateway.example/api/inventory/vendors',
    );
    expect(vendorReq.request.params.get('limit')).toBe('100');
    vendorReq.flush({
      data: [{ id: 'v1' }],
      meta: { total: 1, page: 1, limit: 100, totalPages: 1 },
    });
    expect(vendors).toEqual([{ id: 'v1' }]);

    service.createVendor({ name: 'MedSupply' }).subscribe();
    httpMock
      .expectOne('https://gateway.example/api/inventory/vendors')
      .flush({ id: 'v1' });

    service.listLowStockItems().subscribe();
    httpMock
      .expectOne(
        'https://gateway.example/api/inventory/purchase-orders/stock-balances/low-stock',
      )
      .flush([]);
  });

  it('handles purchase order lifecycle endpoints', () => {
    service
      .listPurchaseOrders({ vendorId: 'v1', page: 1, limit: 20 })
      .subscribe();
    const listReq = httpMock.expectOne(
      (r: HttpRequest<unknown>) =>
        r.url === 'https://gateway.example/api/inventory/purchase-orders',
    );
    expect(listReq.request.params.get('vendorId')).toBe('v1');
    expect(listReq.request.params.get('page')).toBe('1');
    listReq.flush({
      data: [],
      meta: { total: 0, page: 1, limit: 20, totalPages: 0 },
    });

    service.getPurchaseOrder('po-1').subscribe();
    httpMock
      .expectOne('https://gateway.example/api/inventory/purchase-orders/po-1')
      .flush({ id: 'po-1', items: [] });

    service
      .createPurchaseOrder({
        vendorId: 'v1',
        items: [{ itemId: 'i1', orderedQuantity: 10, unitCost: 5 }],
      })
      .subscribe();
    const createReq = httpMock.expectOne(
      'https://gateway.example/api/inventory/purchase-orders',
    );
    expect(createReq.request.method).toBe('POST');
    createReq.flush({ id: 'po-1', items: [] });

    service.cancelPurchaseOrder('po-1', 'Duplicate').subscribe();
    const cancelReq = httpMock.expectOne(
      'https://gateway.example/api/inventory/purchase-orders/po-1/cancel',
    );
    expect(cancelReq.request.method).toBe('PATCH');
    expect(cancelReq.request.body).toEqual({ cancelReason: 'Duplicate' });
    cancelReq.flush({ id: 'po-1', status: 'Cancelled', items: [] });

    const grn = { batchNumber: 'B1', unitCost: 5, receivedQuantity: 10 };
    service.recordGoodsReceipt('poi-1', grn).subscribe();
    const grnReq = httpMock.expectOne(
      'https://gateway.example/api/inventory/purchase-orders/items/poi-1/goods-receipt',
    );
    expect(grnReq.request.method).toBe('POST');
    expect(grnReq.request.body).toEqual(grn);
    grnReq.flush({ id: 'poi-1' });
  });

  it('handles stock requisition lifecycle endpoints', () => {
    service
      .listRequisitions({ departmentId: 'd1', page: 2, limit: 10 })
      .subscribe();
    const listReq = httpMock.expectOne(
      (r: HttpRequest<unknown>) =>
        r.url === 'https://gateway.example/api/inventory/requisitions',
    );
    expect(listReq.request.params.get('departmentId')).toBe('d1');
    expect(listReq.request.params.get('page')).toBe('2');
    listReq.flush({
      data: [],
      meta: { total: 0, page: 2, limit: 10, totalPages: 0 },
    });

    service.getRequisition('req-1').subscribe();
    httpMock
      .expectOne('https://gateway.example/api/inventory/requisitions/req-1')
      .flush({ id: 'req-1', items: [] });

    service
      .createRequisition({
        departmentId: 'd1',
        items: [{ itemId: 'i1', requestedQuantity: 5 }],
      })
      .subscribe();
    const createReq = httpMock.expectOne(
      'https://gateway.example/api/inventory/requisitions',
    );
    expect(createReq.request.method).toBe('POST');
    createReq.flush({ id: 'req-1', items: [] });

    service.cancelRequisition('req-1', 'Not needed').subscribe();
    const cancelReq = httpMock.expectOne(
      'https://gateway.example/api/inventory/requisitions/req-1/cancel',
    );
    expect(cancelReq.request.method).toBe('PATCH');
    expect(cancelReq.request.body).toEqual({ cancelReason: 'Not needed' });
    cancelReq.flush({ id: 'req-1', status: 'Cancelled', items: [] });

    service.fulfillRequisitionItem('ri-1', { quantity: 5 }).subscribe();
    const fulfillReq = httpMock.expectOne(
      'https://gateway.example/api/inventory/requisitions/items/ri-1/fulfill',
    );
    expect(fulfillReq.request.method).toBe('POST');
    expect(fulfillReq.request.body).toEqual({ quantity: 5 });
    fulfillReq.flush({ id: 'ri-1' });
  });
});
