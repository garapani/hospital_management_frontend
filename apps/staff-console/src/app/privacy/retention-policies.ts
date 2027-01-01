import { CommonModule } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { InputNumberModule } from 'primeng/inputnumber';
import { TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { TextareaModule } from 'primeng/textarea';
import { MessageService } from 'primeng/api';
import { ApiError } from '@org/api-client';
import { AuthService, Permissions } from '@org/auth';
import { PrivacyApiService } from './privacy-api.service.js';
import {
  MAX_RETENTION_DAYS,
  MAX_RETENTION_NOTES_LENGTH,
  RetentionCategory,
  RetentionEvaluationResponse,
  RetentionPolicy,
  RetentionPolicyDraft,
  prepareRetentionPolicyPayload,
} from './privacy.model.js';

/**
 * Tenant-level DPDP retention-policy configuration (Phase 8.6). Reads require privacy.read;
 * editing and the dry-run evaluation require privacy.manage. Evaluation is strictly dry-run:
 * this screen offers no deletion or enforcement action, and the backend response reports
 * deletionsPerformed = 0.
 */
@Component({
  imports: [
    CommonModule,
    FormsModule,
    ButtonModule,
    DialogModule,
    InputNumberModule,
    TableModule,
    TagModule,
    TextareaModule,
  ],
  selector: 'hms-retention-policies',
  templateUrl: './retention-policies.html',
})
export class RetentionPolicies {
  private readonly api = inject(PrivacyApiService);
  private readonly messageService = inject(MessageService);
  readonly auth = inject(AuthService);
  readonly canManage = this.auth.hasPermission(Permissions.PRIVACY_MANAGE);

  readonly maxRetentionDays = MAX_RETENTION_DAYS;
  readonly maxNotesLength = MAX_RETENTION_NOTES_LENGTH;

  readonly policies = signal<RetentionPolicy[]>([]);
  readonly loading = signal(false);

  // Edit policy modal
  readonly showEditModal = signal(false);
  readonly editingCategory = signal<RetentionCategory | null>(null);
  readonly editForm = signal<RetentionPolicyDraft>({
    enabled: false,
    retentionDays: null,
    notes: '',
  });
  readonly editSaving = signal(false);
  readonly editError = signal<string | null>(null);

  // Dry-run evaluation
  readonly evaluating = signal(false);
  readonly evaluation = signal<RetentionEvaluationResponse | null>(null);
  readonly evaluationError = signal<string | null>(null);

  constructor() {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.api.listRetentionPolicies().subscribe({
      next: (result) => {
        this.policies.set(result.categories);
        this.loading.set(false);
      },
      error: (err: ApiError) => {
        this.loading.set(false);
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: err.message || 'Could not load retention policies.',
        });
      },
    });
  }

  policyStatusLabel(policy: RetentionPolicy): string {
    if (!policy.configured) return 'Not configured';
    return policy.enabled ? 'Enabled' : 'Disabled';
  }

  policyStatusSeverity(
    policy: RetentionPolicy,
  ): 'success' | 'secondary' | 'info' {
    if (!policy.configured) return 'info';
    return policy.enabled ? 'success' : 'secondary';
  }

  openEdit(policy: RetentionPolicy): void {
    this.editingCategory.set(policy.category);
    this.editForm.set({
      enabled: policy.enabled,
      retentionDays: policy.retentionDays,
      notes: policy.notes ?? '',
    });
    this.editError.set(null);
    this.showEditModal.set(true);
  }

  setEditRetentionDays(value: number | null | undefined): void {
    this.editForm.update((form) => ({
      ...form,
      retentionDays: value ?? null,
    }));
  }

  closeEdit(): void {
    if (this.editSaving()) return;
    this.showEditModal.set(false);
  }

  submitEdit(): void {
    const category = this.editingCategory();
    if (!category || this.editSaving()) return;

    const { dto, error } = prepareRetentionPolicyPayload(this.editForm());
    if (!dto) {
      this.editError.set(error);
      return;
    }

    this.editSaving.set(true);
    this.editError.set(null);
    this.api.upsertRetentionPolicy(category, dto).subscribe({
      next: (updated) => {
        this.editSaving.set(false);
        this.policies.update((rows) =>
          rows.map((row) =>
            row.category === updated.category ? updated : row,
          ),
        );
        this.showEditModal.set(false);
        this.messageService.add({
          severity: 'success',
          summary: 'Retention policy saved',
          detail: `${updated.category} retention is now ${updated.enabled ? 'enabled' : 'disabled'}.`,
        });
      },
      error: (err: ApiError) => {
        this.editSaving.set(false);
        this.editError.set(
          err.message || 'Failed to save the retention policy.',
        );
      },
    });
  }

  evaluate(): void {
    if (this.evaluating()) return;
    this.evaluating.set(true);
    this.evaluationError.set(null);
    this.api.evaluateRetentionPolicies().subscribe({
      next: (result) => {
        this.evaluating.set(false);
        this.evaluation.set(result);
        const evaluatedCount = result.policies.filter(
          (item) => item.evaluated,
        ).length;
        this.messageService.add({
          severity: 'success',
          summary: 'Dry-run evaluation complete',
          detail: `${evaluatedCount} enabled ${
            evaluatedCount === 1 ? 'category was' : 'categories were'
          } evaluated. No records were deleted.`,
        });
      },
      error: (err: ApiError) => {
        this.evaluating.set(false);
        this.evaluationError.set(
          err.message || 'Failed to run the retention dry-run evaluation.',
        );
      },
    });
  }
}
