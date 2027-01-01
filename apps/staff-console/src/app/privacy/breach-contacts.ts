import { CommonModule } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { MessageService } from 'primeng/api';
import { ApiError } from '@org/api-client';
import { AuthService, Permissions } from '@org/auth';
import { PrivacyApiService } from './privacy-api.service.js';
import {
  BreachContact,
  BreachContactDraft,
  BreachContactRole,
  MAX_BREACH_CONTACT_EMAIL_LENGTH,
  MAX_BREACH_CONTACT_NAME_LENGTH,
  MAX_BREACH_CONTACT_PHONE_LENGTH,
  breachContactRoleLabel,
  prepareBreachContactPayload,
} from './privacy.model.js';

/**
 * Named DPDP breach contact configuration (Phase 8.6): Incident Commander, DPO, and Legal.
 * Reads require privacy.read; edits require privacy.manage. One current contact per role; no
 * delete action exists (updates supersede and remain in the audit trail).
 */
@Component({
  imports: [
    CommonModule,
    FormsModule,
    ButtonModule,
    DialogModule,
    InputTextModule,
    TableModule,
    TagModule,
  ],
  selector: 'hms-breach-contacts',
  templateUrl: './breach-contacts.html',
})
export class BreachContacts {
  private readonly api = inject(PrivacyApiService);
  private readonly messageService = inject(MessageService);
  readonly auth = inject(AuthService);
  readonly canManage = this.auth.hasPermission(Permissions.PRIVACY_MANAGE);

  readonly roleLabel = breachContactRoleLabel;
  readonly maxNameLength = MAX_BREACH_CONTACT_NAME_LENGTH;
  readonly maxEmailLength = MAX_BREACH_CONTACT_EMAIL_LENGTH;
  readonly maxPhoneLength = MAX_BREACH_CONTACT_PHONE_LENGTH;

  readonly contacts = signal<BreachContact[]>([]);
  readonly loading = signal(false);

  readonly showEditModal = signal(false);
  readonly editingRole = signal<BreachContactRole | null>(null);
  readonly editForm = signal<BreachContactDraft>({
    name: '',
    email: '',
    phone: '',
  });
  readonly editSaving = signal(false);
  readonly editError = signal<string | null>(null);

  constructor() {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.api.listBreachContacts().subscribe({
      next: (result) => {
        this.contacts.set(result.contacts);
        this.loading.set(false);
      },
      error: (err: ApiError) => {
        this.loading.set(false);
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: err.message || 'Could not load breach contacts.',
        });
      },
    });
  }

  openEdit(contact: BreachContact): void {
    this.editingRole.set(contact.role);
    this.editForm.set({
      name: contact.name ?? '',
      email: contact.email ?? '',
      phone: contact.phone ?? '',
    });
    this.editError.set(null);
    this.showEditModal.set(true);
  }

  closeEdit(): void {
    if (this.editSaving()) return;
    this.showEditModal.set(false);
  }

  submitEdit(): void {
    const role = this.editingRole();
    if (!role || this.editSaving()) return;

    const { dto, error } = prepareBreachContactPayload(this.editForm());
    if (!dto) {
      this.editError.set(error);
      return;
    }

    this.editSaving.set(true);
    this.editError.set(null);
    this.api.upsertBreachContact(role, dto).subscribe({
      next: (updated) => {
        this.editSaving.set(false);
        this.contacts.update((rows) =>
          rows.map((row) => (row.role === updated.role ? updated : row)),
        );
        this.showEditModal.set(false);
        this.messageService.add({
          severity: 'success',
          summary: 'Breach contact saved',
          detail: `${breachContactRoleLabel(updated.role)} contact updated.`,
        });
      },
      error: (err: ApiError) => {
        this.editSaving.set(false);
        this.editError.set(err.message || 'Failed to save the breach contact.');
      },
    });
  }
}
