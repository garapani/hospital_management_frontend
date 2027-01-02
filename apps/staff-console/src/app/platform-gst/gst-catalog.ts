import { DecimalPipe, JsonPipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ApiError } from '@org/api-client';
import { AuthService, Permissions } from '@org/auth';
import { PlatformGstCatalogApiService } from './gst-catalog-api.service.js';
import {
  HsnSacCatalogEntry,
  HsnSacCatalogHistory,
  HsnSacCatalogVersion,
  HsnSacCategory,
} from './gst-catalog.model.js';
import { todayInIndia } from '../shared/india-date.util.js';

interface EntryFormState {
  code: string;
  description: string;
  category: HsnSacCategory;
  ratePercent: number;
  effectiveFrom: string;
}

interface VersionFormState {
  ratePercent: number;
  effectiveFrom: string;
}

function emptyEntryForm(): EntryFormState {
  return {
    code: '',
    description: '',
    category: 'SAC',
    ratePercent: 0,
    effectiveFrom: todayInIndia(),
  };
}

function emptyVersionForm(ratePercent = 0): VersionFormState {
  return {
    ratePercent,
    effectiveFrom: todayInIndia(),
  };
}

/**
 * Super Admin UI for the platform-global HSN/SAC template library. Templates are reference data
 * only: nothing here applies to a hospital's invoices until that hospital imports the code. Each
 * tenant's own catalog stays with Hospital Admin on the tenant Billing Settings screen (there is
 * deliberately no cross-tenant catalog UI).
 */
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
    TagModule,
  ],
  selector: 'hms-platform-gst-catalog',
  templateUrl: './gst-catalog.html',
})
export class PlatformGstCatalog {
  private readonly api = inject(PlatformGstCatalogApiService);
  private readonly messageService = inject(MessageService);
  private readonly confirmationService = inject(ConfirmationService);
  readonly auth = inject(AuthService);
  readonly canManage = this.auth.hasPermission(
    Permissions.BILLING_GST_CATALOG_MANAGE,
  );

  readonly categoryOptions: { label: string; value: HsnSacCategory }[] = [
    { label: 'SAC (Services)', value: 'SAC' },
    { label: 'HSN (Goods)', value: 'HSN' },
  ];

  readonly entries = signal<HsnSacCatalogEntry[]>([]);
  readonly loading = signal(false);
  readonly asOfDate = signal('');
  readonly togglingEntryId = signal<string | null>(null);

  // Add / Edit entry
  readonly showEntryModal = signal(false);
  readonly editingEntryId = signal<string | null>(null);
  readonly entryForm = signal<EntryFormState>(emptyEntryForm());
  readonly entrySaving = signal(false);
  readonly entryError = signal<string | null>(null);

  // Add / Edit rate version
  readonly showVersionModal = signal(false);
  readonly versionTargetId = signal<string | null>(null);
  readonly versionTargetCode = signal('');
  readonly editingVersionId = signal<string | null>(null);
  readonly versionForm = signal<VersionFormState>(emptyVersionForm());
  readonly versionSaving = signal(false);
  readonly versionError = signal<string | null>(null);

  // History (versions + audit trail)
  readonly showHistoryModal = signal(false);
  readonly historyTargetId = signal<string | null>(null);
  readonly history = signal<HsnSacCatalogHistory | null>(null);
  readonly historyLoading = signal(false);

  constructor() {
    this.loadCatalog();
  }

  loadCatalog(): void {
    this.loading.set(true);
    this.api.list(this.asOfDate() || undefined).subscribe({
      next: (entries) => {
        this.entries.set(entries);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Could not load the HSN/SAC catalog.',
        });
      },
    });
  }

  applyEffectiveOn(): void {
    this.loadCatalog();
  }

  resetEffectiveOn(): void {
    this.asOfDate.set('');
    this.loadCatalog();
  }

  openCreateEntryModal(): void {
    this.editingEntryId.set(null);
    this.entryForm.set(emptyEntryForm());
    this.entryError.set(null);
    this.showEntryModal.set(true);
  }

  openEditEntryModal(entry: HsnSacCatalogEntry): void {
    this.editingEntryId.set(entry.id);
    this.entryForm.set({
      code: entry.code,
      description: entry.description,
      category: entry.category,
      ratePercent: entry.effectiveRatePercent ?? 0,
      effectiveFrom: entry.effectiveFrom ?? todayInIndia(),
    });
    this.entryError.set(null);
    this.showEntryModal.set(true);
  }

  submitEntry(): void {
    const form = this.entryForm();
    const code = form.code.trim();
    const description = form.description.trim();
    const editingId = this.editingEntryId();
    if (
      !description ||
      (!editingId &&
        (!code ||
          !form.effectiveFrom ||
          form.ratePercent < 0 ||
          form.ratePercent > 100))
    ) {
      return;
    }

    this.entrySaving.set(true);
    this.entryError.set(null);

    // Editing an existing entry changes metadata only; rate changes are effective-dated
    // versions so historical rates stay immutable.
    const request$ = editingId
      ? this.api.update(editingId, { description, category: form.category })
      : this.api.create({
          code,
          description,
          category: form.category,
          ratePercent: form.ratePercent,
          effectiveFrom: form.effectiveFrom,
        });

    request$.subscribe({
      next: () => {
        this.entrySaving.set(false);
        this.showEntryModal.set(false);
        this.loadCatalog();
        this.messageService.add({
          severity: 'success',
          summary: editingId ? 'Catalog entry updated' : 'HSN/SAC code added',
          detail: code || description,
        });
      },
      error: (err: ApiError) => {
        this.entrySaving.set(false);
        this.entryError.set(err.message || 'Failed to save the catalog entry.');
      },
    });
  }

  toggleEntryActive(entry: HsnSacCatalogEntry): void {
    if (this.togglingEntryId() !== null) return;
    const doToggle = () => {
      this.togglingEntryId.set(entry.id);
      this.api.update(entry.id, { isActive: !entry.isActive }).subscribe({
        next: () => {
          this.togglingEntryId.set(null);
          this.loadCatalog();
          this.messageService.add({
            severity: 'success',
            summary: entry.isActive
              ? 'Catalog code deactivated'
              : 'Catalog code activated',
            detail: entry.code,
          });
        },
        error: (err: ApiError) => {
          this.togglingEntryId.set(null);
          this.messageService.add({
            severity: 'error',
            summary: 'Action failed',
            detail: err.message || 'Could not update the catalog entry.',
          });
        },
      });
    };

    if (!entry.isActive) {
      doToggle();
      return;
    }
    this.confirmationService.confirm({
      header: 'Deactivate HSN/SAC Code',
      message: `Deactivate "${entry.code}"? It will no longer be offered for import into tenant catalogs; hospitals that already imported it keep their own copy.`,
      icon: 'pi pi-exclamation-triangle',
      acceptButtonProps: { label: 'Deactivate', severity: 'danger' },
      rejectButtonProps: {
        label: 'Cancel',
        severity: 'secondary',
        outlined: true,
      },
      accept: doToggle,
    });
  }

  openAddVersionModal(entry: HsnSacCatalogEntry): void {
    this.versionTargetId.set(entry.id);
    this.versionTargetCode.set(entry.code);
    this.editingVersionId.set(null);
    this.versionForm.set(emptyVersionForm(entry.effectiveRatePercent ?? 0));
    this.versionError.set(null);
    this.showVersionModal.set(true);
  }

  openEditVersionModal(
    entry: HsnSacCatalogEntry,
    version: HsnSacCatalogVersion,
  ): void {
    this.versionTargetId.set(entry.id);
    this.versionTargetCode.set(entry.code);
    this.editingVersionId.set(version.id);
    this.versionForm.set({
      ratePercent: version.ratePercent,
      effectiveFrom: version.effectiveFrom,
    });
    this.versionError.set(null);
    this.showVersionModal.set(true);
  }

  submitVersion(): void {
    const targetId = this.versionTargetId();
    const form = this.versionForm();
    if (
      !targetId ||
      !form.effectiveFrom ||
      form.ratePercent < 0 ||
      form.ratePercent > 100
    ) {
      return;
    }

    this.versionSaving.set(true);
    this.versionError.set(null);
    const editingVersionId = this.editingVersionId();
    const request$ = editingVersionId
      ? this.api.updateVersion(targetId, editingVersionId, {
          ratePercent: form.ratePercent,
          effectiveFrom: form.effectiveFrom,
        })
      : this.api.addVersion(targetId, {
          ratePercent: form.ratePercent,
          effectiveFrom: form.effectiveFrom,
        });

    request$.subscribe({
      next: () => {
        this.versionSaving.set(false);
        this.showVersionModal.set(false);
        this.loadCatalog();
        if (this.showHistoryModal()) {
          this.loadHistory(targetId);
        }
        this.messageService.add({
          severity: 'success',
          summary: editingVersionId
            ? 'Rate version updated'
            : 'Rate version added',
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

  openHistoryModal(entry: HsnSacCatalogEntry): void {
    this.historyTargetId.set(entry.id);
    this.history.set(null);
    this.showHistoryModal.set(true);
    this.loadHistory(entry.id);
  }

  loadHistory(id: string): void {
    this.historyLoading.set(true);
    this.api.getHistory(id).subscribe({
      next: (history) => {
        this.history.set(history);
        this.historyLoading.set(false);
      },
      error: () => {
        this.historyLoading.set(false);
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Could not load the catalog history.',
        });
      },
    });
  }
}
