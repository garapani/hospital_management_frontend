import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { TableLazyLoadEvent, TableModule } from 'primeng/table';
import { SelectModule } from 'primeng/select';
import { ButtonModule } from 'primeng/button';
import { TagModule } from 'primeng/tag';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { InputNumberModule } from 'primeng/inputnumber';
import { TabsModule } from 'primeng/tabs';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ApiError } from '@org/api-client';
import { AuthService } from '@org/auth';
import { InvoicesApiService } from '../invoices-api.service.js';
import { DepositsApiService, Deposit } from '../deposits-api.service.js';
import {
  CreateInvoiceItemDto,
  Invoice,
  invoiceReference,
  statusSeverity,
} from '../invoice.model.js';
import { EntityName } from '../../directory/entity-name.js';
import { PatientsApiService } from '../../patients/patients-api.service.js';

const DEFAULT_PAGE_SIZE = 20;
const PATIENT_SEARCH_DEBOUNCE_MS = 300;

function patientLabel(p: { firstName: string; lastName: string; patientNo: string }): string {
  return `${p.firstName} ${p.lastName} (${p.patientNo})`;
}

function emptyInvoiceItem(): CreateInvoiceItemDto {
  return { description: '', quantity: 1, unitPrice: 0, discountAmount: 0, taxPercent: 0 };
}

@Component({
  imports: [
    DecimalPipe,
    DatePipe,
    FormsModule,
    RouterModule,
    TableModule,
    SelectModule,
    ButtonModule,
    TagModule,
    DialogModule,
    InputTextModule,
    InputNumberModule,
    TabsModule,
    EntityName,
  ],
  selector: 'hms-invoice-list',
  templateUrl: './invoice-list.html',
})
export class InvoiceList {
  private readonly invoicesApi = inject(InvoicesApiService);
  private readonly depositsApi = inject(DepositsApiService);
  private readonly patientsApi = inject(PatientsApiService);
  private readonly messageService = inject(MessageService);
  private readonly confirmationService = inject(ConfirmationService);
  readonly auth = inject(AuthService);
  readonly canManage = this.auth.hasPermission('billing.manage');

  // --- Invoices ---
  readonly invoices = signal<Invoice[]>([]);
  readonly totalRecords = signal(0);
  readonly loading = signal(false);
  readonly patientIdFilter = signal('');
  readonly pageSize = signal(DEFAULT_PAGE_SIZE);
  readonly firstRecord = signal(0);

  // --- Patient search (shared across filter & dialogs) ---
  readonly patientOptions = signal<{ label: string; value: string }[]>([]);
  readonly patientSearching = signal(false);
  private patientSearchTimer?: ReturnType<typeof setTimeout>;

  // --- Create Invoice dialog ---
  readonly showCreateInvoiceModal = signal(false);
  readonly createInvoicePatientId = signal('');
  readonly createInvoiceNotes = signal('');
  readonly createInvoiceItems = signal<CreateInvoiceItemDto[]>([emptyInvoiceItem()]);
  readonly createInvoiceSaving = signal(false);
  readonly createInvoiceError = signal<string | null>(null);

  // --- Charge Capture Recovery dialog ---
  readonly showChargeCaptureModal = signal(false);
  readonly chargeCaptureOrderItemId = signal('');
  readonly chargeCaptureSaving = signal(false);
  readonly chargeCaptureError = signal<string | null>(null);

  // --- Deposits ---
  readonly deposits = signal<Deposit[]>([]);
  readonly depositsTotalRecords = signal(0);
  readonly depositsLoading = signal(false);
  readonly depositsPatientIdFilter = signal('');
  readonly depositsPageSize = signal(DEFAULT_PAGE_SIZE);
  readonly depositsFirstRecord = signal(0);

  // --- Create Deposit dialog ---
  readonly showCreateDepositModal = signal(false);
  readonly createDepositPatientId = signal('');
  readonly createDepositAmount = signal<number | null>(null);
  readonly createDepositNotes = signal('');
  readonly createDepositSaving = signal(false);
  readonly createDepositError = signal<string | null>(null);

  // --- Refund Deposit dialog ---
  readonly showRefundDepositModal = signal(false);
  readonly refundTarget = signal<Deposit | null>(null);
  readonly refundAmount = signal<number | null>(null);
  readonly refundSaving = signal(false);
  readonly refundError = signal<string | null>(null);

  readonly reference = invoiceReference;
  readonly statusSeverity = statusSeverity;

  constructor() {
    this.load(1, this.pageSize());
    this.loadDeposits(1, this.depositsPageSize());
  }

  onLazyLoad(event: TableLazyLoadEvent): void {
    const rows = event.rows ?? this.pageSize();
    const page = Math.floor((event.first ?? 0) / rows) + 1;
    this.load(page, rows);
  }

  applyPatientFilter(): void {
    this.load(1, this.pageSize());
  }

  resetPatientFilter(): void {
    this.patientIdFilter.set('');
    this.applyPatientFilter();
  }

  onPatientFilterSearch(query: string): void {
    clearTimeout(this.patientSearchTimer);
    const q = query.trim();
    if (q.length < 2) {
      this.patientOptions.set([]);
      return;
    }
    this.patientSearchTimer = setTimeout(() => {
      this.patientSearching.set(true);
      this.patientsApi.search({ page: 1, limit: 10, q }).subscribe({
        next: (res) => {
          this.patientOptions.set(res.data.map((p) => ({ label: patientLabel(p), value: p.id })));
          this.patientSearching.set(false);
        },
        error: () => this.patientSearching.set(false),
      });
    }, PATIENT_SEARCH_DEBOUNCE_MS);
  }

  private load(page: number, limit: number): void {
    this.loading.set(true);
    this.firstRecord.set((page - 1) * limit);
    this.invoicesApi.list({ patientId: this.patientIdFilter() || undefined, page, limit }).subscribe({
      next: (result) => {
        this.invoices.set(result.data);
        this.totalRecords.set(result.meta.total);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.messageService.add({ severity: 'error', summary: 'Error', detail: 'Could not load invoices.' });
      },
    });
  }

  // --- Create Invoice ---

  openCreateInvoiceModal(): void {
    this.createInvoicePatientId.set('');
    this.createInvoiceNotes.set('');
    this.createInvoiceItems.set([emptyInvoiceItem()]);
    this.createInvoiceError.set(null);
    this.showCreateInvoiceModal.set(true);
  }

  addInvoiceItem(): void {
    this.createInvoiceItems.set([...this.createInvoiceItems(), emptyInvoiceItem()]);
  }

  removeInvoiceItem(index: number): void {
    const items = this.createInvoiceItems();
    if (items.length <= 1) return;
    this.createInvoiceItems.set(items.filter((_, i) => i !== index));
  }

  updateInvoiceItem(index: number, patch: Partial<CreateInvoiceItemDto>): void {
    this.createInvoiceItems.set(
      this.createInvoiceItems().map((item, i) => (i === index ? { ...item, ...patch } : item)),
    );
  }

  get canSubmitInvoice(): boolean {
    const items = this.createInvoiceItems();
    return (
      Boolean(this.createInvoicePatientId()) &&
      items.length > 0 &&
      items.every((item) => item.description.trim().length > 0 && item.unitPrice >= 0)
    );
  }

  submitCreateInvoice(): void {
    if (!this.canSubmitInvoice) return;
    this.createInvoiceSaving.set(true);
    this.createInvoiceError.set(null);
    const notes = this.createInvoiceNotes().trim();
    this.invoicesApi
      .create({
        patientId: this.createInvoicePatientId(),
        notes: notes || undefined,
        items: this.createInvoiceItems().map((item) => ({
          description: item.description.trim(),
          quantity: item.quantity ?? 1,
          unitPrice: item.unitPrice,
          discountAmount: item.discountAmount || undefined,
          taxPercent: item.taxPercent || undefined,
        })),
      })
      .subscribe({
        next: (created) => {
          this.createInvoiceSaving.set(false);
          this.showCreateInvoiceModal.set(false);
          this.load(1, this.pageSize());
          this.messageService.add({
            severity: 'success',
            summary: 'Invoice created',
            detail: invoiceReference(created),
          });
        },
        error: (err: ApiError) => {
          this.createInvoiceSaving.set(false);
          this.createInvoiceError.set(err.message || 'Failed to create invoice.');
        },
      });
  }

  // --- Charge Capture Recovery ---

  openChargeCaptureModal(): void {
    this.chargeCaptureOrderItemId.set('');
    this.chargeCaptureError.set(null);
    this.showChargeCaptureModal.set(true);
  }

  submitChargeCapture(): void {
    const orderItemId = this.chargeCaptureOrderItemId().trim();
    if (!orderItemId) return;
    this.chargeCaptureSaving.set(true);
    this.chargeCaptureError.set(null);
    this.invoicesApi.captureCharge({ orderItemId }).subscribe({
      next: (result) => {
        this.chargeCaptureSaving.set(false);
        this.showChargeCaptureModal.set(false);
        if (result.captured) {
          this.load(1, this.pageSize());
          this.messageService.add({
            severity: 'success',
            summary: 'Charge captured',
            detail: `Order item ${orderItemId} was captured into an invoice.`,
          });
        } else {
          this.messageService.add({
            severity: 'warn',
            summary: 'Charge not captured',
            detail: result.reason || 'Order item was skipped.',
          });
        }
      },
      error: (err: ApiError) => {
        this.chargeCaptureSaving.set(false);
        this.chargeCaptureError.set(err.message || 'Failed to re-run charge capture.');
      },
    });
  }

  // --- Deposits ---

  onDepositsLazyLoad(event: TableLazyLoadEvent): void {
    const rows = event.rows ?? this.depositsPageSize();
    const page = Math.floor((event.first ?? 0) / rows) + 1;
    this.loadDeposits(page, rows);
  }

  applyDepositsPatientFilter(): void {
    this.loadDeposits(1, this.depositsPageSize());
  }

  resetDepositsPatientFilter(): void {
    this.depositsPatientIdFilter.set('');
    this.loadDeposits(1, this.depositsPageSize());
  }

  loadDeposits(page: number, limit: number): void {
    this.depositsLoading.set(true);
    this.depositsFirstRecord.set((page - 1) * limit);
    this.depositsApi
      .list({ patientId: this.depositsPatientIdFilter() || undefined, page, limit })
      .subscribe({
        next: (result) => {
          this.deposits.set(result.data);
          this.depositsTotalRecords.set(result.meta.total);
          this.depositsLoading.set(false);
        },
        error: () => {
          this.depositsLoading.set(false);
          this.messageService.add({ severity: 'error', summary: 'Error', detail: 'Could not load deposits.' });
        },
      });
  }

  openCreateDepositModal(): void {
    this.createDepositPatientId.set('');
    this.createDepositAmount.set(null);
    this.createDepositNotes.set('');
    this.createDepositError.set(null);
    this.showCreateDepositModal.set(true);
  }

  submitCreateDeposit(): void {
    const patientId = this.createDepositPatientId();
    const amount = this.createDepositAmount();
    if (!patientId || !amount || amount <= 0) return;
    this.createDepositSaving.set(true);
    this.createDepositError.set(null);
    const notes = this.createDepositNotes().trim();
    this.depositsApi.create({ patientId, amount, notes: notes || undefined }).subscribe({
      next: () => {
        this.createDepositSaving.set(false);
        this.showCreateDepositModal.set(false);
        this.loadDeposits(1, this.depositsPageSize());
        this.messageService.add({
          severity: 'success',
          summary: 'Deposit recorded',
          detail: `Recorded deposit of ${amount.toFixed(2)}.`,
        });
      },
      error: (err: ApiError) => {
        this.createDepositSaving.set(false);
        this.createDepositError.set(err.message || 'Failed to record deposit.');
      },
    });
  }

  openRefundDepositModal(deposit: Deposit): void {
    this.refundTarget.set(deposit);
    this.refundAmount.set(deposit.balance);
    this.refundError.set(null);
    this.showRefundDepositModal.set(true);
  }

  submitRefundDeposit(): void {
    const target = this.refundTarget();
    const amount = this.refundAmount();
    if (!target || !amount || amount <= 0 || amount > target.balance) return;

    this.confirmationService.confirm({
      header: 'Confirm Deposit Refund',
      message: `Refund ${amount.toFixed(2)} from this deposit (current balance ${target.balance.toFixed(2)})?`,
      icon: 'pi pi-exclamation-triangle',
      acceptButtonProps: { label: 'Refund', severity: 'danger' },
      rejectButtonProps: { label: 'Cancel', severity: 'secondary', outlined: true },
      accept: () => {
        this.refundSaving.set(true);
        this.refundError.set(null);
        this.depositsApi.refund(target.id, { amount }).subscribe({
          next: () => {
            this.refundSaving.set(false);
            this.showRefundDepositModal.set(false);
            this.loadDeposits(1, this.depositsPageSize());
            this.messageService.add({
              severity: 'success',
              summary: 'Deposit refunded',
              detail: `Refunded ${amount.toFixed(2)}.`,
            });
          },
          error: (err: ApiError) => {
            this.refundSaving.set(false);
            this.refundError.set(err.message || 'Failed to refund deposit.');
          },
        });
      },
    });
  }
}
