import { DecimalPipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { TableModule } from 'primeng/table';
import { TabsModule } from 'primeng/tabs';
import { TagModule } from 'primeng/tag';
import { MessageService } from 'primeng/api';
import { ApiError } from '@org/api-client';
import { AuthService, Permissions } from '@org/auth';
import { BillingSettingsApiService } from './billing-settings-api.service.js';
import {
  BillingSettings,
  CreateHsnSacTaxRateDto,
  GstSummaryReport,
  HsnSacCategory,
  HsnSacTaxRate,
} from './billing-settings.model.js';

const EMPTY_RATE_FORM: CreateHsnSacTaxRateDto = {
  code: '',
  description: '',
  ratePercent: 0,
  category: 'SAC',
};

@Component({
  imports: [
    DecimalPipe,
    FormsModule,
    ButtonModule,
    DialogModule,
    InputNumberModule,
    InputTextModule,
    SelectModule,
    TableModule,
    TabsModule,
    TagModule,
  ],
  selector: 'hms-billing-settings',
  templateUrl: './billing-settings.html',
})
export class BillingSettingsComponent {
  private readonly api = inject(BillingSettingsApiService);
  private readonly messageService = inject(MessageService);
  readonly auth = inject(AuthService);

  readonly canReadBilling = this.auth.hasPermission(Permissions.BILLING_READ);
  readonly canManageBilling = this.auth.hasPermission(Permissions.BILLING_MANAGE);

  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly settingsForm = signal<BillingSettings>({
    gstin: '',
    stateCode: '',
    hospitalLegalName: '',
  });

  // HSN/SAC GST Rates
  readonly categoryOptions: { label: string; value: HsnSacCategory }[] = [
    { label: 'SAC (Services)', value: 'SAC' },
    { label: 'HSN (Goods)', value: 'HSN' },
  ];
  readonly rates = signal<HsnSacTaxRate[]>([]);
  readonly ratesLoading = signal(false);
  readonly showRateModal = signal(false);
  readonly editingRateId = signal<string | null>(null);
  readonly rateForm = signal<CreateHsnSacTaxRateDto>({ ...EMPTY_RATE_FORM });
  readonly rateSaving = signal(false);
  readonly rateError = signal<string | null>(null);

  // GST Summary Report
  readonly gstFrom = signal('');
  readonly gstTo = signal('');
  readonly gstSummary = signal<GstSummaryReport | null>(null);
  readonly gstLoading = signal(false);

  constructor() {
    this.load();
    if (this.canReadBilling) {
      this.loadRates();
      this.loadGstSummary();
    }
  }

  load(): void {
    this.loading.set(true);
    this.api.getSettings().subscribe({
      next: (data) => {
        if (data) {
          this.settingsForm.set(data);
        }
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Could not load billing settings.',
        });
      },
    });
  }

  save(): void {
    this.saving.set(true);
    this.api.updateSettings(this.settingsForm()).subscribe({
      next: () => {
        this.saving.set(false);
        this.messageService.add({
          severity: 'success',
          summary: 'Settings saved',
          detail: 'Billing settings updated successfully.',
        });
      },
      error: () => {
        this.saving.set(false);
        this.messageService.add({
          severity: 'error',
          summary: 'Save failed',
          detail: 'Failed to update billing settings.',
        });
      },
    });
  }

  // --- HSN/SAC GST Rates ---

  loadRates(): void {
    this.ratesLoading.set(true);
    this.api.listHsnSacRates().subscribe({
      next: (data) => {
        this.rates.set(data);
        this.ratesLoading.set(false);
      },
      error: () => {
        this.ratesLoading.set(false);
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Could not load HSN/SAC GST rates.',
        });
      },
    });
  }

  openCreateRateModal(): void {
    this.editingRateId.set(null);
    this.rateForm.set({ ...EMPTY_RATE_FORM });
    this.rateError.set(null);
    this.showRateModal.set(true);
  }

  openEditRateModal(rate: HsnSacTaxRate): void {
    this.editingRateId.set(rate.id);
    this.rateForm.set({
      code: rate.code,
      description: rate.description,
      ratePercent: rate.ratePercent,
      category: rate.category,
    });
    this.rateError.set(null);
    this.showRateModal.set(true);
  }

  submitRate(): void {
    const form = this.rateForm();
    const code = form.code.trim();
    const description = form.description.trim();
    const editingId = this.editingRateId();
    if ((!editingId && !code) || !description || form.ratePercent < 0 || form.ratePercent > 100) {
      return;
    }

    this.rateSaving.set(true);
    this.rateError.set(null);

    const request$ = editingId
      ? this.api.updateHsnSacRate(editingId, {
          description,
          ratePercent: form.ratePercent,
          category: form.category,
        })
      : this.api.createHsnSacRate({
          code,
          description,
          ratePercent: form.ratePercent,
          category: form.category,
        });

    request$.subscribe({
      next: () => {
        this.rateSaving.set(false);
        this.showRateModal.set(false);
        this.loadRates();
        this.messageService.add({
          severity: 'success',
          summary: editingId ? 'Rate updated' : 'Rate added',
          detail: code || description,
        });
      },
      error: (err: ApiError) => {
        this.rateSaving.set(false);
        this.rateError.set(err.message || 'Failed to save HSN/SAC rate.');
      },
    });
  }

  toggleRateActive(rate: HsnSacTaxRate): void {
    this.api.updateHsnSacRate(rate.id, { isActive: !rate.isActive }).subscribe({
      next: () => {
        this.loadRates();
        this.messageService.add({
          severity: 'success',
          summary: rate.isActive ? 'Rate deactivated' : 'Rate activated',
          detail: rate.code,
        });
      },
      error: (err: ApiError) => {
        this.messageService.add({
          severity: 'error',
          summary: 'Action failed',
          detail: err.message || 'Could not update rate status.',
        });
      },
    });
  }

  // --- GST Summary ---

  loadGstSummary(): void {
    this.gstLoading.set(true);
    this.api
      .getGstSummary({
        from: this.gstFrom() || undefined,
        to: this.gstTo() || undefined,
      })
      .subscribe({
        next: (report) => {
          this.gstSummary.set(report);
          this.gstLoading.set(false);
        },
        error: () => {
          this.gstLoading.set(false);
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: 'Could not load GST summary report.',
          });
        },
      });
  }

  resetGstFilters(): void {
    this.gstFrom.set('');
    this.gstTo.set('');
    this.loadGstSummary();
  }
}
