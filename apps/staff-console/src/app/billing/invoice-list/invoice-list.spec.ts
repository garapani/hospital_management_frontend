import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { Confirmation, ConfirmationService, MessageService } from 'primeng/api';
import { AuthService } from '@org/auth';
import { InvoiceList } from './invoice-list.js';
import { InvoicesApiService } from '../invoices-api.service.js';
import { DepositsApiService, Deposit } from '../deposits-api.service.js';
import { Invoice, InvoiceListResult } from '../invoice.model.js';
import { DirectoryResolverService } from '../../directory/directory-resolver.service.js';
import { PatientsApiService } from '../../patients/patients-api.service.js';

const directoryResolverProvider = {
  provide: DirectoryResolverService,
  useValue: { resolve: jest.fn().mockReturnValue(of(null)) } as unknown as DirectoryResolverService,
};

describe('InvoiceList', () => {
  function setup(options?: {
    canManage?: boolean;
    invoicesListMock?: jest.Mock;
    depositsListMock?: jest.Mock;
  }) {
    const canManage = options?.canManage ?? true;
    const result: InvoiceListResult = { data: [], meta: { total: 0, page: 1, limit: 20, totalPages: 0 } };
    const invoicesApi = {
      list: options?.invoicesListMock ?? jest.fn().mockReturnValue(of(result)),
      create: jest.fn().mockReturnValue(of({
        id: 'inv-new',
        patientId: 'p1',
        invoiceNumber: 2,
        createdAt: '2026-08-09T00:00:00Z',
        returns: [],
        payments: [],
      })),
      captureCharge: jest.fn().mockReturnValue(of({ captured: true })),
    } as unknown as InvoicesApiService;
    const depositsApi = {
      list: options?.depositsListMock ?? jest.fn().mockReturnValue(of({ data: [], meta: { total: 0, page: 1, limit: 20, totalPages: 0 } })),
      create: jest.fn().mockReturnValue(of({ id: 'dep-1', patientId: 'p1', amount: 1000, balance: 1000 })),
      refund: jest.fn().mockReturnValue(of({ id: 'dep-1', patientId: 'p1', amount: 1000, balance: 500 })),
    } as unknown as DepositsApiService;
    const patientsApi = {
      search: jest.fn().mockReturnValue(of({ data: [], meta: { total: 0, page: 1, limit: 10, totalPages: 0 } })),
    } as unknown as PatientsApiService;
    const messageService = { add: jest.fn() } as unknown as MessageService;
    const confirmationService = {
      confirm: jest.fn((c: Confirmation) => c.accept?.()),
    } as unknown as ConfirmationService;
    const auth = { hasPermission: () => canManage } as unknown as AuthService;

    TestBed.configureTestingModule({
      imports: [InvoiceList],
      providers: [
        provideRouter([]),
        { provide: InvoicesApiService, useValue: invoicesApi },
        { provide: DepositsApiService, useValue: depositsApi },
        { provide: PatientsApiService, useValue: patientsApi },
        { provide: MessageService, useValue: messageService },
        { provide: ConfirmationService, useValue: confirmationService },
        { provide: AuthService, useValue: auth },
        directoryResolverProvider,
      ],
    });

    const fixture = TestBed.createComponent(InvoiceList);
    return { fixture, invoicesApi, depositsApi, patientsApi, messageService, confirmationService };
  }

  it('loads page 1 of invoices and deposits exactly once on init', async () => {
    const { fixture, invoicesApi, depositsApi } = setup();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(invoicesApi.list).toHaveBeenCalledTimes(1);
    expect(invoicesApi.list).toHaveBeenCalledWith({ patientId: undefined, page: 1, limit: 20 });
    expect(depositsApi.list).toHaveBeenCalledTimes(1);
    expect(depositsApi.list).toHaveBeenCalledWith({ patientId: undefined, page: 1, limit: 20 });
  });

  it('clears the loading flag when the invoice request errors', async () => {
    const { fixture } = setup({
      invoicesListMock: jest.fn().mockReturnValue(throwError(() => new Error('boom'))),
    });

    fixture.detectChanges();
    await fixture.whenStable();

    expect(fixture.componentInstance.loading()).toBe(false);
  });

  it('computes page from a PrimeNG lazy-load event (0-indexed first + rows)', async () => {
    const { fixture, invoicesApi } = setup();
    fixture.detectChanges();
    await fixture.whenStable();
    invoicesApi.list = jest.fn().mockReturnValue(of({ data: [], meta: { total: 0, page: 3, limit: 20, totalPages: 0 } }));

    fixture.componentInstance.onLazyLoad({ first: 40, rows: 20 });

    expect(invoicesApi.list).toHaveBeenCalledWith({ patientId: undefined, page: 3, limit: 20 });
  });

  it('applying a patient filter reloads at page 1 with the filter applied', async () => {
    const { fixture, invoicesApi } = setup();
    fixture.detectChanges();
    await fixture.whenStable();
    invoicesApi.list = jest.fn().mockReturnValue(of({ data: [], meta: { total: 0, page: 1, limit: 20, totalPages: 0 } }));

    fixture.componentInstance.patientIdFilter.set('patient-1');
    fixture.componentInstance.applyPatientFilter();

    expect(invoicesApi.list).toHaveBeenCalledWith({ patientId: 'patient-1', page: 1, limit: 20 });
  });

  it('resets patient filter via resetPatientFilter()', async () => {
    const { fixture, invoicesApi } = setup();
    fixture.detectChanges();
    await fixture.whenStable();

    fixture.componentInstance.patientIdFilter.set('patient-1');
    fixture.componentInstance.applyPatientFilter();
    expect(invoicesApi.list).toHaveBeenCalledWith(
      expect.objectContaining({ patientId: 'patient-1', page: 1 }),
    );

    fixture.componentInstance.resetPatientFilter();
    expect(fixture.componentInstance.patientIdFilter()).toBe('');
    expect(invoicesApi.list).toHaveBeenCalledWith(
      expect.objectContaining({ patientId: undefined, page: 1 }),
    );
  });

  it('populates invoices and totalRecords from the response', async () => {
    const invoice: Invoice = {
      id: 'inv-1',
      patientId: 'patient-1',
      invoiceNumber: 1,
      financialYear: '2026-27',
      subtotal: 100,
      discountAmount: 0,
      taxableAmount: 100,
      taxAmount: 0,
      totalAmount: 100,
      paidAmount: 0,
      status: 'Unpaid',
      notes: null,
      createdBy: 'account-1',
      createdAt: '2026-08-09T00:00:00Z',
      updatedAt: '2026-08-09T00:00:00Z',
    };
    const result: InvoiceListResult = { data: [invoice], meta: { total: 1, page: 1, limit: 20, totalPages: 1 } };
    const { fixture } = setup({ invoicesListMock: jest.fn().mockReturnValue(of(result)) });

    fixture.detectChanges();
    await fixture.whenStable();

    expect(fixture.componentInstance.invoices()).toEqual([invoice]);
    expect(fixture.componentInstance.totalRecords()).toBe(1);
  });

  it('debounces and searches patients as the filter is typed', () => {
    jest.useFakeTimers();
    const { fixture, patientsApi } = setup();
    (patientsApi.search as jest.Mock).mockReturnValue(
      of({ data: [{ id: 'p1', firstName: 'John', lastName: 'Smith', patientNo: 'PAT-2' }], meta: { total: 1, page: 1, limit: 10, totalPages: 1 } }),
    );

    fixture.componentInstance.onPatientFilterSearch('jo');
    expect(patientsApi.search).not.toHaveBeenCalled();
    jest.advanceTimersByTime(300);

    expect(patientsApi.search).toHaveBeenCalledWith({ page: 1, limit: 10, q: 'jo' });
    expect(fixture.componentInstance.patientOptions()).toEqual([{ label: 'John Smith (PAT-2)', value: 'p1' }]);
    jest.useRealTimers();
  });

  it('creates an invoice manually and toasts success', async () => {
    const { fixture, invoicesApi, messageService } = setup();
    fixture.detectChanges();
    await fixture.whenStable();

    fixture.componentInstance.openCreateInvoiceModal();
    fixture.componentInstance.createInvoicePatientId.set('p1');
    fixture.componentInstance.createInvoiceNotes.set('OPD');
    fixture.componentInstance.updateInvoiceItem(0, { description: 'Consultation', quantity: 1, unitPrice: 500 });
    fixture.componentInstance.submitCreateInvoice();
    await fixture.whenStable();

    expect(invoicesApi.create).toHaveBeenCalledWith({
      patientId: 'p1',
      notes: 'OPD',
      items: [{ description: 'Consultation', quantity: 1, unitPrice: 500, discountAmount: undefined, taxPercent: undefined }],
    });
    expect(fixture.componentInstance.showCreateInvoiceModal()).toBe(false);
    expect(messageService.add).toHaveBeenCalledWith(expect.objectContaining({ severity: 'success', summary: 'Invoice created' }));
  });

  it('recovers a skipped charge and handles both captured and skipped responses', async () => {
    const { fixture, invoicesApi, messageService } = setup();
    fixture.detectChanges();
    await fixture.whenStable();

    fixture.componentInstance.openChargeCaptureModal();
    fixture.componentInstance.chargeCaptureOrderItemId.set('oi-1');
    fixture.componentInstance.submitChargeCapture();
    await fixture.whenStable();

    expect(invoicesApi.captureCharge).toHaveBeenCalledWith({ orderItemId: 'oi-1' });
    expect(messageService.add).toHaveBeenCalledWith(expect.objectContaining({ severity: 'success', summary: 'Charge captured' }));

    (invoicesApi.captureCharge as jest.Mock).mockReturnValue(of({ captured: false, reason: 'No price configured' }));
    fixture.componentInstance.openChargeCaptureModal();
    fixture.componentInstance.chargeCaptureOrderItemId.set('oi-2');
    fixture.componentInstance.submitChargeCapture();
    await fixture.whenStable();

    expect(messageService.add).toHaveBeenCalledWith(
      expect.objectContaining({ severity: 'warn', summary: 'Charge not captured', detail: 'No price configured' }),
    );
  });

  it('records a deposit and refunds it with confirmation', async () => {
    const { fixture, depositsApi, messageService, confirmationService } = setup();
    fixture.detectChanges();
    await fixture.whenStable();

    fixture.componentInstance.openCreateDepositModal();
    fixture.componentInstance.createDepositPatientId.set('p1');
    fixture.componentInstance.createDepositAmount.set(1000);
    fixture.componentInstance.createDepositNotes.set('Advance');
    fixture.componentInstance.submitCreateDeposit();
    await fixture.whenStable();

    expect(depositsApi.create).toHaveBeenCalledWith({ patientId: 'p1', amount: 1000, notes: 'Advance' });
    expect(messageService.add).toHaveBeenCalledWith(expect.objectContaining({ severity: 'success', summary: 'Deposit recorded' }));

    const deposit: Deposit = {
      id: 'dep-1',
      patientId: 'p1',
      amount: 1000,
      balance: 1000,
      receivedBy: 'u1',
      receivedAt: '2026-08-09T00:00:00Z',
      notes: 'Advance',
      refundedBy: null,
      refundedAt: null,
    };
    fixture.componentInstance.openRefundDepositModal(deposit);
    fixture.componentInstance.refundAmount.set(500);
    fixture.componentInstance.submitRefundDeposit();
    await fixture.whenStable();

    expect(confirmationService.confirm).toHaveBeenCalled();
    expect(depositsApi.refund).toHaveBeenCalledWith('dep-1', { amount: 500 });
    expect(messageService.add).toHaveBeenCalledWith(expect.objectContaining({ severity: 'success', summary: 'Deposit refunded' }));
  });

  it('hides mutating actions for a read-only user', async () => {
    const { fixture } = setup({ canManage: false });
    fixture.detectChanges();
    await fixture.whenStable();

    expect(fixture.componentInstance.canManage).toBe(false);
  });
});
