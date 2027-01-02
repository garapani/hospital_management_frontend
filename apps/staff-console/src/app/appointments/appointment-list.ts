import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, ActivatedRoute } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { TableLazyLoadEvent, TableModule } from 'primeng/table';
import { ButtonModule } from 'primeng/button';
import { TagModule } from 'primeng/tag';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { SelectButtonModule } from 'primeng/selectbutton';
import { InputNumberModule } from 'primeng/inputnumber';
import { TabsModule } from 'primeng/tabs';
import { MessageService, ConfirmationService } from 'primeng/api';
import { AuthService } from '@org/auth';
import { ApiError } from '@org/api-client';

import {
  AppointmentsApiService,
  Appointment,
  CreateAppointmentDto,
  CreateDoctorLeaveDto,
  DoctorLeave,
  DoctorSchedule,
  DoctorWorkingHours,
  DepartmentSchedule,
  UpsertDoctorWorkingHoursDto,
} from './appointments-api.service.js';
import {
  appointmentDisplayName,
  appointmentStatusSeverity,
  APPOINTMENT_STATUSES,
  APPOINTMENT_TYPES,
} from './appointment.model.js';
import { todayLocal as today } from '../shared/date.util.js';
import { UsersApiService } from '../users/users-api.service.js';
import { MasterDataApiService } from '../master-data/master-data-api.service.js';
import {
  PatientsApiService,
  Patient,
} from '../patients/patients-api.service.js';

const PATIENT_SEARCH_DEBOUNCE_MS = 300;

function patientLabel(p: {
  firstName: string;
  lastName: string;
  patientNo: string;
}): string {
  return `${p.firstName} ${p.lastName} (${p.patientNo})`;
}

function emptyCreateForm(
  defaults: Partial<CreateAppointmentDto> = {},
): CreateAppointmentDto {
  return {
    firstName: '',
    lastName: '',
    contactNumber: '',
    appointmentDate: today(),
    appointmentTime: '',
    appointmentType: '',
    ...defaults,
  };
}

@Component({
  selector: 'hms-appointment-list',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    FormsModule,
    TableModule,
    ButtonModule,
    TagModule,
    DialogModule,
    InputTextModule,
    SelectModule,
    SelectButtonModule,
    InputNumberModule,
    TabsModule,
  ],
  templateUrl: './appointment-list.html',
})
export class AppointmentList {
  private readonly appointmentsApi = inject(AppointmentsApiService);
  private readonly usersApi = inject(UsersApiService);
  private readonly masterDataApi = inject(MasterDataApiService);
  private readonly patientsApi = inject(PatientsApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly messageService = inject(MessageService);
  private readonly confirmationService = inject(ConfirmationService);
  readonly auth = inject(AuthService);

  readonly appointments = signal<Appointment[]>([]);
  readonly loading = signal(false);
  readonly totalRecords = signal(0);
  readonly pageSize = signal(10);
  readonly firstRecord = signal(0);

  readonly dateFilter = signal(today());
  readonly statusFilter = signal('');
  readonly doctorIdFilter = signal('');
  readonly departmentIdFilter = signal('');

  readonly checkInActionId = signal<string | null>(null);
  readonly completeActionId = signal<string | null>(null);
  readonly noShowActionId = signal<string | null>(null);

  readonly showCreateModal = signal(false);
  readonly createForm = signal<CreateAppointmentDto>(emptyCreateForm());
  readonly saving = signal(false);

  // Existing/New Patient toggle on the create form — an appointment must tie to a real patient
  // record, not just floating name/phone text, so "New Patient" mode registers one before booking.
  readonly patientModeOptions = [
    { label: 'Existing Patient', value: 'existing' },
    { label: 'New Patient', value: 'new' },
  ];
  readonly patientMode = signal<'existing' | 'new'>('existing');

  // Existing-patient search picker, mirroring Order List's pattern.
  readonly patientOptions = signal<{ label: string; value: string }[]>([]);
  readonly patientSearching = signal(false);
  private patientSearchTimer?: ReturnType<typeof setTimeout>;

  // New-patient duplicate-check safeguard, mirroring Patient Registration's pattern.
  readonly showDuplicateWarning = signal(false);
  readonly duplicateMatches = signal<Patient[]>([]);
  private allowDuplicate = false;

  readonly statuses = APPOINTMENT_STATUSES.map((s) => ({ label: s, value: s }));
  readonly appointmentTypes = APPOINTMENT_TYPES.map((t) => ({
    label: t,
    value: t,
  }));
  readonly displayName = appointmentDisplayName;
  readonly statusSeverity = appointmentStatusSeverity;

  // Name pickers for Doctor/Department, replacing raw-UUID text filters — a receptionist doesn't
  // know a doctor's UUID by heart. Loaded once; failures leave the picker empty rather than
  // blocking the rest of the screen.
  readonly doctorOptions = signal<{ label: string; value: string }[]>([]);
  readonly departmentOptions = signal<{ label: string; value: string }[]>([]);

  // Schedule availability dialog (Doctor / Department)
  readonly showScheduleModal = signal(false);
  readonly scheduleModeOptions = [
    { label: 'Doctor', value: 'doctor' },
    { label: 'Department', value: 'department' },
  ];
  readonly scheduleMode = signal<'doctor' | 'department'>('doctor');
  readonly scheduleDate = signal(today());
  readonly scheduleDoctorId = signal('');
  readonly scheduleDepartmentId = signal('');
  readonly scheduleLoading = signal(false);
  readonly doctorSchedule = signal<DoctorSchedule | null>(null);
  readonly departmentSchedule = signal<DepartmentSchedule | null>(null);

  // Doctor Working Hours & Leaves management dialog
  readonly dayOfWeekOptions = [
    { label: 'Sunday', value: 0 },
    { label: 'Monday', value: 1 },
    { label: 'Tuesday', value: 2 },
    { label: 'Wednesday', value: 3 },
    { label: 'Thursday', value: 4 },
    { label: 'Friday', value: 5 },
    { label: 'Saturday', value: 6 },
  ];
  readonly showAvailabilityModal = signal(false);
  readonly availabilityDoctorId = signal('');
  readonly availabilityLoading = signal(false);
  readonly workingHours = signal<DoctorWorkingHours[]>([]);
  readonly workingHoursForm = signal<UpsertDoctorWorkingHoursDto>({
    dayOfWeek: 1,
    startTime: '09:00',
    endTime: '17:00',
    slotDurationMinutes: 30,
    isActive: true,
  });
  readonly workingHoursSaving = signal(false);
  readonly doctorLeaves = signal<DoctorLeave[]>([]);
  readonly leaveForm = signal<CreateDoctorLeaveDto>({
    leaveDate: today(),
    startTime: '',
    endTime: '',
    reason: '',
  });
  readonly leaveSaving = signal(false);

  constructor() {
    const currentUserId = this.auth.currentUser?.()?.sub;
    const isDoctor =
      (this.auth.hasRole?.('Doctor') ?? false) &&
      !(this.auth.hasRole?.('Hospital Admin') ?? false) &&
      !(this.auth.hasRole?.('Super Admin') ?? false);

    if (!isDoctor) {
      this.load(0);
    }

    this.usersApi.listDirectory('Doctor').subscribe({
      next: (doctors) => {
        this.doctorOptions.set(
          doctors.map((d) => ({ label: d.displayName, value: d.id })),
        );
        if (isDoctor) {
          if (currentUserId) {
            const matchingDoc = doctors.find((d) => d.id === currentUserId);
            if (matchingDoc) {
              this.doctorIdFilter.set(matchingDoc.id);
            }
          }
          this.load(0);
        }
      },
      error: () => {
        this.doctorOptions.set([]);
        if (isDoctor) {
          this.load(0);
        }
      },
    });
    this.masterDataApi.listDepartments().subscribe({
      next: (departments) =>
        this.departmentOptions.set(
          departments
            .filter((d) => d.isAppointmentApplicable)
            .map((d) => ({ label: d.departmentName, value: d.id })),
        ),
      error: () => this.departmentOptions.set([]),
    });

    this.route.queryParamMap.subscribe((params) => {
      const patientId = params.get('patientId');
      if (patientId) {
        this.patientMode.set('existing');
        this.createForm.set(
          emptyCreateForm({
            patientId,
            firstName: params.get('firstName') ?? '',
            lastName: params.get('lastName') ?? '',
            contactNumber: params.get('contactNumber') ?? '',
          }),
        );
        this.patientOptions.set([
          {
            label:
              `${params.get('firstName') ?? ''} ${params.get('lastName') ?? ''}`.trim(),
            value: patientId,
          },
        ]);
        this.showCreateModal.set(true);
      }
    });
  }

  load(first: number): void {
    this.loading.set(true);
    const page = Math.floor(first / this.pageSize()) + 1;
    this.appointmentsApi
      .list({
        date: this.dateFilter() || undefined,
        status: this.statusFilter() || undefined,
        doctorId: this.doctorIdFilter() || undefined,
        departmentId: this.departmentIdFilter() || undefined,
        page,
        limit: this.pageSize(),
      })
      .subscribe({
        next: (res) => {
          this.appointments.set(res.data);
          this.totalRecords.set(res.meta.total);
          this.loading.set(false);
        },
        error: () => this.loading.set(false),
      });
  }

  onLazyLoad(event: TableLazyLoadEvent): void {
    this.firstRecord.set(event.first || 0);
    this.load(event.first || 0);
  }

  readonly hasActiveFilters = computed(() => {
    const isToday = this.dateFilter() === today();
    const hasStatus = !!this.statusFilter();
    const hasDept = !!this.departmentIdFilter();
    const currentUserId = this.auth.currentUser?.()?.sub;
    const isDoctor =
      (this.auth.hasRole?.('Doctor') ?? false) &&
      !(this.auth.hasRole?.('Hospital Admin') ?? false) &&
      !(this.auth.hasRole?.('Super Admin') ?? false);
    const hasDoctor = isDoctor
      ? this.doctorIdFilter() !== currentUserId
      : !!this.doctorIdFilter();

    return !isToday || hasStatus || hasDept || hasDoctor;
  });

  applyFilters(): void {
    this.firstRecord.set(0);
    this.load(0);
  }

  resetFilters(): void {
    this.dateFilter.set(today());
    this.statusFilter.set('');
    const currentUserId = this.auth.currentUser?.()?.sub;
    const isDoctor =
      (this.auth.hasRole?.('Doctor') ?? false) &&
      !(this.auth.hasRole?.('Hospital Admin') ?? false) &&
      !(this.auth.hasRole?.('Super Admin') ?? false);
    if (isDoctor && currentUserId) {
      this.doctorIdFilter.set(currentUserId);
    } else {
      this.doctorIdFilter.set('');
    }
    this.departmentIdFilter.set('');
    this.applyFilters();
  }

  openCreateModal(): void {
    this.createForm.set(
      emptyCreateForm({ appointmentDate: this.dateFilter() || today() }),
    );
    this.patientMode.set('existing');
    this.patientOptions.set([]);
    this.showDuplicateWarning.set(false);
    this.duplicateMatches.set([]);
    this.allowDuplicate = false;
    this.showCreateModal.set(true);
  }

  setPatientMode(mode: 'existing' | 'new'): void {
    this.patientMode.set(mode);
    this.showDuplicateWarning.set(false);
    this.duplicateMatches.set([]);
    this.allowDuplicate = false;
    this.createForm.set(
      emptyCreateForm({
        appointmentDate: this.createForm().appointmentDate,
        appointmentTime: this.createForm().appointmentTime,
        appointmentType: this.createForm().appointmentType,
        doctorId: this.createForm().doctorId,
        departmentId: this.createForm().departmentId,
        reason: this.createForm().reason,
      }),
    );
  }

  onPatientSearch(query: string): void {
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
          this.patientOptions.set(
            res.data.map((p) => ({ label: patientLabel(p), value: p.id })),
          );
          this.patientSearching.set(false);
        },
        error: () => this.patientSearching.set(false),
      });
    }, PATIENT_SEARCH_DEBOUNCE_MS);
  }

  onPatientSelected(patientId: string | null): void {
    if (!patientId) {
      this.createForm.set({
        ...this.createForm(),
        patientId: undefined,
        firstName: '',
        lastName: '',
        contactNumber: '',
      });
      return;
    }
    this.patientsApi.getById(patientId).subscribe({
      next: (patient) => {
        this.createForm.set({
          ...this.createForm(),
          patientId: patient.id,
          firstName: patient.firstName,
          lastName: patient.lastName,
          contactNumber: patient.phoneNumber ?? '',
        });
      },
    });
  }

  checkIn(appt: Appointment): void {
    this.checkInActionId.set(appt.id);
    this.appointmentsApi.checkIn(appt.id).subscribe({
      next: () => {
        this.checkInActionId.set(null);
        this.messageService.add({
          severity: 'success',
          summary: 'Checked in',
          detail: `${this.displayName(appt)} is ready to be seen.`,
        });
        this.load(this.firstRecord());
      },
      error: (error: ApiError) => {
        this.checkInActionId.set(null);
        this.messageService.add({
          severity: 'error',
          summary: 'Could not check in patient',
          detail: error.message || 'Please try again.',
        });
      },
    });
  }

  complete(appt: Appointment): void {
    this.completeActionId.set(appt.id);
    this.appointmentsApi.complete(appt.id).subscribe({
      next: () => {
        this.completeActionId.set(null);
        this.messageService.add({
          severity: 'success',
          summary: 'Appointment completed',
          detail: `${this.displayName(appt)}'s visit is complete.`,
        });
        this.load(this.firstRecord());
      },
      error: (error: ApiError) => {
        this.completeActionId.set(null);
        this.messageService.add({
          severity: 'error',
          summary: 'Could not complete appointment',
          detail: error.message || 'Please try again.',
        });
      },
    });
  }

  markNoShow(appt: Appointment): void {
    this.confirmationService.confirm({
      header: 'Mark as no-show',
      message: `Mark ${this.displayName(appt)} as a no-show? The appointment status will be updated.`,
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Mark no-show',
      rejectLabel: 'Keep appointment',
      accept: () => {
        this.noShowActionId.set(appt.id);
        this.appointmentsApi.markNoShow(appt.id).subscribe({
          next: () => {
            this.noShowActionId.set(null);
            this.messageService.add({
              severity: 'success',
              summary: 'Marked as no-show',
              detail: `${this.displayName(appt)}'s appointment was updated.`,
            });
            this.load(this.firstRecord());
          },
          error: (error: ApiError) => {
            this.noShowActionId.set(null);
            this.messageService.add({
              severity: 'error',
              summary: 'Could not update appointment',
              detail: error.message || 'Please try again.',
            });
          },
        });
      },
    });
  }

  submitCreate(): void {
    const form = this.createForm();

    if (this.patientMode() === 'existing') {
      if (!form.patientId) return;
      this.saving.set(true);
      this.createAppointment(form);
      return;
    }

    this.saving.set(true);
    if (this.allowDuplicate) {
      this.createPatientThenAppointment(form);
      return;
    }
    this.patientsApi
      .checkDuplicates({
        firstName: form.firstName,
        lastName: form.lastName,
        phoneNumber: form.contactNumber || undefined,
      })
      .subscribe({
        next: (matches) => {
          if (matches && matches.length > 0) {
            this.duplicateMatches.set(matches);
            this.showDuplicateWarning.set(true);
            this.saving.set(false);
            return;
          }
          this.createPatientThenAppointment(form);
        },
        error: () => {
          this.messageService.add({
            severity: 'warn',
            summary: 'Warning',
            detail:
              'Could not verify duplicates. Proceeding with registration.',
          });
          this.createPatientThenAppointment(form);
        },
      });
  }

  /** From the duplicate-warning panel: link the appointment to the matched patient instead of
   *  creating a second record for the same person. */
  useExistingMatch(patient: Patient): void {
    this.patientMode.set('existing');
    this.showDuplicateWarning.set(false);
    this.duplicateMatches.set([]);
    this.allowDuplicate = false;
    this.patientOptions.set([
      { label: patientLabel(patient), value: patient.id },
    ]);
    this.createForm.set({
      ...this.createForm(),
      patientId: patient.id,
      firstName: patient.firstName,
      lastName: patient.lastName,
      contactNumber: patient.phoneNumber ?? '',
    });
    this.saving.set(false);
  }

  proceedWithDuplicate(): void {
    this.allowDuplicate = true;
    this.showDuplicateWarning.set(false);
    this.saving.set(true);
    this.createPatientThenAppointment(this.createForm());
  }

  private createPatientThenAppointment(form: CreateAppointmentDto): void {
    this.patientsApi
      .create({
        firstName: form.firstName,
        lastName: form.lastName,
        gender: 'Unknown',
        phoneNumber: form.contactNumber,
        allowDuplicate: true,
      })
      .subscribe({
        next: (patient) =>
          this.createAppointment({ ...form, patientId: patient.id }),
        error: (err: ApiError) => {
          this.saving.set(false);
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

  private createAppointment(payload: CreateAppointmentDto): void {
    this.appointmentsApi.create(payload).subscribe({
      next: () => {
        this.saving.set(false);
        this.showCreateModal.set(false);
        this.firstRecord.set(0);
        this.load(0);
      },
      error: (err: ApiError) => {
        this.saving.set(false);
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: err.message || 'Failed to create appointment',
        });
      },
    });
  }

  openScheduleModal(): void {
    this.scheduleDate.set(this.dateFilter() || today());
    this.scheduleDoctorId.set(this.doctorIdFilter() || '');
    this.scheduleDepartmentId.set(this.departmentIdFilter() || '');
    this.doctorSchedule.set(null);
    this.departmentSchedule.set(null);
    this.showScheduleModal.set(true);
    if (this.scheduleMode() === 'doctor' && this.scheduleDoctorId()) {
      this.loadSchedule();
    } else if (
      this.scheduleMode() === 'department' &&
      this.scheduleDepartmentId()
    ) {
      this.loadSchedule();
    }
  }

  setScheduleMode(mode: 'doctor' | 'department'): void {
    this.scheduleMode.set(mode);
    this.doctorSchedule.set(null);
    this.departmentSchedule.set(null);
    this.loadSchedule();
  }

  loadSchedule(): void {
    const date = this.scheduleDate();
    if (!date) return;

    if (this.scheduleMode() === 'doctor') {
      const doctorId = this.scheduleDoctorId();
      if (!doctorId) {
        this.doctorSchedule.set(null);
        return;
      }
      this.scheduleLoading.set(true);
      this.appointmentsApi.getDoctorSchedule(doctorId, date).subscribe({
        next: (res) => {
          this.doctorSchedule.set(res);
          this.scheduleLoading.set(false);
        },
        error: () => {
          this.scheduleLoading.set(false);
          this.doctorSchedule.set(null);
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: 'Could not load doctor schedule.',
          });
        },
      });
    } else {
      const departmentId = this.scheduleDepartmentId();
      if (!departmentId) {
        this.departmentSchedule.set(null);
        return;
      }
      this.scheduleLoading.set(true);
      this.appointmentsApi.getDepartmentSchedule(departmentId, date).subscribe({
        next: (res) => {
          this.departmentSchedule.set(res);
          this.scheduleLoading.set(false);
        },
        error: () => {
          this.scheduleLoading.set(false);
          this.departmentSchedule.set(null);
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: 'Could not load department schedule.',
          });
        },
      });
    }
  }

  dayLabel(dayOfWeek: number): string {
    return (
      this.dayOfWeekOptions.find((d) => d.value === dayOfWeek)?.label ??
      String(dayOfWeek)
    );
  }

  openAvailabilityModal(): void {
    this.availabilityDoctorId.set(this.doctorIdFilter() || '');
    this.workingHours.set([]);
    this.doctorLeaves.set([]);
    this.workingHoursForm.set({
      dayOfWeek: 1,
      startTime: '09:00',
      endTime: '17:00',
      slotDurationMinutes: 30,
      isActive: true,
    });
    this.leaveForm.set({
      leaveDate: today(),
      startTime: '',
      endTime: '',
      reason: '',
    });
    this.showAvailabilityModal.set(true);
    if (this.availabilityDoctorId()) {
      this.loadAvailability();
    }
  }

  loadAvailability(): void {
    const doctorId = this.availabilityDoctorId();
    if (!doctorId) {
      this.workingHours.set([]);
      this.doctorLeaves.set([]);
      return;
    }
    this.availabilityLoading.set(true);
    this.appointmentsApi.getDoctorWorkingHours(doctorId).subscribe({
      next: (hours) => {
        this.workingHours.set(hours);
        this.availabilityLoading.set(false);
      },
      error: () => {
        this.availabilityLoading.set(false);
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Could not load working hours.',
        });
      },
    });
    this.appointmentsApi.getDoctorLeaves(doctorId).subscribe({
      next: (leaves) => this.doctorLeaves.set(leaves),
      error: () => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Could not load doctor leaves.',
        });
      },
    });
  }

  submitWorkingHours(): void {
    const doctorId = this.availabilityDoctorId();
    const form = this.workingHoursForm();
    if (!doctorId || !form.startTime || !form.endTime) return;

    this.workingHoursSaving.set(true);
    this.appointmentsApi.upsertDoctorWorkingHours(doctorId, form).subscribe({
      next: () => {
        this.workingHoursSaving.set(false);
        this.messageService.add({
          severity: 'success',
          summary: 'Saved',
          detail: 'Working hours saved.',
        });
        this.loadAvailability();
      },
      error: (err: ApiError) => {
        this.workingHoursSaving.set(false);
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: err.message || 'Failed to save working hours.',
        });
      },
    });
  }

  removeWorkingHours(schedule: DoctorWorkingHours): void {
    const doctorId = this.availabilityDoctorId();
    if (!doctorId) return;
    this.confirmationService.confirm({
      header: 'Remove Shift',
      message: `Remove ${this.dayLabel(schedule.dayOfWeek)} (${schedule.startTime}–${schedule.endTime}) shift?`,
      icon: 'pi pi-exclamation-triangle',
      acceptButtonProps: { label: 'Remove', severity: 'danger' },
      rejectButtonProps: {
        label: 'Cancel',
        severity: 'secondary',
        outlined: true,
      },
      accept: () => {
        this.appointmentsApi
          .deleteDoctorWorkingHours(doctorId, schedule.id)
          .subscribe({
            next: () => {
              this.messageService.add({
                severity: 'success',
                summary: 'Removed',
                detail: 'Shift removed.',
              });
              this.loadAvailability();
            },
            error: () =>
              this.messageService.add({
                severity: 'error',
                summary: 'Error',
                detail: 'Failed to remove shift.',
              }),
          });
      },
    });
  }

  submitLeave(): void {
    const doctorId = this.availabilityDoctorId();
    const form = this.leaveForm();
    if (!doctorId || !form.leaveDate) return;

    const payload: CreateDoctorLeaveDto = {
      leaveDate: form.leaveDate,
      ...(form.startTime ? { startTime: form.startTime } : {}),
      ...(form.endTime ? { endTime: form.endTime } : {}),
      ...(form.reason?.trim() ? { reason: form.reason.trim() } : {}),
    };

    this.leaveSaving.set(true);
    this.appointmentsApi.createDoctorLeave(doctorId, payload).subscribe({
      next: () => {
        this.leaveSaving.set(false);
        this.leaveForm.set({
          leaveDate: today(),
          startTime: '',
          endTime: '',
          reason: '',
        });
        this.messageService.add({
          severity: 'success',
          summary: 'Saved',
          detail: 'Leave recorded.',
        });
        this.loadAvailability();
      },
      error: (err: ApiError) => {
        this.leaveSaving.set(false);
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: err.message || 'Failed to record leave.',
        });
      },
    });
  }

  removeLeave(leave: DoctorLeave): void {
    const doctorId = this.availabilityDoctorId();
    if (!doctorId) return;
    this.confirmationService.confirm({
      header: 'Remove Leave',
      message: `Remove leave on ${leave.leaveDate}?`,
      icon: 'pi pi-exclamation-triangle',
      acceptButtonProps: { label: 'Remove', severity: 'danger' },
      rejectButtonProps: {
        label: 'Cancel',
        severity: 'secondary',
        outlined: true,
      },
      accept: () => {
        this.appointmentsApi.deleteDoctorLeave(doctorId, leave.id).subscribe({
          next: () => {
            this.messageService.add({
              severity: 'success',
              summary: 'Removed',
              detail: 'Leave removed.',
            });
            this.loadAvailability();
          },
          error: () =>
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail: 'Failed to remove leave.',
            }),
        });
      },
    });
  }
}
