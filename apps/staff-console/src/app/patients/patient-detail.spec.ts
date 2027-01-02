import { TestBed } from '@angular/core/testing';
import {
  ActivatedRoute,
  Router,
  convertToParamMap,
  provideRouter,
} from '@angular/router';
import { Subject, of, throwError } from 'rxjs';
import { ConfirmationService, MessageService } from 'primeng/api';
import { AuthService } from '@org/auth';
import { PatientDetail } from './patient-detail.js';
import { PatientsApiService, Patient } from './patients-api.service.js';
import { VitalsApiService, Vital } from '../vitals/vitals-api.service.js';
import {
  EncountersApiService,
  ClinicalNote,
  Diagnosis,
} from '../encounters/encounters-api.service.js';
import { AppointmentsApiService } from '../appointments/appointments-api.service.js';
import { AdmissionsApiService } from '../admissions/admissions-api.service.js';
import { OrdersApiService } from '../orders/orders-api.service.js';
import { signal } from '@angular/core';
import { BrandingService } from '../branding/branding.service.js';
import { InvoicesApiService } from '../billing/invoices-api.service.js';

describe('PatientDetail', () => {
  const patient: Patient = {
    id: 'patient-1',
    patientNo: 'PMI-1',
    firstName: 'Jane',
    lastName: 'Doe',
    gender: 'Female',
    allergies: 'Penicillin',
    isActive: true,
    createdAt: '2026-08-01T00:00:00Z',
    updatedAt: '2026-08-01T00:00:00Z',
  };

  function setup(
    permissions: string[],
    patientsApiOverrides: Partial<PatientsApiService> = {},
    vitalsApiOverrides: Partial<VitalsApiService> = {},
    encountersApiOverrides: Partial<EncountersApiService> = {},
  ) {
    const patientsApi = {
      getById: jest.fn().mockReturnValue(of(patient)),
      update: jest.fn().mockReturnValue(of(patient)),
      getIdLabelPdf: jest
        .fn()
        .mockReturnValue(
          of(new Blob(['%PDF-fake'], { type: 'application/pdf' })),
        ),
      ...patientsApiOverrides,
    } as unknown as PatientsApiService;
    const vitalsApi = {
      listByPatient: jest.fn().mockReturnValue(of([])),
      ...vitalsApiOverrides,
    } as unknown as VitalsApiService;
    const encountersApi = {
      getNotesByPatient: jest.fn().mockReturnValue(
        of({
          data: [],
          meta: { total: 0, page: 1, limit: 200, totalPages: 0 },
        }),
      ),
      getDiagnosesByPatient: jest.fn().mockReturnValue(
        of({
          data: [],
          meta: { total: 0, page: 1, limit: 200, totalPages: 0 },
        }),
      ),
      getPrescriptionsByPatient: jest.fn().mockReturnValue(
        of({
          data: [],
          meta: { total: 0, page: 1, limit: 200, totalPages: 0 },
        }),
      ),
      updateNote: jest.fn().mockReturnValue(of({})),
      deleteDiagnosis: jest.fn().mockReturnValue(of({ success: true })),
      deletePrescription: jest.fn().mockReturnValue(of({ success: true })),
      ...encountersApiOverrides,
    } as unknown as EncountersApiService;
    const appointmentsApi = {
      list: jest.fn().mockReturnValue(
        of({
          data: [],
          meta: { total: 0, page: 1, limit: 10, totalPages: 0 },
        }),
      ),
    } as unknown as AppointmentsApiService;
    const admissionsApi = {
      list: jest.fn().mockReturnValue(
        of({
          data: [],
          meta: { total: 0, page: 1, limit: 10, totalPages: 0 },
        }),
      ),
    } as unknown as AdmissionsApiService;
    const ordersApi = {
      list: jest.fn().mockReturnValue(
        of({
          data: [],
          meta: { total: 0, page: 1, limit: 10, totalPages: 0 },
        }),
      ),
      create: jest.fn().mockReturnValue(of({ id: 'order-1' })),
    } as unknown as OrdersApiService;
    const invoicesApi = {
      list: jest
        .fn()
        .mockReturnValue(of({ data: [], total: 0, page: 1, limit: 10 })),
    } as unknown as InvoicesApiService;
    const auth = {
      hasPermission: (p: string) => permissions.includes(p),
      currentUser: () => null,
    } as unknown as AuthService;
    const activatedRoute = {
      paramMap: of(convertToParamMap({ id: 'patient-1' })),
    } as unknown as ActivatedRoute;

    const branding = {
      displayName: signal('Vaidya Hospital'),
    } as unknown as BrandingService;

    TestBed.configureTestingModule({
      imports: [PatientDetail],
      providers: [
        provideRouter([]),
        MessageService,
        ConfirmationService,
        { provide: PatientsApiService, useValue: patientsApi },
        { provide: VitalsApiService, useValue: vitalsApi },
        { provide: EncountersApiService, useValue: encountersApi },
        { provide: AppointmentsApiService, useValue: appointmentsApi },
        { provide: AdmissionsApiService, useValue: admissionsApi },
        { provide: OrdersApiService, useValue: ordersApi },
        { provide: InvoicesApiService, useValue: invoicesApi },
        { provide: AuthService, useValue: auth },
        { provide: BrandingService, useValue: branding },
        { provide: ActivatedRoute, useValue: activatedRoute },
      ],
    });

    const fixture = TestBed.createComponent(PatientDetail);
    return {
      fixture,
      vitalsApi,
      encountersApi,
      patientsApi,
      appointmentsApi,
      admissionsApi,
      ordersApi,
      invoicesApi,
    };
  }

  it('loads vitals and encounter data when the user holds read permission', async () => {
    const { fixture, vitalsApi, encountersApi } = setup([
      'vitals.read',
      'encounter.read',
    ]);
    fixture.detectChanges();
    await fixture.whenStable();

    expect(vitalsApi.listByPatient).toHaveBeenCalledWith('patient-1');
    expect(encountersApi.getNotesByPatient).toHaveBeenCalledWith(
      'patient-1',
      200,
    );
    expect(encountersApi.getDiagnosesByPatient).toHaveBeenCalledWith(
      'patient-1',
      200,
    );
    expect(encountersApi.getPrescriptionsByPatient).toHaveBeenCalledWith(
      'patient-1',
      200,
    );
  });

  it('skips vitals/encounter loads when the user lacks read permission', async () => {
    const { fixture, vitalsApi, encountersApi } = setup([]);
    fixture.detectChanges();
    await fixture.whenStable();

    expect(vitalsApi.listByPatient).not.toHaveBeenCalled();
    expect(encountersApi.getNotesByPatient).not.toHaveBeenCalled();
  });

  it('shows a retryable error instead of a stuck loading title when the profile fails to load', async () => {
    const { fixture } = setup([], {
      getById: jest.fn().mockReturnValue(throwError(() => new Error('boom'))),
    });
    fixture.detectChanges();
    await fixture.whenStable();

    expect(fixture.componentInstance.loading()).toBe(false);
    expect(fixture.componentInstance.loadFailed()).toBe(true);
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Patient unavailable');
    expect(text).toContain("We couldn't load this patient profile");
    expect(text).toContain('Try again');
  });

  it('loads appointments, admissions, orders and invoices when the user holds read permission', async () => {
    const { fixture, appointmentsApi, admissionsApi, ordersApi, invoicesApi } =
      setup([
        'appointment.read',
        'admission.read',
        'order.read',
        'billing.manage',
      ]);
    fixture.detectChanges();
    await fixture.whenStable();

    expect(appointmentsApi.list).toHaveBeenCalledWith({
      patientId: 'patient-1',
      limit: 200,
    });
    expect(admissionsApi.list).toHaveBeenCalledWith({
      patientId: 'patient-1',
      limit: 200,
    });
    expect(ordersApi.list).toHaveBeenCalledWith({
      patientId: 'patient-1',
      limit: 200,
    });
    expect(invoicesApi.list).toHaveBeenCalledWith({
      patientId: 'patient-1',
      limit: 200,
    });
  });

  it('skips appointments/admissions/orders/invoices loads when the user lacks read permission', async () => {
    const { fixture, appointmentsApi, admissionsApi, ordersApi, invoicesApi } =
      setup([]);
    fixture.detectChanges();
    await fixture.whenStable();

    expect(appointmentsApi.list).not.toHaveBeenCalled();
    expect(admissionsApi.list).not.toHaveBeenCalled();
    expect(ordersApi.list).not.toHaveBeenCalled();
    expect(invoicesApi.list).not.toHaveBeenCalled();
  });

  it('navigates to Appointments with the patient pre-filled when booking', async () => {
    const { fixture } = setup([]);
    fixture.detectChanges();
    await fixture.whenStable();

    const router = TestBed.inject(Router);
    const navigateSpy = jest.spyOn(router, 'navigate').mockResolvedValue(true);

    fixture.componentInstance.bookAppointment(patient);

    expect(navigateSpy).toHaveBeenCalledWith(['/clinical/appointments'], {
      queryParams: {
        patientId: 'patient-1',
        firstName: 'Jane',
        lastName: 'Doe',
        contactNumber: undefined,
      },
    });
  });

  it('switches to the Notes tab and opens Add Note when starting an encounter', async () => {
    const { fixture } = setup(['encounter.read', 'encounter.manage']);
    fixture.detectChanges();
    await fixture.whenStable();

    fixture.componentInstance.startEncounter();

    expect(fixture.componentInstance.activeTab()).toBe('notes');
    expect(fixture.componentInstance.showNoteModal()).toBe(true);
  });

  it('pre-fills the edit form from the loaded patient and opens the modal', async () => {
    const { fixture } = setup([]);
    fixture.detectChanges();
    await fixture.whenStable();

    fixture.componentInstance.openEditModal();

    expect(fixture.componentInstance.showEditModal()).toBe(true);
    expect(fixture.componentInstance.editForm()).toEqual(
      expect.objectContaining({
        firstName: 'Jane',
        lastName: 'Doe',
        gender: 'Female',
        allergies: 'Penicillin',
      }),
    );
  });

  it('saves the edited profile and refreshes the displayed patient', async () => {
    const updated: Patient = { ...patient, firstName: 'Janet' };
    const { fixture, patientsApi } = setup([], {
      update: jest.fn().mockReturnValue(of(updated)),
    });
    fixture.detectChanges();
    await fixture.whenStable();

    fixture.componentInstance.openEditModal();
    fixture.componentInstance.editForm.set({
      ...fixture.componentInstance.editForm(),
      firstName: 'Janet',
    });
    fixture.componentInstance.submitEdit();

    expect(patientsApi.update).toHaveBeenCalledWith(
      'patient-1',
      expect.objectContaining({ firstName: 'Janet' }),
    );
    expect(fixture.componentInstance.patient()?.firstName).toBe('Janet');
    expect(fixture.componentInstance.showEditModal()).toBe(false);
  });

  it('pre-fills the insurance fields captured at intake into the edit form', async () => {
    const withInsurance: Patient = {
      ...patient,
      insuranceProvider: 'Star Health',
      insurancePolicyNumber: 'SH-001',
    };
    const { fixture } = setup([], {
      getById: jest.fn().mockReturnValue(of(withInsurance)),
    });
    fixture.detectChanges();
    await fixture.whenStable();

    fixture.componentInstance.openEditModal();

    expect(fixture.componentInstance.editForm()).toEqual(
      expect.objectContaining({
        insuranceProvider: 'Star Health',
        insurancePolicyNumber: 'SH-001',
      }),
    );
  });

  it('saves an updated allergies value', async () => {
    const updated: Patient = { ...patient, allergies: 'No known allergies' };
    const { fixture, patientsApi } = setup([], {
      update: jest.fn().mockReturnValue(of(updated)),
    });
    fixture.detectChanges();
    await fixture.whenStable();

    fixture.componentInstance.openEditModal();
    fixture.componentInstance.editForm.set({
      ...fixture.componentInstance.editForm(),
      allergies: 'No known allergies',
    });
    fixture.componentInstance.submitEdit();

    expect(patientsApi.update).toHaveBeenCalledWith(
      'patient-1',
      expect.objectContaining({ allergies: 'No known allergies' }),
    );
    expect(fixture.componentInstance.patient()?.allergies).toBe(
      'No known allergies',
    );
  });

  it('sends dateOfBirth/phoneNumber/email as undefined, not empty string, when cleared to blank', async () => {
    // Regression test: the backend's @IsOptional() on these fields only skips undefined/null,
    // not '' — UpdatePatientDto's @IsDateString/@Matches/@IsEmail reject an empty string with a
    // 400, so clearing a previously-filled field must never reach the API as ''.
    const withContact: Patient = {
      ...patient,
      dateOfBirth: '1990-01-01',
      phoneNumber: '9812345670',
      email: 'jane@example.com',
    };
    const { fixture, patientsApi } = setup([], {
      getById: jest.fn().mockReturnValue(of(withContact)),
    });
    fixture.detectChanges();
    await fixture.whenStable();

    fixture.componentInstance.openEditModal();
    fixture.componentInstance.editForm.set({
      ...fixture.componentInstance.editForm(),
      dateOfBirth: '',
      phoneNumber: '',
      email: '',
    });
    fixture.componentInstance.submitEdit();

    const payload = (patientsApi.update as jest.Mock).mock.calls[0][1];
    expect(payload.dateOfBirth).toBeUndefined();
    expect(payload.phoneNumber).toBeUndefined();
    expect(payload.email).toBeUndefined();
  });

  it('clears the saving flag and keeps the modal open when the edit save fails', async () => {
    const { fixture } = setup([], {
      update: jest.fn().mockReturnValue(throwError(() => new Error('boom'))),
    });
    fixture.detectChanges();
    await fixture.whenStable();

    fixture.componentInstance.openEditModal();
    fixture.componentInstance.submitEdit();

    expect(fixture.componentInstance.editSaving()).toBe(false);
    expect(fixture.componentInstance.showEditModal()).toBe(true);
  });

  it('paginates the notes list client-side, 10 per page', async () => {
    const manyNotes: ClinicalNote[] = Array.from({ length: 12 }, (_, i) => ({
      id: `note-${i}`,
      patientId: 'patient-1',
      doctorId: 'doctor-1',
      status: 'Final',
      createdAt: '2026-08-01T00:00:00Z',
      updatedAt: '2026-08-01T00:00:00Z',
    }));
    const encountersApi = {
      getNotesByPatient: jest.fn().mockReturnValue(
        of({
          data: manyNotes,
          meta: { total: 12, page: 1, limit: 200, totalPages: 1 },
        }),
      ),
      getDiagnosesByPatient: jest.fn().mockReturnValue(
        of({
          data: [],
          meta: { total: 0, page: 1, limit: 200, totalPages: 0 },
        }),
      ),
      getPrescriptionsByPatient: jest.fn().mockReturnValue(
        of({
          data: [],
          meta: { total: 0, page: 1, limit: 200, totalPages: 0 },
        }),
      ),
    } as unknown as EncountersApiService;
    TestBed.configureTestingModule({
      imports: [PatientDetail],
      providers: [
        provideRouter([]),
        MessageService,
        ConfirmationService,
        {
          provide: PatientsApiService,
          useValue: { getById: jest.fn().mockReturnValue(of(patient)) },
        },
        {
          provide: VitalsApiService,
          useValue: { listByPatient: jest.fn().mockReturnValue(of([])) },
        },
        { provide: EncountersApiService, useValue: encountersApi },
        {
          provide: AppointmentsApiService,
          useValue: {
            list: jest.fn().mockReturnValue(
              of({
                data: [],
                meta: { total: 0, page: 1, limit: 10, totalPages: 0 },
              }),
            ),
          },
        },
        {
          provide: AdmissionsApiService,
          useValue: {
            list: jest.fn().mockReturnValue(
              of({
                data: [],
                meta: { total: 0, page: 1, limit: 10, totalPages: 0 },
              }),
            ),
          },
        },
        {
          provide: OrdersApiService,
          useValue: {
            list: jest.fn().mockReturnValue(
              of({
                data: [],
                meta: { total: 0, page: 1, limit: 10, totalPages: 0 },
              }),
            ),
          },
        },
        {
          provide: InvoicesApiService,
          useValue: {
            list: jest
              .fn()
              .mockReturnValue(of({ data: [], total: 0, page: 1, limit: 10 })),
          },
        },
        {
          provide: AuthService,
          useValue: {
            hasPermission: (p: string) => p === 'encounter.read',
            currentUser: () => null,
          },
        },
        {
          provide: BrandingService,
          useValue: { displayName: signal('Vaidya Hospital') },
        },
        {
          provide: ActivatedRoute,
          useValue: { paramMap: of(convertToParamMap({ id: 'patient-1' })) },
        },
      ],
    });
    const fixture = TestBed.createComponent(PatientDetail);
    fixture.detectChanges();
    await fixture.whenStable();

    expect(fixture.componentInstance.pagedNotes()).toHaveLength(10);
    expect(fixture.componentInstance.pagedNotes()[0].id).toBe('note-0');

    fixture.componentInstance.notesFirst.set(10);

    expect(fixture.componentInstance.pagedNotes()).toHaveLength(2);
    expect(fixture.componentInstance.pagedNotes()[0].id).toBe('note-10');
  });

  it('opens Record Vitals blank when no prior vitals exist', async () => {
    const { fixture } = setup(['vitals.read', 'vitals.manage']);
    fixture.detectChanges();
    await fixture.whenStable();

    fixture.componentInstance.openVitalModal();

    expect(fixture.componentInstance.vitalForm()).toEqual({});
  });

  it('carries forward only height/weight from the most recent reading, not point-in-time measurements', async () => {
    const latestVital: Vital = {
      id: 'vital-1',
      patientId: 'patient-1',
      appointmentId: 'appt-old',
      height: 170,
      weight: 65,
      temperature: 37.1,
      pulse: 72,
      bpSystolic: 120,
      bpDiastolic: 80,
      respiratoryRate: 16,
      spO2: 98,
      painScale: 0,
      triageNotes: 'Stable',
      recordedAt: '2026-08-01T00:00:00Z',
      createdAt: '2026-08-01T00:00:00Z',
    };
    const { fixture } = setup(
      ['vitals.read', 'vitals.manage'],
      {},
      {
        listByPatient: jest.fn().mockReturnValue(of([latestVital])),
      },
    );
    fixture.detectChanges();
    await fixture.whenStable();

    fixture.componentInstance.openVitalModal();

    expect(fixture.componentInstance.vitalForm()).toEqual({
      height: 170,
      weight: 65,
    });
  });

  it('asks for confirmation before deleting a diagnosis, and reloads the list once confirmed', async () => {
    const { fixture, encountersApi } = setup(['encounter.read']);
    fixture.detectChanges();
    await fixture.whenStable();

    const confirmationService =
      fixture.debugElement.injector.get(ConfirmationService);
    const confirmSpy = jest.spyOn(confirmationService, 'confirm');

    const diagnosis = { id: 'diag-1', description: 'URTI' } as Diagnosis;
    fixture.componentInstance.removeDiagnosis(diagnosis);

    expect(confirmSpy).toHaveBeenCalled();
    expect(encountersApi.deleteDiagnosis).not.toHaveBeenCalled();

    // Simulate the user accepting the confirm dialog.
    confirmSpy.mock.calls[0][0].accept?.();

    expect(encountersApi.deleteDiagnosis).toHaveBeenCalledWith('diag-1');
    // Called once on initial load, once more after the confirmed delete.
    expect(encountersApi.getDiagnosesByPatient).toHaveBeenCalledTimes(2);
  });

  it('asks for confirmation before signing a note, and reloads the list once confirmed', async () => {
    const { fixture, encountersApi } = setup([
      'encounter.read',
      'encounter.manage',
    ]);
    fixture.detectChanges();
    await fixture.whenStable();

    const confirmationService =
      fixture.debugElement.injector.get(ConfirmationService);
    const confirmSpy = jest.spyOn(confirmationService, 'confirm');

    const note = { id: 'note-1', status: 'Draft' } as ClinicalNote;
    fixture.componentInstance.signNote(note);

    expect(confirmSpy).toHaveBeenCalled();
    expect(encountersApi.updateNote).not.toHaveBeenCalled();

    confirmSpy.mock.calls[0][0].accept?.();

    expect(encountersApi.updateNote).toHaveBeenCalledWith('note-1', {
      status: 'Signed',
    });
    // Called once on initial load, once more after the confirmed sign.
    expect(encountersApi.getNotesByPatient).toHaveBeenCalledTimes(2);
  });

  describe('Create Order', () => {
    it('seeds the form with one empty item row on open', () => {
      const { fixture } = setup(['order.read', 'order.manage']);
      fixture.detectChanges();

      fixture.componentInstance.openOrderModal();

      expect(fixture.componentInstance.orderForm().items).toEqual([
        { itemType: '', itemDescription: '', priority: 'Routine' },
      ]);
      expect(fixture.componentInstance.showOrderModal()).toBe(true);
    });

    it('adds and removes item rows', () => {
      const { fixture } = setup(['order.read', 'order.manage']);
      fixture.detectChanges();
      const component = fixture.componentInstance;
      component.openOrderModal();

      component.addOrderItem();
      expect(component.orderForm().items).toHaveLength(2);

      component.removeOrderItem(0);
      expect(component.orderForm().items).toHaveLength(1);
    });

    it('rejects submitting with an incomplete item', () => {
      const { fixture, ordersApi } = setup(['order.read', 'order.manage']);
      fixture.detectChanges();
      const component = fixture.componentInstance;
      component.openOrderModal();
      component.patchOrderItem(0, { itemType: 'Lab' }); // no itemDescription

      component.submitOrder();

      expect(ordersApi.create).not.toHaveBeenCalled();
    });

    it('places the order and reloads the orders list', () => {
      const { fixture, ordersApi } = setup(['order.read', 'order.manage']);
      fixture.detectChanges();
      const component = fixture.componentInstance;
      component.openOrderModal();
      component.patchOrderItem(0, {
        itemType: 'Lab',
        itemDescription: 'Complete Blood Count',
      });

      component.submitOrder();

      expect(ordersApi.create).toHaveBeenCalledWith({
        items: [
          {
            itemType: 'Lab',
            itemDescription: 'Complete Blood Count',
            priority: 'Routine',
          },
        ],
        patientId: 'patient-1',
      });
      expect(component.showOrderModal()).toBe(false);
      // Once on initial tab load, once more after the order is placed.
      expect(ordersApi.list).toHaveBeenCalledTimes(2);
    });

    it('surfaces an error and stops the spinner when placing the order fails', () => {
      const { fixture, ordersApi } = setup(['order.read', 'order.manage']);
      (ordersApi.create as jest.Mock).mockReturnValue(
        throwError(() => new Error('boom')),
      );
      fixture.detectChanges();
      const component = fixture.componentInstance;
      component.openOrderModal();
      component.patchOrderItem(0, { itemType: 'Lab', itemDescription: 'CBC' });

      component.submitOrder();

      expect(component.orderSaving()).toBe(false);
      expect(component.showOrderModal()).toBe(true);
    });
  });

  describe('printIdLabel', () => {
    let createObjectURLSpy: jest.Mock;
    let openSpy: jest.SpyInstance;

    beforeEach(() => {
      createObjectURLSpy = jest.fn().mockReturnValue('blob:fake-url');
      URL.createObjectURL = createObjectURLSpy;
      URL.revokeObjectURL = jest.fn();
      openSpy = jest.spyOn(window, 'open').mockReturnValue(null);
    });

    afterEach(() => {
      openSpy.mockRestore();
    });

    it('fetches the label PDF and opens it in a new tab as an object URL', async () => {
      const { fixture, patientsApi } = setup([]);
      fixture.detectChanges();
      await fixture.whenStable();

      fixture.componentInstance.printIdLabel();
      await fixture.whenStable();

      expect(patientsApi.getIdLabelPdf).toHaveBeenCalledWith('patient-1');
      expect(createObjectURLSpy).toHaveBeenCalled();
      expect(openSpy).toHaveBeenCalledWith('blob:fake-url', '_blank');
      expect(fixture.componentInstance.printingLabel()).toBe(false);
    });

    it('toasts an error and clears the loading flag when generating the label fails', async () => {
      const patientsApiOverrides = {
        getIdLabelPdf: jest
          .fn()
          .mockReturnValue(throwError(() => new Error('boom'))),
      };
      const { fixture } = setup([], patientsApiOverrides);
      fixture.detectChanges();
      await fixture.whenStable();

      fixture.componentInstance.printIdLabel();
      await fixture.whenStable();

      expect(fixture.componentInstance.printingLabel()).toBe(false);
      expect(openSpy).not.toHaveBeenCalled();
    });
  });

  describe('demographics toggle', () => {
    it('starts collapsed and toggles expanded state', async () => {
      const { fixture } = setup([]);
      fixture.detectChanges();
      await fixture.whenStable();

      expect(fixture.componentInstance.demographicsExpanded()).toBe(false);
      fixture.componentInstance.toggleDemographics();
      expect(fixture.componentInstance.demographicsExpanded()).toBe(true);
      fixture.componentInstance.toggleDemographics();
      expect(fixture.componentInstance.demographicsExpanded()).toBe(false);
    });
  });

  describe('orders tab label', () => {
    it('renders Diagnostic Orders when user lacks billing.manage', async () => {
      const { fixture } = setup(['order.read']);
      fixture.detectChanges();
      await fixture.whenStable();

      const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
      expect(text).toContain('Diagnostic Orders');
      expect(text).not.toContain('Billing & Orders');
    });

    it('renders Billing & Orders when user holds billing.manage', async () => {
      const { fixture } = setup(['order.read', 'billing.manage']);
      fixture.detectChanges();
      await fixture.whenStable();

      const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
      expect(text).toContain('Billing & Orders');
    });
  });

  describe('printRxSlip', () => {
    it('opens the Rx print preview modal and filters active prescriptions', async () => {
      const { fixture } = setup(['encounter.read']);
      fixture.detectChanges();
      await fixture.whenStable();

      fixture.componentInstance.prescriptions.set([
        {
          id: 'rx-1',
          patientId: 'patient-1',
          doctorId: 'doc-1',
          medicationName: 'Amoxicillin',
          dosage: '500mg',
          frequency: 'TDS',
          route: 'Oral',
          durationDays: 5,
          status: 'Active',
          createdAt: '2026-08-01T00:00:00Z',
          updatedAt: '2026-08-01T00:00:00Z',
        },
        {
          id: 'rx-2',
          patientId: 'patient-1',
          doctorId: 'doc-1',
          medicationName: 'Paracetamol',
          dosage: '650mg',
          frequency: 'BD',
          route: 'Oral',
          durationDays: 3,
          status: 'Cancelled',
          createdAt: '2026-08-01T00:00:00Z',
          updatedAt: '2026-08-01T00:00:00Z',
        },
      ]);

      fixture.componentInstance.openRxPrintModal();
      expect(fixture.componentInstance.showRxPrintModal()).toBe(true);
      expect(fixture.componentInstance.activePrescriptions()).toHaveLength(1);
      expect(
        fixture.componentInstance.activePrescriptions()[0].medicationName,
      ).toBe('Amoxicillin');
    });

    it('opens a print window with formatted prescription HTML and triggers print', async () => {
      const { fixture } = setup(['encounter.read']);
      fixture.detectChanges();
      await fixture.whenStable();

      fixture.componentInstance.patient.set(patient);
      fixture.componentInstance.prescriptions.set([
        {
          id: 'rx-1',
          patientId: 'patient-1',
          doctorId: 'doc-1',
          medicationName: 'Metformin',
          dosage: '500mg',
          frequency: 'BD',
          route: 'Oral',
          durationDays: 30,
          status: 'Active',
          createdAt: '2026-08-01T00:00:00Z',
          updatedAt: '2026-08-01T00:00:00Z',
        },
      ]);

      const mockDoc = {
        open: jest.fn(),
        write: jest.fn(),
        close: jest.fn(),
      };
      const mockWin = {
        document: mockDoc,
      };
      jest.spyOn(window, 'open').mockReturnValue(mockWin as unknown as Window);

      fixture.componentInstance.printRxSlip();

      expect(window.open).toHaveBeenCalledWith(
        '',
        '_blank',
        'width=800,height=900',
      );
      expect(mockDoc.open).toHaveBeenCalled();
      expect(mockDoc.write).toHaveBeenCalled();
      const writtenHtml = (mockDoc.write as jest.Mock).mock.calls[0][0];
      expect(writtenHtml).toContain('Metformin');
      expect(writtenHtml).toContain('Jane Doe');
      expect(writtenHtml).toContain('PMI-1');
      expect(writtenHtml).toContain('Prescription Slip');
      expect(mockDoc.close).toHaveBeenCalled();
    });

    it('falls back to window.print if popup is blocked', async () => {
      const { fixture } = setup(['encounter.read']);
      fixture.detectChanges();
      await fixture.whenStable();

      fixture.componentInstance.patient.set(patient);
      jest.spyOn(window, 'open').mockReturnValue(null);
      const printSpy = jest
        .spyOn(window, 'print')
        .mockImplementation(() => undefined);

      fixture.componentInstance.printRxSlip();

      expect(printSpy).toHaveBeenCalled();
    });
  });

  describe('Portal Invite', () => {
    const inviteResponse = {
      id: 'acc-1',
      accountType: 'patient' as const,
      username: 'pmi-1',
      email: 'jane@example.com',
      displayName: 'Jane Doe',
      isActive: true,
      needsPasswordUpdate: true,
      patientId: 'patient-1',
      initialPassword: 'OneTimeSecretPassword!',
    };

    it('shows the Portal Invite button only when user holds patients.portal-invite', async () => {
      const { fixture } = setup([]);
      fixture.detectChanges();
      await fixture.whenStable();
      expect((fixture.nativeElement as HTMLElement).textContent).not.toContain(
        'Portal Invite',
      );
    });

    it('renders the Portal Invite button when user holds patients.portal-invite', async () => {
      const { fixture } = setup(['patients.portal-invite']);
      fixture.detectChanges();
      await fixture.whenStable();
      expect((fixture.nativeElement as HTMLElement).textContent).toContain(
        'Portal Invite',
      );
    });

    it('pre-fills username and email when opening the modal', async () => {
      const withEmail: Patient = { ...patient, email: 'jane@example.com' };
      const { fixture } = setup(['patients.portal-invite'], {
        getById: jest.fn().mockReturnValue(of(withEmail)),
      });
      fixture.detectChanges();
      await fixture.whenStable();

      fixture.componentInstance.openPortalInviteModal();

      expect(fixture.componentInstance.showPortalInviteModal()).toBe(true);
      expect(fixture.componentInstance.portalInviteForm()).toEqual({
        username: 'pmi-1',
        email: 'jane@example.com',
      });
      expect(fixture.componentInstance.portalInviteResult()).toBeNull();
    });

    it('submits the invite, sends undefined for blank email, and keeps the one-time password in the modal', async () => {
      const inviteToPortal = jest.fn().mockReturnValue(of(inviteResponse));
      const { fixture } = setup(['patients.portal-invite'], { inviteToPortal });
      fixture.detectChanges();
      await fixture.whenStable();

      fixture.componentInstance.openPortalInviteModal();
      fixture.componentInstance.portalInviteForm.set({
        username: ' pmi-1 ',
        email: '',
      });
      fixture.componentInstance.submitPortalInvite();

      expect(inviteToPortal).toHaveBeenCalledWith('patient-1', {
        username: 'pmi-1',
        email: undefined,
      });
      expect(fixture.componentInstance.portalInviteSaving()).toBe(false);
      expect(fixture.componentInstance.showPortalInviteModal()).toBe(true);
      expect(
        fixture.componentInstance.portalInviteResult()?.initialPassword,
      ).toBe('OneTimeSecretPassword!');
    });

    it('copies the one-time password to clipboard and clears state on close', async () => {
      const inviteToPortal = jest.fn().mockReturnValue(of(inviteResponse));
      const { fixture } = setup(['patients.portal-invite'], { inviteToPortal });
      const writeText = jest.fn().mockResolvedValue(undefined);
      Object.defineProperty(navigator, 'clipboard', {
        value: { writeText },
        configurable: true,
      });

      fixture.detectChanges();
      await fixture.whenStable();
      fixture.componentInstance.openPortalInviteModal();
      fixture.componentInstance.submitPortalInvite();
      fixture.componentInstance.copyPortalPassword();

      expect(writeText).toHaveBeenCalledWith('OneTimeSecretPassword!');
      expect(fixture.componentInstance.portalPasswordCopied()).toBe(true);

      fixture.componentInstance.closePortalInviteModal();
      expect(fixture.componentInstance.showPortalInviteModal()).toBe(false);
      expect(fixture.componentInstance.portalInviteResult()).toBeNull();
      expect(fixture.componentInstance.portalPasswordCopied()).toBe(false);
    });

    it('clears saving flag and keeps modal open when portal invite fails', async () => {
      const inviteToPortal = jest
        .fn()
        .mockReturnValue(throwError(() => new Error('boom')));
      const { fixture } = setup(['patients.portal-invite'], { inviteToPortal });
      fixture.detectChanges();
      await fixture.whenStable();

      fixture.componentInstance.openPortalInviteModal();
      fixture.componentInstance.submitPortalInvite();

      expect(fixture.componentInstance.portalInviteSaving()).toBe(false);
      expect(fixture.componentInstance.showPortalInviteModal()).toBe(true);
      expect(fixture.componentInstance.portalInviteResult()).toBeNull();
    });
  });

  describe('Accessibility', () => {
    it('announces the patient loading state and hides the decorative spinner', () => {
      const pendingPatient = new Subject<Patient>();
      const { fixture } = setup([], {
        getById: jest.fn().mockReturnValue(pendingPatient.asObservable()),
      });

      fixture.detectChanges();

      const host = fixture.nativeElement as HTMLElement;
      const status = host.querySelector(
        'div[role="status"][aria-label="Loading patient profile"]',
      );
      expect(status).not.toBeNull();
      expect(
        status?.querySelector('i.pi-spinner')?.getAttribute('aria-hidden'),
      ).toBe('true');
    });

    it('hides decorative icons in the allergy alert, demographics toggle and tab bar', async () => {
      const { fixture } = setup([
        'appointment.read',
        'admission.read',
        'vitals.read',
        'encounter.read',
        'billing.manage',
      ]);
      fixture.detectChanges();
      await fixture.whenStable();

      const host = fixture.nativeElement as HTMLElement;
      const allergyAlertIcon = host.querySelector(
        'div[role="alert"] i.pi-exclamation-triangle',
      );
      expect(allergyAlertIcon?.getAttribute('aria-hidden')).toBe('true');

      const chevron = host.querySelector('button i.pi-chevron-down');
      expect(chevron?.getAttribute('aria-hidden')).toBe('true');

      const tabIcons = Array.from(host.querySelectorAll('p-tab i.pi'));
      expect(tabIcons).toHaveLength(7);
      expect(
        tabIcons.every((icon) => icon.getAttribute('aria-hidden') === 'true'),
      ).toBe(true);
    });

    it('announces the clinical notes loading state and hides its spinner', () => {
      const pendingNotes = new Subject<{
        data: ClinicalNote[];
        meta: {
          total: number;
          page: number;
          limit: number;
          totalPages: number;
        };
      }>();
      const { fixture } = setup(
        ['encounter.read'],
        {},
        {},
        {
          getNotesByPatient: jest
            .fn()
            .mockReturnValue(pendingNotes.asObservable()),
        },
      );
      fixture.detectChanges();
      fixture.componentInstance.activeTab.set('notes');
      fixture.detectChanges();

      const host = fixture.nativeElement as HTMLElement;
      const status = host.querySelector(
        'div[role="status"][aria-label="Loading clinical notes"]',
      );
      expect(status).not.toBeNull();
      expect(
        status?.querySelector('i.pi-spinner')?.getAttribute('aria-hidden'),
      ).toBe('true');
    });

    it('hides the empty-notes placeholder icon from assistive technology', async () => {
      const { fixture } = setup(['encounter.read']);
      fixture.detectChanges();
      fixture.componentInstance.activeTab.set('notes');
      fixture.detectChanges();
      await fixture.whenStable();

      const host = fixture.nativeElement as HTMLElement;
      expect(
        host.querySelector('i.pi-file.text-4xl')?.getAttribute('aria-hidden'),
      ).toBe('true');
    });

    it('hides the lock icon beside a signed note from assistive technology', async () => {
      const signedNote = {
        id: 'note-1',
        patientId: 'patient-1',
        doctorId: 'doctor-1',
        status: 'Signed',
        createdAt: '2026-08-01T00:00:00Z',
        updatedAt: '2026-08-01T00:00:00Z',
      } as ClinicalNote;
      const { fixture } = setup(
        ['encounter.read', 'encounter.manage'],
        {},
        {},
        {
          getNotesByPatient: jest.fn().mockReturnValue(
            of({
              data: [signedNote],
              meta: { total: 1, page: 1, limit: 200, totalPages: 1 },
            }),
          ),
        },
      );
      fixture.detectChanges();
      fixture.componentInstance.activeTab.set('notes');
      fixture.detectChanges();
      await fixture.whenStable();

      const host = fixture.nativeElement as HTMLElement;
      expect(
        host.querySelector('span i.pi-lock')?.getAttribute('aria-hidden'),
      ).toBe('true');
    });

    it('associates the order-item Type, Priority and Description labels with their controls', () => {
      const { fixture } = setup(['order.read', 'order.manage']);
      fixture.detectChanges();
      fixture.componentInstance.openOrderModal();
      fixture.detectChanges();

      const host = fixture.nativeElement as HTMLElement;
      const labelFor = (text: string) =>
        Array.from(host.querySelectorAll('label')).find(
          (label) => label.textContent?.trim() === text,
        );

      expect(labelFor('Type')?.getAttribute('for')).toBe('orderItemType-0');
      expect(labelFor('Priority')?.getAttribute('for')).toBe(
        'orderItemPriority-0',
      );
      expect(labelFor('Description')?.getAttribute('for')).toBe(
        'orderItemDesc-0',
      );
      expect(host.querySelector('#orderItemType-0')).not.toBeNull();
      expect(host.querySelector('#orderItemPriority-0')).not.toBeNull();
      expect(host.querySelector('#orderItemDesc-0')).not.toBeNull();
    });

    it('hides the allergy icon in the prescription slip preview', async () => {
      const { fixture } = setup(['encounter.read']);
      fixture.detectChanges();
      await fixture.whenStable();

      fixture.componentInstance.showRxPrintModal.set(true);
      fixture.detectChanges();

      const host = fixture.nativeElement as HTMLElement;
      const slipIcon = host.querySelector(
        '#rx-slip-content i.pi-exclamation-triangle',
      );
      expect(slipIcon?.getAttribute('aria-hidden')).toBe('true');
    });

    it('marks the one-time password warning as an alert and hides its icon', async () => {
      const inviteResponse = {
        id: 'acc-1',
        accountType: 'patient' as const,
        username: 'pmi-1',
        email: 'jane@example.com',
        displayName: 'Jane Doe',
        isActive: true,
        needsPasswordUpdate: true,
        patientId: 'patient-1',
        initialPassword: 'OneTimeSecretPassword!',
      };
      const { fixture } = setup(['patients.portal-invite'], {
        inviteToPortal: jest.fn().mockReturnValue(of(inviteResponse)),
      });
      fixture.detectChanges();
      await fixture.whenStable();

      fixture.componentInstance.openPortalInviteModal();
      fixture.componentInstance.submitPortalInvite();
      fixture.detectChanges();

      const host = fixture.nativeElement as HTMLElement;
      const inviteAlert = Array.from(
        host.querySelectorAll('[role="alert"]'),
      ).find((element) =>
        element.textContent?.includes('one-time initial password'),
      );
      expect(inviteAlert).toBeDefined();
      expect(
        inviteAlert
          ?.querySelector('i.pi-exclamation-triangle')
          ?.getAttribute('aria-hidden'),
      ).toBe('true');
    });
  });
});
