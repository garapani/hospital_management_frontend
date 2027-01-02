import { DecimalPipe, JsonPipe } from '@angular/common';
import {
  Component,
  WritableSignal,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Observable } from 'rxjs';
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
  GstSummaryReport,
  HsnSacCategory,
  HsnSacOverrideHistory,
  HsnSacOverrideVersion,
  HsnSacTemplateEntry,
  HsnSacTaxRate,
  UpdateBillingSettingsDto,
} from './billing-settings.model.js';
import { downloadBlob } from '../../shared/download-blob.util.js';
import { todayInIndia } from '../../shared/india-date.util.js';

interface RateFormState {
  code: string;
  description: string;
  ratePercent: number;
  category: HsnSacCategory;
  effectiveFrom: string;
}

interface VersionFormState {
  ratePercent: number;
  effectiveFrom: string;
}

function emptyRateForm(): RateFormState {
  return {
    code: '',
    description: '',
    ratePercent: 0,
    category: 'SAC',
    effectiveFrom: todayInIndia(),
  };
}

function emptyVersionForm(ratePercent = 0): VersionFormState {
  return {
    ratePercent,
    effectiveFrom: todayInIndia(),
  };
}

@Component({
  imports: [
    DecimalPipe,
    JsonPipe,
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
  // Billing settings edits (GSTIN, legal name, state code, default tax rate) stay gated by the
  // existing master-data.manage permission; billing.read opens the page read-only.
  readonly canManageSettings = this.auth.hasPermission(
    Permissions.MASTER_DATA_MANAGE,
  );
  // The tenant HSN/SAC catalog and template imports are admin configuration: counter staff with
  // billing.manage are read-only and never see Add/Edit/deactivate/import controls.
  readonly canManageOverrides = this.auth.hasPermission(
    Permissions.BILLING_GST_OVERRIDE_MANAGE,
  );

  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly settingsForm = signal<UpdateBillingSettingsDto>({
    gstin: '',
    stateCode: '',
    hospitalLegalName: '',
    defaultTaxPercent: 0,
  });

  // HSN/SAC catalog (tenant-owned; the only source used when invoicing)
  readonly categoryOptions: { label: string; value: HsnSacCategory }[] = [
    { label: 'SAC (Services)', value: 'SAC' },
    { label: 'HSN (Goods)', value: 'HSN' },
  ];
  readonly rates = signal<HsnSacTaxRate[]>([]);
  readonly ratesLoading = signal(false);
  readonly showRateModal = signal(false);
  readonly editingRateId = signal<string | null>(null);
  readonly rateForm = signal<RateFormState>(emptyRateForm());
  readonly rateSaving = signal(false);
  readonly rateError = signal<string | null>(null);
  readonly catalogCodes = computed(
    () => new Set(this.rates().map((rate) => rate.code)),
  );

  // Platform template library import (explicit copy into the tenant catalog)
  readonly showImportModal = signal(false);
  readonly templates = signal<HsnSacTemplateEntry[]>([]);
  readonly templatesLoading = signal(false);
  readonly selectedTemplateCodes = signal<string[]>([]);
  readonly importingTemplates = signal(false);
  readonly importError = signal<string | null>(null);

  // Effective-dated override versions
  readonly showVersionModal = signal(false);
  readonly versionTargetId = signal<string | null>(null);
  readonly versionTargetCode = signal('');
  readonly editingVersionId = signal<string | null>(null);
  readonly versionForm = signal<VersionFormState>(emptyVersionForm());
  readonly versionSaving = signal(false);
  readonly versionError = signal<string | null>(null);

  // Override history (versions + audit trail)
  readonly showHistoryModal = signal(false);
  readonly historyTargetId = signal<string | null>(null);
  readonly history = signal<HsnSacOverrideHistory | null>(null);
  readonly historyLoading = signal(false);

  // GST Summary Report
  readonly gstFrom = signal('');
  readonly gstTo = signal('');
  readonly gstSummary = signal<GstSummaryReport | null>(null);
  readonly gstLoading = signal(false);
  readonly exportingGstCsv = signal(false);
  readonly exportingGstExcel = signal(false);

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
          this.settingsForm.set({
            gstin: data.gstin,
            stateCode: data.stateCode,
            hospitalLegalName: data.hospitalLegalName,
            defaultTaxPercent: data.defaultTaxPercent ?? 0,
          });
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
    if (!this.canManageSettings) {
      return;
    }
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

  // --- HSN/SAC catalog (tenant-owned) ---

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
          detail: 'Could not load the HSN/SAC catalog.',
        });
      },
    });
  }

  openImportModal(): void {
    if (!this.canManageOverrides) {
      return;
    }
    this.selectedTemplateCodes.set([]);
    this.importError.set(null);
    this.templates.set([]);
    this.showImportModal.set(true);
    this.loadTemplates();
  }

  closeImportModal(): void {
    this.showImportModal.set(false);
    this.selectedTemplateCodes.set([]);
    this.importError.set(null);
  }

  loadTemplates(): void {
    this.templatesLoading.set(true);
    this.api.listHsnSacTemplates().subscribe({
      next: (templates) => {
        this.templates.set(templates);
        this.templatesLoading.set(false);
      },
      error: () => {
        this.templatesLoading.set(false);
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Could not load the HSN/SAC template library.',
        });
      },
    });
  }

  isTemplateSelected(code: string): boolean {
    return this.selectedTemplateCodes().includes(code);
  }

  toggleTemplate(code: string, checked: boolean): void {
    this.selectedTemplateCodes.update((codes) =>
      checked
        ? Array.from(new Set([...codes, code]))
        : codes.filter((selected) => selected !== code),
    );
  }

  submitTemplateImport(): void {
    if (!this.canManageOverrides) {
      return;
    }
    const codes = this.selectedTemplateCodes();
    if (codes.length === 0 || this.importingTemplates()) {
      return;
    }
    this.importingTemplates.set(true);
    this.importError.set(null);
    this.api.importHsnSacTemplates(codes).subscribe({
      next: (result) => {
        this.importingTemplates.set(false);
        this.showImportModal.set(false);
        this.selectedTemplateCodes.set([]);
        this.loadRates();
        if (result.imported.length > 0) {
          this.messageService.add({
            severity: 'success',
            summary: 'Templates imported',
            detail: `${result.imported.length} code(s) added to your HSN/SAC catalog.`,
          });
        }
        if (result.skipped.length > 0) {
          this.messageService.add({
            severity: 'info',
            summary: 'Some codes were skipped',
            detail: result.skipped
              .map((skip) => `${skip.code} (${skip.reason})`)
              .join(', '),
          });
        }
      },
      error: (err: ApiError) => {
        this.importingTemplates.set(false);
        this.importError.set(
          err.message || 'Failed to import the selected templates.',
        );
      },
    });
  }

  openCreateRateModal(): void {
    if (!this.canManageOverrides) {
      return;
    }
    this.editingRateId.set(null);
    this.rateForm.set(emptyRateForm());
    this.rateError.set(null);
    this.showRateModal.set(true);
  }

  openEditRateModal(rate: HsnSacTaxRate): void {
    if (!this.canManageOverrides) {
      return;
    }
    this.editingRateId.set(rate.id);
    this.rateForm.set({
      code: rate.code,
      description: rate.description,
      ratePercent: rate.ratePercent,
      category: rate.category,
      effectiveFrom: rate.effectiveFrom,
    });
    this.rateError.set(null);
    this.showRateModal.set(true);
  }

  submitRate(): void {
    if (!this.canManageOverrides) {
      return;
    }
    const form = this.rateForm();
    const code = form.code.trim();
    const description = form.description.trim();
    const editingId = this.editingRateId();
    if (
      !description ||
      form.ratePercent < 0 ||
      form.ratePercent > 100 ||
      (!editingId && (!code || !form.effectiveFrom))
    ) {
      return;
    }

    this.rateSaving.set(true);
    this.rateError.set(null);

    // Editing the entry only changes metadata — rate changes are effective-dated versions
    // (Add Version / History), because a past-dated rate is immutable history.
    const request$ = editingId
      ? this.api.updateHsnSacRate(editingId, {
          description,
          category: form.category,
        })
      : this.api.createHsnSacRate({
          code,
          description,
          ratePercent: form.ratePercent,
          category: form.category,
          effectiveFrom: form.effectiveFrom,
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
    if (!this.canManageOverrides) {
      return;
    }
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

  openAddVersionModal(rate: HsnSacTaxRate): void {
    if (!this.canManageOverrides) {
      return;
    }
    this.versionTargetId.set(rate.id);
    this.versionTargetCode.set(rate.code);
    this.editingVersionId.set(null);
    this.versionForm.set(emptyVersionForm(rate.ratePercent));
    this.versionError.set(null);
    this.showVersionModal.set(true);
  }

  openEditVersionModal(
    rate: HsnSacTaxRate,
    version: HsnSacOverrideVersion,
  ): void {
    if (!this.canManageOverrides) {
      return;
    }
    this.versionTargetId.set(rate.id);
    this.versionTargetCode.set(rate.code);
    this.editingVersionId.set(version.id);
    this.versionForm.set({
      ratePercent: version.ratePercent,
      effectiveFrom: version.effectiveFrom,
    });
    this.versionError.set(null);
    this.showVersionModal.set(true);
  }

  submitVersion(): void {
    if (!this.canManageOverrides) {
      return;
    }
    const targetId = this.versionTargetId();
    const form = this.versionForm();
    if (
      !targetId ||
      !form.effectiveFrom ||
      form.ratePercent === null ||
      form.ratePercent === undefined ||
      form.ratePercent < 0 ||
      form.ratePercent > 100
    ) {
      return;
    }

    this.versionSaving.set(true);
    this.versionError.set(null);
    const editingVersionId = this.editingVersionId();
    const request$ = editingVersionId
      ? this.api.updateHsnSacRateVersion(targetId, editingVersionId, {
          ratePercent: form.ratePercent,
          effectiveFrom: form.effectiveFrom,
        })
      : this.api.addHsnSacRateVersion(targetId, {
          ratePercent: form.ratePercent,
          effectiveFrom: form.effectiveFrom,
        });

    request$.subscribe({
      next: () => {
        this.versionSaving.set(false);
        this.showVersionModal.set(false);
        this.loadRates();
        if (this.showHistoryModal()) {
          this.loadHistory(targetId);
        }
        this.messageService.add({
          severity: 'success',
          summary: editingVersionId ? 'Version updated' : 'Version added',
          detail: `Effective ${form.effectiveFrom}`,
        });
      },
      error: (err: ApiError) => {
        this.versionSaving.set(false);
        this.versionError.set(
          err.message || 'Failed to save the rate version.',
        );
      },
    });
  }

  openHistoryModal(rate: HsnSacTaxRate): void {
    if (!this.canManageOverrides) {
      return;
    }
    this.historyTargetId.set(rate.id);
    this.history.set(null);
    this.showHistoryModal.set(true);
    this.loadHistory(rate.id);
  }

  loadHistory(id: string): void {
    this.historyLoading.set(true);
    this.api.getHsnSacRateHistory(id).subscribe({
      next: (history) => {
        this.history.set(history);
        this.historyLoading.set(false);
      },
      error: () => {
        this.historyLoading.set(false);
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Could not load the rate history.',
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

  exportGstCsv(): void {
    this.exportGstSummary(this.exportingGstCsv, 'gst-summary.csv', (params) =>
      this.api.exportGstSummaryCsv(params),
    );
  }

  exportGstExcel(): void {
    this.exportGstSummary(
      this.exportingGstExcel,
      'gst-summary.xlsx',
      (params) => this.api.exportGstSummaryExcel(params),
    );
  }

  private exportGstSummary(
    loading: WritableSignal<boolean>,
    filename: string,
    exportFn: (params: { from?: string; to?: string }) => Observable<Blob>,
  ): void {
    loading.set(true);
    exportFn({
      from: this.gstFrom() || undefined,
      to: this.gstTo() || undefined,
    }).subscribe({
      next: (blob) => {
        loading.set(false);
        downloadBlob(blob, filename);
      },
      error: () => {
        loading.set(false);
        this.messageService.add({
          severity: 'error',
          summary: 'Export failed',
          detail: 'Could not generate the GST summary export.',
        });
      },
    });
  }
}
