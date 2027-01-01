import { CommonModule } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { TableLazyLoadEvent, TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { TextareaModule } from 'primeng/textarea';
import { MessageService } from 'primeng/api';
import { ApiError } from '@org/api-client';
import { AuthService, Permissions } from '@org/auth';
import { EntityName } from '../directory/entity-name.js';
import {
  Patient,
  PatientsApiService,
} from '../patients/patients-api.service.js';
import { PrivacyApiService } from './privacy-api.service.js';
import {
  CreateGrievanceDto,
  GRIEVANCE_STATUS_OPTIONS,
  Grievance,
  GrievanceStatus,
  ListGrievancesParams,
  UpdateGrievanceDto,
  grievanceNextStatuses,
  privacyStatusLabel,
  privacyStatusSeverity,
  statusRequiresResolution,
} from './privacy.model.js';

const DEFAULT_PAGE_SIZE = 20;

function emptyCreateForm(): CreateGrievanceDto {
  return {
    patientId: '',
    subject: '',
    description: '',
    requesterName: '',
    requesterRelationship: '',
    requesterContact: '',
  };
}

interface DetailFormState {
  status: GrievanceStatus | null;
  resolution: string;
}

@Component({
  imports: [
    CommonModule,
    FormsModule,
    ButtonModule,
    DialogModule,
    InputTextModule,
    SelectModule,
    TableModule,
    TagModule,
    TextareaModule,
    EntityName,
  ],
  selector: 'hms-grievances-list',
  templateUrl: './grievances-list.html',
})
export class GrievancesList {
  private readonly api = inject(PrivacyApiService);
  private readonly patientsApi = inject(PatientsApiService);
  private readonly messageService = inject(MessageService);
  readonly auth = inject(AuthService);
  readonly canManage = this.auth.hasPermission(Permissions.PRIVACY_MANAGE);

  readonly statusFilterOptions: {
    label: string;
    value: GrievanceStatus | null;
  }[] = [{ label: 'All statuses', value: null }, ...GRIEVANCE_STATUS_OPTIONS];

  readonly statusSeverity = privacyStatusSeverity;
  readonly statusLabel = privacyStatusLabel;

  readonly grievances = signal<Grievance[]>([]);
  readonly totalRecords = signal(0);
  readonly loading = signal(false);
  readonly pageSize = signal(DEFAULT_PAGE_SIZE);
  readonly firstRecord = signal(0);
  readonly statusFilter = signal<GrievanceStatus | null>(null);

  // Create grievance modal
  readonly showCreateModal = signal(false);
  readonly createForm = signal<CreateGrievanceDto>(emptyCreateForm());
  readonly createSaving = signal(false);
  readonly createError = signal<string | null>(null);
  readonly patientSearchQuery = signal('');
  readonly patientSearching = signal(false);
  readonly patientResults = signal<Patient[]>([]);
  readonly selectedPatient = signal<Patient | null>(null);

  // Detail / lifecycle modal
  readonly showDetailModal = signal(false);
  readonly detailLoading = signal(false);
  readonly detailSaving = signal(false);
  readonly detailError = signal<string | null>(null);
  readonly selected = signal<Grievance | null>(null);
  readonly detailForm = signal<DetailFormState>({
    status: null,
    resolution: '',
  });
  readonly detailStatusOptions = computed(() => {
    const row = this.selected();
    if (!row) return [];
    return grievanceNextStatuses(row.status).map((status) => ({
      label: privacyStatusLabel(status),
      value: status,
    }));
  });
  readonly requiresResolution = computed(() => {
    const status = this.detailForm().status;
    return status !== null && statusRequiresResolution(status);
  });
  readonly canAdvanceStatus = computed(
    () => this.detailStatusOptions().length > 0,
  );

  constructor() {
    this.load(1, this.pageSize());
  }

  onLazyLoad(event: TableLazyLoadEvent): void {
    const rows = event.rows ?? this.pageSize();
    const page = Math.floor((event.first ?? 0) / rows) + 1;
    this.load(page, rows);
  }

  canAdvance(row: Grievance): boolean {
    return grievanceNextStatuses(row.status).length > 0;
  }

  applyFilters(): void {
    this.load(1, this.pageSize());
  }

  resetFilters(): void {
    this.statusFilter.set(null);
    this.applyFilters();
  }

  private load(page: number, limit: number): void {
    this.loading.set(true);
    this.firstRecord.set((page - 1) * limit);
    const params: ListGrievancesParams = { page, limit };
    const status = this.statusFilter();
    if (status) params.status = status;

    this.api.listGrievances(params).subscribe({
      next: (result) => {
        this.grievances.set(result.data);
        this.totalRecords.set(result.meta.total);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Could not load grievances.',
        });
      },
    });
  }

  openCreateModal(): void {
    this.createForm.set(emptyCreateForm());
    this.createError.set(null);
    this.selectedPatient.set(null);
    this.patientSearchQuery.set('');
    this.patientResults.set([]);
    this.showCreateModal.set(true);
  }

  searchPatients(): void {
    const q = this.patientSearchQuery().trim();
    if (!q) return;
    this.patientSearching.set(true);
    this.patientsApi.search({ page: 1, limit: 10, q }).subscribe({
      next: (result) => {
        this.patientResults.set(result.data);
        this.patientSearching.set(false);
      },
      error: () => {
        this.patientSearching.set(false);
      },
    });
  }

  selectPatient(patient: Patient): void {
    this.selectedPatient.set(patient);
    this.patientResults.set([]);
    this.patientSearchQuery.set('');
    this.createForm.update((form) => ({ ...form, patientId: patient.id }));
  }

  clearSelectedPatient(): void {
    this.selectedPatient.set(null);
    this.createForm.update((form) => ({ ...form, patientId: '' }));
  }

  submitCreate(): void {
    const form = this.createForm();
    const patientId = form.patientId.trim();
    const subject = form.subject.trim();
    const description = form.description.trim();
    const requesterName = form.requesterName.trim();
    if (!patientId || !subject || !description || !requesterName) {
      this.createError.set(
        'Select a patient and enter the subject, details, and requester name.',
      );
      return;
    }

    const dto: CreateGrievanceDto = {
      patientId,
      subject,
      description,
      requesterName,
    };
    const relationship = form.requesterRelationship?.trim();
    if (relationship) dto.requesterRelationship = relationship;
    const contact = form.requesterContact?.trim();
    if (contact) dto.requesterContact = contact;

    this.createSaving.set(true);
    this.createError.set(null);
    this.api.createGrievance(dto).subscribe({
      next: () => {
        this.createSaving.set(false);
        this.showCreateModal.set(false);
        this.load(1, this.pageSize());
        this.messageService.add({
          severity: 'success',
          summary: 'Grievance recorded',
          detail: 'The grievance is now Open.',
        });
      },
      error: (err: ApiError) => {
        this.createSaving.set(false);
        this.createError.set(err.message || 'Failed to record the grievance.');
      },
    });
  }

  openDetail(row: Grievance): void {
    this.selected.set(row);
    this.detailError.set(null);
    this.detailForm.set({ status: null, resolution: '' });
    this.showDetailModal.set(true);
    this.detailLoading.set(true);
    this.api.getGrievance(row.id).subscribe({
      next: (detail) => {
        this.selected.set(detail);
        this.resetDetailForm(detail);
        this.detailLoading.set(false);
      },
      error: (err: ApiError) => {
        this.detailLoading.set(false);
        this.detailError.set(err.message || 'Failed to load the grievance.');
      },
    });
  }

  private resetDetailForm(row: Grievance): void {
    const nextStatuses = grievanceNextStatuses(row.status);
    this.detailForm.set({
      status: nextStatuses[0] ?? null,
      resolution: '',
    });
  }

  setDetailStatus(status: GrievanceStatus | null): void {
    this.detailForm.update((form) => ({ ...form, status }));
  }

  setDetailResolution(resolution: string): void {
    this.detailForm.update((form) => ({ ...form, resolution }));
  }

  closeDetail(): void {
    if (this.detailSaving()) return;
    this.showDetailModal.set(false);
  }

  submitUpdate(): void {
    const row = this.selected();
    const form = this.detailForm();
    const status = form.status;
    if (!row || !status || this.detailSaving()) return;

    const resolution = form.resolution.trim();
    if (statusRequiresResolution(status) && !resolution) {
      this.detailError.set(
        'A resolution is required when resolving or rejecting a grievance.',
      );
      return;
    }

    const dto: UpdateGrievanceDto = { status };
    if (statusRequiresResolution(status)) dto.resolution = resolution;

    this.detailSaving.set(true);
    this.detailError.set(null);
    this.api.updateGrievance(row.id, dto).subscribe({
      next: (updated) => {
        this.detailSaving.set(false);
        this.selected.set(updated);
        this.resetDetailForm(updated);
        this.showDetailModal.set(false);
        this.load(1, this.pageSize());
        this.messageService.add({
          severity: 'success',
          summary: 'Grievance updated',
          detail: `Status set to ${privacyStatusLabel(updated.status)}.`,
        });
      },
      error: (err: ApiError) => {
        this.detailSaving.set(false);
        this.detailError.set(err.message || 'Failed to update the grievance.');
      },
    });
  }
}
