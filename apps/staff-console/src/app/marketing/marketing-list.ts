import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TableLazyLoadEvent, TableModule } from 'primeng/table';
import { TabsModule } from 'primeng/tabs';
import { ButtonModule } from 'primeng/button';
import { TagModule } from 'primeng/tag';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { TextareaModule } from 'primeng/textarea';
import { MessageService } from 'primeng/api';
import { EMPTY, Subject, catchError, map, switchMap } from 'rxjs';
import { AuthService, Permissions } from '@org/auth';
import { ApiError } from '@org/api-client';
import { MarketingApiService } from './marketing-api.service.js';
import {
  CreateSourceDto,
  PatientReferral,
  REFERRAL_SOURCE_TYPES,
  RecordReferralDto,
  ReferralSource,
  ReferralSourceType,
  sourceActiveSeverity,
} from './marketing.model.js';
import {
  PaginatedResponse,
  Patient,
  PatientsApiService,
} from '../patients/patients-api.service.js';
import { EntityName } from '../directory/entity-name.js';

const DEFAULT_PAGE_SIZE = 20;

const EMPTY_SOURCE_FORM: CreateSourceDto = {
  name: '',
  sourceType: 'Other',
};

const EMPTY_REFERRAL_FORM: RecordReferralDto = {
  patientId: '',
  sourceId: '',
  referredByDoctorId: '',
  referredAt: '',
  notes: '',
};

@Component({
  selector: 'hms-marketing-list',
  standalone: true,
  imports: [
    CommonModule,
    DatePipe,
    FormsModule,
    TableModule,
    TabsModule,
    ButtonModule,
    TagModule,
    DialogModule,
    InputTextModule,
    SelectModule,
    TextareaModule,
    EntityName,
  ],
  templateUrl: './marketing-list.html',
})
export class MarketingList {
  private readonly api = inject(MarketingApiService);
  private readonly patientsApi = inject(PatientsApiService);
  private readonly messageService = inject(MessageService);
  readonly auth = inject(AuthService);

  readonly sourceActiveSeverity = sourceActiveSeverity;
  readonly sourceTypeOptions: { label: string; value: ReferralSourceType }[] =
    REFERRAL_SOURCE_TYPES.map((t) => ({ label: t, value: t }));

  readonly canRead = this.auth.hasPermission(Permissions.MARKETING_READ);
  readonly canManage = this.auth.hasPermission(Permissions.MARKETING_MANAGE);
  readonly canCreateReferral = this.auth.hasPermission(Permissions.MARKETING_CREATE);

  // ---------- Tabs state ----------
  readonly activeTab = signal(this.canRead ? '0' : '1');

  // ---------- Sources state ----------
  readonly sources = signal<ReferralSource[]>([]);
  readonly sourcesLoading = signal(false);
  readonly sourceToggleLoadingId = signal<string | null>(null);

  readonly activeSources = computed(() => this.sources().filter((s) => s.isActive));
  readonly sourceFilterOptions = computed(() =>
    this.sources().map((s) => ({ label: s.name, value: s.id })),
  );
  readonly activeSourceOptions = computed(() =>
    this.activeSources().map((s) => ({ label: `${s.name} (${s.sourceType})`, value: s.id })),
  );
  private readonly sourceNameMap = computed(() => {
    const map = new Map<string, string>();
    for (const s of this.sources()) {
      map.set(s.id, s.name);
    }
    return map;
  });

  // Create Source modal state
  readonly showCreateSourceModal = signal(false);
  readonly sourceForm = signal<CreateSourceDto>({ ...EMPTY_SOURCE_FORM });
  readonly sourceSaving = signal(false);
  readonly sourceError = signal<string | null>(null);

  // ---------- Referrals state ----------
  readonly referrals = signal<PatientReferral[]>([]);
  readonly totalRecords = signal(0);
  readonly referralsLoading = signal(false);
  readonly pageSize = signal(DEFAULT_PAGE_SIZE);
  readonly firstRecord = signal(0);
  readonly patientFilter = signal('');
  readonly sourceFilter = signal<string | null>(null);

  // Create Referral modal state
  readonly showCreateReferralModal = signal(false);
  readonly referralForm = signal<RecordReferralDto>({ ...EMPTY_REFERRAL_FORM });
  readonly referralSaving = signal(false);
  readonly referralError = signal<string | null>(null);

  // Patient search in Create Referral modal
  readonly patientSearchQuery = signal('');
  readonly patientSearching = signal(false);
  readonly patientResults = signal<Patient[]>([]);
  readonly selectedPatient = signal<Patient | null>(null);

  // Referral Detail dialog state
  readonly showReferralDetailModal = signal(false);
  readonly selectedReferral = signal<PatientReferral | null>(null);
  readonly referralDetailLoading = signal(false);

  private readonly loadReferralsTrigger = new Subject<{ page: number; limit: number }>();

  constructor() {
    this.loadReferralsTrigger
      .pipe(
        switchMap(({ page, limit }) => {
          this.referralsLoading.set(true);
          return this.api
            .listReferrals({
              patientId: this.patientFilter().trim() || undefined,
              sourceId: this.sourceFilter() ?? undefined,
              page,
              limit,
            })
            .pipe(
              map((result) => ({ result, page, limit })),
              catchError(() => {
                this.referralsLoading.set(false);
                this.messageService.add({
                  severity: 'error',
                  summary: 'Error',
                  detail: 'Could not load referrals.',
                });
                return EMPTY;
              }),
            );
        }),
        takeUntilDestroyed(),
      )
      .subscribe(({ result, page, limit }) => {
        this.firstRecord.set((page - 1) * limit);
        this.referrals.set(result.data);
        this.totalRecords.set(result.meta.total);
        this.referralsLoading.set(false);
      });

    if (this.canRead) {
      this.loadSources();
      this.loadReferrals(1, this.pageSize());
    }
  }

  sourceName(sourceId: string): string {
    return this.sourceNameMap().get(sourceId) ?? sourceId;
  }

  // ---------- Sources methods ----------

  loadSources(): void {
    if (!this.canRead) {
      return;
    }
    this.sourcesLoading.set(true);
    this.api.listSources().subscribe({
      next: (data) => {
        this.sources.set(data);
        this.sourcesLoading.set(false);
      },
      error: () => {
        this.sourcesLoading.set(false);
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Could not load referral sources.',
        });
      },
    });
  }

  openCreateSourceModal(): void {
    this.sourceForm.set({ ...EMPTY_SOURCE_FORM });
    this.sourceError.set(null);
    this.showCreateSourceModal.set(true);
  }

  submitCreateSource(): void {
    const form = this.sourceForm();
    const name = form.name.trim();
    if (!name) {
      this.sourceError.set('Source name is required.');
      return;
    }

    this.sourceSaving.set(true);
    this.sourceError.set(null);
    const dto: CreateSourceDto = {
      name,
      sourceType: form.sourceType ?? 'Other',
    };

    this.api.createSource(dto).subscribe({
      next: (created) => {
        this.sourceSaving.set(false);
        this.showCreateSourceModal.set(false);
        this.loadSources();
        this.messageService.add({
          severity: 'success',
          summary: 'Source Created',
          detail: `Referral source "${created.name}" created.`,
        });
      },
      error: (err: ApiError) => {
        this.sourceSaving.set(false);
        this.sourceError.set(err.message || 'Failed to create referral source.');
      },
    });
  }

  deactivateSource(source: ReferralSource): void {
    this.sourceToggleLoadingId.set(source.id);
    this.api.deactivateSource(source.id).subscribe({
      next: () => {
        this.sourceToggleLoadingId.set(null);
        this.loadSources();
        this.messageService.add({
          severity: 'success',
          summary: 'Source Deactivated',
          detail: `Referral source "${source.name}" deactivated.`,
        });
      },
      error: (err: ApiError) => {
        this.sourceToggleLoadingId.set(null);
        this.messageService.add({
          severity: 'error',
          summary: 'Deactivate Failed',
          detail: err.message || 'Could not deactivate referral source.',
        });
      },
    });
  }

  reactivateSource(source: ReferralSource): void {
    this.sourceToggleLoadingId.set(source.id);
    this.api.reactivateSource(source.id).subscribe({
      next: () => {
        this.sourceToggleLoadingId.set(null);
        this.loadSources();
        this.messageService.add({
          severity: 'success',
          summary: 'Source Reactivated',
          detail: `Referral source "${source.name}" reactivated.`,
        });
      },
      error: (err: ApiError) => {
        this.sourceToggleLoadingId.set(null);
        this.messageService.add({
          severity: 'error',
          summary: 'Reactivate Failed',
          detail: err.message || 'Could not reactivate referral source.',
        });
      },
    });
  }

  // ---------- Referrals methods ----------

  onReferralsLazyLoad(event: TableLazyLoadEvent): void {
    const rows = event.rows ?? this.pageSize();
    const page = Math.floor((event.first ?? 0) / rows) + 1;
    this.loadReferrals(page, rows);
  }

  applyReferralFilters(): void {
    this.loadReferrals(1, this.pageSize());
  }

  resetReferralFilters(): void {
    this.patientFilter.set('');
    this.sourceFilter.set(null);
    this.applyReferralFilters();
  }

  private loadReferrals(page: number, limit: number): void {
    if (!this.canRead) {
      return;
    }
    this.loadReferralsTrigger.next({ page, limit });
  }

  openCreateReferralModal(): void {
    this.referralForm.set({ ...EMPTY_REFERRAL_FORM });
    this.patientSearchQuery.set('');
    this.patientResults.set([]);
    this.selectedPatient.set(null);
    this.referralError.set(null);
    this.showCreateReferralModal.set(true);
  }

  searchPatients(): void {
    const q = this.patientSearchQuery().trim();
    if (!q) {
      return;
    }
    this.patientSearching.set(true);
    this.patientsApi.search({ page: 1, limit: 10, q }).subscribe({
      next: (res: PaginatedResponse<Patient>) => {
        this.patientResults.set(res.data);
        this.patientSearching.set(false);
      },
      error: () => {
        this.patientSearching.set(false);
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Could not search patients.',
        });
      },
    });
  }

  selectPatient(patient: Patient): void {
    this.selectedPatient.set(patient);
    this.referralForm.set({ ...this.referralForm(), patientId: patient.id });
    this.patientResults.set([]);
  }

  clearSelectedPatient(): void {
    this.selectedPatient.set(null);
    this.referralForm.set({ ...this.referralForm(), patientId: '' });
  }

  submitCreateReferral(): void {
    const form = this.referralForm();
    if (!form.patientId.trim()) {
      this.referralError.set('Patient is required.');
      return;
    }
    if (!form.sourceId.trim()) {
      this.referralError.set('Referral source is required.');
      return;
    }

    const dto: RecordReferralDto = {
      patientId: form.patientId.trim(),
      sourceId: form.sourceId.trim(),
    };
    const doctorId = form.referredByDoctorId?.trim();
    if (doctorId) dto.referredByDoctorId = doctorId;

    const referredAt = form.referredAt?.trim();
    if (referredAt) {
      const parsed = new Date(referredAt);
      if (Number.isNaN(parsed.getTime())) {
        this.referralError.set('Referred date must be a valid date.');
        return;
      }
      dto.referredAt = parsed.toISOString();
    }

    const notes = form.notes?.trim();
    if (notes) dto.notes = notes;

    this.referralSaving.set(true);
    this.referralError.set(null);

    this.api.recordReferral(dto).subscribe({
      next: () => {
        this.referralSaving.set(false);
        this.showCreateReferralModal.set(false);
        this.loadReferrals(1, this.pageSize());
        this.messageService.add({
          severity: 'success',
          summary: 'Referral Recorded',
          detail: 'Patient referral recorded successfully.',
        });
      },
      error: (err: ApiError) => {
        this.referralSaving.set(false);
        this.referralError.set(err.message || 'Failed to record referral.');
      },
    });
  }

  openReferralDetail(referral: PatientReferral): void {
    this.selectedReferral.set(referral);
    this.showReferralDetailModal.set(true);
    this.referralDetailLoading.set(true);
    this.api.getReferral(referral.id).subscribe({
      next: (fresh) => {
        this.selectedReferral.set(fresh);
        this.referralDetailLoading.set(false);
      },
      error: () => {
        this.referralDetailLoading.set(false);
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Could not load referral details.',
        });
      },
    });
  }
}
