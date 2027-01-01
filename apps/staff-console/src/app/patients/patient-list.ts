import { Component, inject, signal, OnInit } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { TableLazyLoadEvent, TableModule } from 'primeng/table';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { DialogModule } from 'primeng/dialog';
import { SelectModule } from 'primeng/select';
import { TagModule } from 'primeng/tag';
import { TextareaModule } from 'primeng/textarea';
import { ToastModule } from 'primeng/toast';
import { MessageService } from 'primeng/api';

import { ApiError } from '@org/api-client';
import { AuthService } from '@org/auth';
import {
  PatientsApiService,
  Patient,
  CreatePatientDto,
} from './patients-api.service.js';
import {
  PATIENT_CONSENT_OPTIONS,
  ConsentNotice,
  PatientConsent,
  PatientConsentDecisions,
  PatientConsentType,
  calculateAge,
  consentDecisionMap,
  consentDecisionPayload,
  emptyConsentDecisions,
  isValidEmail,
  isValidPhoneNumber,
  shortNoticeHash,
} from './patient.model.js';

@Component({
  selector: 'hms-patient-list',
  standalone: true,
  imports: [
    CommonModule,
    RouterLink,
    FormsModule,
    TableModule,
    ButtonModule,
    InputTextModule,
    DialogModule,
    SelectModule,
    TagModule,
    TextareaModule,
    ToastModule,
  ],
  providers: [MessageService],
  templateUrl: './patient-list.html',
})
export class PatientList implements OnInit {
  private api = inject(PatientsApiService);
  private router = inject(Router);
  private messageService = inject(MessageService);
  readonly auth = inject(AuthService);

  readonly patients = signal<Patient[]>([]);
  readonly totalRecords = signal(0);
  readonly loading = signal(false);

  readonly pageSize = signal(10);
  readonly age = calculateAge;
  readonly isValidPhoneNumber = isValidPhoneNumber;
  readonly isValidEmail = isValidEmail;
  readonly firstRecord = signal(0);
  readonly searchQuery = signal('');

  // Registration Modal
  readonly showRegistrationModal = signal(false);
  readonly isSaving = signal(false);
  readonly showDuplicateWarning = signal(false);
  readonly duplicateMatches = signal<Patient[]>([]);

  readonly patientForm = signal<CreatePatientDto>({
    firstName: '',
    lastName: '',
    gender: 'Unknown',
    phoneNumber: '',
    dateOfBirth: '',
    bloodGroup: 'Unknown',
    allowDuplicate: false,
  });

  readonly hasInsurance = signal(false);
  readonly registrationConsents = signal<PatientConsentDecisions>(
    emptyConsentDecisions(),
  );
  readonly consentOptions = PATIENT_CONSENT_OPTIONS;

  readonly showConsentsModal = signal(false);
  readonly consentPatient = signal<Patient | null>(null);
  readonly consentsLoading = signal(false);
  readonly consentSaving = signal(false);
  readonly consentForm = signal<PatientConsentDecisions>(
    emptyConsentDecisions(),
  );
  readonly consentRows = signal<PatientConsent[]>([]);
  readonly consentNotice = signal<ConsentNotice | null>(null);
  readonly consentNoticeLoading = signal(false);
  readonly consentNoticeError = signal<string | null>(null);
  readonly shortNoticeHash = shortNoticeHash;

  readonly genderOptions = [
    { label: 'Male', value: 'Male' },
    { label: 'Female', value: 'Female' },
    { label: 'Other', value: 'Other' },
    { label: 'Unknown', value: 'Unknown' },
  ];

  readonly bloodGroupOptions = [
    { label: 'A+', value: 'A+' },
    { label: 'A-', value: 'A-' },
    { label: 'B+', value: 'B+' },
    { label: 'B-', value: 'B-' },
    { label: 'O+', value: 'O+' },
    { label: 'O-', value: 'O-' },
    { label: 'AB+', value: 'AB+' },
    { label: 'AB-', value: 'AB-' },
    { label: 'Unknown', value: 'Unknown' },
  ];

  ngOnInit() {
    this.loadPatients(0);
  }

  loadPatients(first: number) {
    this.loading.set(true);
    const page = Math.floor(first / this.pageSize()) + 1;
    this.api
      .search({
        page,
        limit: this.pageSize(),
        q: this.searchQuery() || undefined,
      })
      .subscribe({
        next: (res) => {
          this.patients.set(res.data);
          this.totalRecords.set(res.meta.total);
          this.loading.set(false);
        },
        error: () => {
          this.loading.set(false);
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: 'Failed to load patients',
          });
        },
      });
  }

  onLazyLoad(event: TableLazyLoadEvent) {
    this.firstRecord.set(event.first || 0);
    this.loadPatients(event.first || 0);
  }

  search() {
    this.firstRecord.set(0);
    this.loadPatients(0);
  }

  clearSearch() {
    this.searchQuery.set('');
    this.search();
  }

  viewPatient(patient: Patient) {
    this.router.navigate(['/clinical/patients', patient.id]);
  }

  setRegistrationConsent(
    consentType: PatientConsentType,
    granted: boolean,
  ): void {
    this.registrationConsents.update((decisions) => ({
      ...decisions,
      [consentType]: granted,
    }));
  }

  setConsent(consentType: PatientConsentType, granted: boolean): void {
    this.consentForm.update((decisions) => ({
      ...decisions,
      [consentType]: granted,
    }));
  }

  openConsents(patient: Patient): void {
    this.consentPatient.set(patient);
    this.consentRows.set([]);
    this.consentForm.set(emptyConsentDecisions());
    this.consentsLoading.set(true);
    this.showConsentsModal.set(true);
    this.loadConsentNotice();

    this.api.getConsents(patient.id).subscribe({
      next: (rows) => {
        this.consentRows.set(rows);
        this.consentForm.set(consentDecisionMap(rows));
        this.consentsLoading.set(false);
      },
      error: (err: ApiError) => {
        this.consentsLoading.set(false);
        this.showConsentsModal.set(false);
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: err.message || 'Failed to load patient consents',
        });
      },
    });
  }

  consentRow(consentType: PatientConsentType): PatientConsent | undefined {
    return this.consentRows().find((row) => row.consentType === consentType);
  }

  private loadConsentNotice(): void {
    this.consentNotice.set(null);
    this.consentNoticeError.set(null);
    this.consentNoticeLoading.set(true);
    this.api.getConsentNotice().subscribe({
      next: (notice) => {
        this.consentNotice.set(notice);
        this.consentNoticeLoading.set(false);
      },
      error: (err: ApiError) => {
        this.consentNoticeLoading.set(false);
        this.consentNoticeError.set(
          err.status === 404
            ? 'No consent notice is currently published. Contact your hospital administrator before recording consent.'
            : err.message || 'Failed to load the consent notice.',
        );
      },
    });
  }

  closeConsents(): void {
    if (this.consentSaving()) return;
    this.showConsentsModal.set(false);
  }

  saveConsents(): void {
    const patient = this.consentPatient();
    if (!patient) return;
    this.consentSaving.set(true);
    this.api
      .updateConsents(patient.id, {
        consents: consentDecisionPayload(this.consentForm()),
      })
      .subscribe({
        next: (rows) => {
          this.consentRows.set(rows);
          this.consentForm.set(consentDecisionMap(rows));
          this.consentSaving.set(false);
          this.showConsentsModal.set(false);
          this.messageService.add({
            severity: 'success',
            summary: 'Saved',
            detail: 'Patient consent decisions updated',
          });
        },
        error: (err: ApiError) => {
          this.consentSaving.set(false);
          this.messageService.add({
            severity: 'error',
            summary: err.status === 403 ? 'Permission Required' : 'Error',
            detail: err.message || 'Failed to update patient consents',
          });
        },
      });
  }

  openRegistration() {
    this.patientForm.set({
      firstName: '',
      lastName: '',
      gender: 'Unknown',
      phoneNumber: '',
      dateOfBirth: '',
      bloodGroup: 'Unknown',
      allowDuplicate: false,
    });
    this.hasInsurance.set(false);
    this.registrationConsents.set(emptyConsentDecisions());
    this.showDuplicateWarning.set(false);
    this.duplicateMatches.set([]);
    this.showRegistrationModal.set(true);
    this.loadConsentNotice();
  }

  async checkAndSubmit() {
    const form = this.patientForm();
    if (!form.firstName || !form.lastName) return;

    this.isSaving.set(true);

    if (!form.allowDuplicate) {
      try {
        const matches = await firstValueFrom(
          this.api.checkDuplicates({
            firstName: form.firstName,
            lastName: form.lastName,
            phoneNumber: form.phoneNumber || undefined,
            dateOfBirth: form.dateOfBirth || undefined,
          }),
        );

        if (matches && matches.length > 0) {
          this.duplicateMatches.set(matches);
          this.showDuplicateWarning.set(true);
          this.isSaving.set(false);
          return;
        }
      } catch {
        // Show warning when duplicate check fails instead of silently proceeding
        this.messageService.add({
          severity: 'warn',
          summary: 'Warning',
          detail: 'Could not verify duplicates. Proceeding with registration.',
        });
      }
    }

    this.submitRegistration();
  }

  private submitRegistration() {
    const form = this.patientForm();
    // Unchecking "Has Insurance?" after typing something shouldn't silently resurrect it.
    const insuranceOverrides = this.hasInsurance()
      ? {}
      : { insuranceProvider: undefined, insurancePolicyNumber: undefined };
    // dateOfBirth/phoneNumber/email carry format validators server-side (@IsDateString,
    // @Matches, @IsEmail); @IsOptional() only skips undefined/null, not '', so a blank form
    // field must become undefined here rather than being sent as an empty string.
    const payload: CreatePatientDto = {
      ...form,
      consents: consentDecisionPayload(this.registrationConsents()),
      dateOfBirth: form.dateOfBirth || undefined,
      phoneNumber: form.phoneNumber || undefined,
      email: form.email || undefined,
      ...insuranceOverrides,
    };

    this.api.create(payload).subscribe({
      next: () => {
        this.messageService.add({
          severity: 'success',
          summary: 'Success',
          detail: 'Patient registered successfully',
        });
        this.showRegistrationModal.set(false);
        this.isSaving.set(false);
        this.search();
      },
      error: (err: ApiError) => {
        this.isSaving.set(false);
        // Drop back to the editable form (patientForm still holds what the user typed) rather than
        // leaving them stuck on the duplicate-warning panel with no way to fix the submitted data.
        this.showDuplicateWarning.set(false);
        this.messageService.add({
          severity: 'error',
          summary: err.status === 403 ? 'Permission Required' : 'Error',
          detail:
            err.status === 403
              ? "You don't have permission to register new patients. Contact your hospital administrator for access."
              : err.message || 'Failed to register patient',
        });
      },
    });
  }

  proceedWithDuplicate() {
    if (this.isSaving()) return;
    this.isSaving.set(true);
    this.patientForm.set({ ...this.patientForm(), allowDuplicate: true });
    this.submitRegistration();
  }
}
