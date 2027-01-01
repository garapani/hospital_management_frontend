import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { AuthService } from '@org/auth';
import { PatientList } from './patient-list.js';
import { PatientsApiService, Patient } from './patients-api.service.js';

describe('PatientList', () => {
  const consentNotice = {
    version: 'v1',
    title: 'Patient Privacy and Consent Notice',
    body: 'We process your data to provide care.',
    contentHash: 'a'.repeat(64),
    effectiveFrom: '2027-01-01T00:00:00.000Z',
  };

  function setup(overrides: Partial<PatientsApiService> = {}) {
    const patientsApi = {
      search: jest.fn().mockReturnValue(
        of({
          data: [],
          meta: { total: 0, page: 1, limit: 10, totalPages: 0 },
        }),
      ),
      create: jest.fn().mockReturnValue(of({ id: 'patient-1' } as Patient)),
      checkDuplicates: jest.fn().mockReturnValue(of([])),
      getConsents: jest.fn().mockReturnValue(of([])),
      updateConsents: jest.fn().mockReturnValue(of([])),
      getConsentNotice: jest.fn().mockReturnValue(of(consentNotice)),
      ...overrides,
    } as unknown as PatientsApiService;
    const auth = { hasPermission: () => true } as unknown as AuthService;

    TestBed.configureTestingModule({
      imports: [PatientList],
      providers: [
        provideRouter([]),
        { provide: PatientsApiService, useValue: patientsApi },
        { provide: AuthService, useValue: auth },
      ],
    });

    const fixture = TestBed.createComponent(PatientList);
    return { fixture, patientsApi };
  }

  it('resets hasInsurance when the registration modal is (re)opened', () => {
    const { fixture } = setup();
    fixture.detectChanges();

    fixture.componentInstance.hasInsurance.set(true);
    fixture.componentInstance.openRegistration();

    expect(fixture.componentInstance.hasInsurance()).toBe(false);
  });

  it('sends the captured insurance fields when "Has Insurance?" is checked', async () => {
    const { fixture, patientsApi } = setup();
    fixture.detectChanges();

    fixture.componentInstance.hasInsurance.set(true);
    fixture.componentInstance.patientForm.set({
      firstName: 'Asha',
      lastName: 'Rao',
      gender: 'Female',
      insuranceProvider: 'Star Health',
      insurancePolicyNumber: 'SH-001',
      allowDuplicate: true,
    });
    await fixture.componentInstance.checkAndSubmit();

    expect(patientsApi.create).toHaveBeenCalledWith(
      expect.objectContaining({
        insuranceProvider: 'Star Health',
        insurancePolicyNumber: 'SH-001',
      }),
    );
  });

  it('strips insurance fields from the payload when "Has Insurance?" is unchecked, even if previously typed', async () => {
    const { fixture, patientsApi } = setup();
    fixture.detectChanges();

    fixture.componentInstance.hasInsurance.set(false);
    fixture.componentInstance.patientForm.set({
      firstName: 'Vikram',
      lastName: 'Nair',
      gender: 'Male',
      // Simulates a value left over from before the checkbox was unchecked.
      insuranceProvider: 'Stale Provider',
      allowDuplicate: true,
    });
    await fixture.componentInstance.checkAndSubmit();

    const payload = (patientsApi.create as jest.Mock).mock.calls[0][0];
    expect(payload.insuranceProvider).toBeUndefined();
    expect(payload.insurancePolicyNumber).toBeUndefined();
  });

  it('sends dateOfBirth/phoneNumber/email as undefined, not empty string, when left blank', async () => {
    // Regression test: the backend's @IsOptional() on these fields only skips undefined/null,
    // not '' — CreatePatientDto's @IsDateString/@Matches/@IsEmail reject an empty string with a
    // 400, so a blank form field must never reach the API as ''.
    const { fixture, patientsApi } = setup();
    fixture.detectChanges();

    fixture.componentInstance.patientForm.set({
      firstName: 'Ravi',
      lastName: 'Sharma',
      gender: 'Male',
      dateOfBirth: '',
      phoneNumber: '',
      email: '',
      allowDuplicate: true,
    });
    await fixture.componentInstance.checkAndSubmit();

    const payload = (patientsApi.create as jest.Mock).mock.calls[0][0];
    expect(payload.dateOfBirth).toBeUndefined();
    expect(payload.phoneNumber).toBeUndefined();
    expect(payload.email).toBeUndefined();
  });

  it('checks for duplicates using a family-shared phone number and lists the existing match without blocking registration', async () => {
    const existingMatch = {
      id: 'patient-1',
      patientNo: 'PAT-1',
      firstName: 'Ravi',
      lastName: 'Sharma',
      phoneNumber: '9812345670',
    } as Patient;
    const { fixture, patientsApi } = setup({
      checkDuplicates: jest.fn().mockReturnValue(of([existingMatch])),
    });
    fixture.detectChanges();

    fixture.componentInstance.patientForm.set({
      firstName: 'Kiran',
      lastName: 'Sharma',
      gender: 'Male',
      phoneNumber: '9812345670',
      allowDuplicate: false,
    });
    await fixture.componentInstance.checkAndSubmit();

    expect(patientsApi.checkDuplicates).toHaveBeenCalledWith(
      expect.objectContaining({
        firstName: 'Kiran',
        lastName: 'Sharma',
        phoneNumber: '9812345670',
      }),
    );
    expect(fixture.componentInstance.showDuplicateWarning()).toBe(true);
    expect(fixture.componentInstance.duplicateMatches()).toEqual([
      existingMatch,
    ]);
    expect(patientsApi.create).not.toHaveBeenCalled();

    fixture.componentInstance.proceedWithDuplicate();
    await fixture.whenStable();

    expect(patientsApi.create).toHaveBeenCalledWith(
      expect.objectContaining({
        firstName: 'Kiran',
        lastName: 'Sharma',
        phoneNumber: '9812345670',
        allowDuplicate: true,
      }),
    );
  });

  it('clears the search query and reloads page 1', async () => {
    const { fixture, patientsApi } = setup();
    fixture.detectChanges();
    await fixture.whenStable();

    fixture.componentInstance.searchQuery.set('Sharma');
    fixture.componentInstance.search();
    expect(patientsApi.search).toHaveBeenCalledWith(
      expect.objectContaining({ q: 'Sharma', page: 1 }),
    );

    fixture.componentInstance.clearSearch();
    expect(fixture.componentInstance.searchQuery()).toBe('');
    expect(fixture.componentInstance.firstRecord()).toBe(0);
    expect(patientsApi.search).toHaveBeenCalledWith(
      expect.objectContaining({ q: undefined, page: 1 }),
    );
  });

  it('captures all four explicit consent decisions, including DataSharing, in the registration payload', async () => {
    const { fixture, patientsApi } = setup();
    fixture.detectChanges();
    fixture.componentInstance.openRegistration();
    fixture.componentInstance.setRegistrationConsent('Registration', true);
    fixture.componentInstance.setRegistrationConsent('Treatment', true);
    fixture.componentInstance.setRegistrationConsent('DataSharing', true);
    fixture.componentInstance.patientForm.set({
      firstName: 'Asha',
      lastName: 'Rao',
      gender: 'Female',
      allowDuplicate: true,
    });

    await fixture.componentInstance.checkAndSubmit();

    expect(patientsApi.create).toHaveBeenCalledWith(
      expect.objectContaining({
        consents: [
          { consentType: 'Registration', granted: true },
          { consentType: 'Treatment', granted: true },
          { consentType: 'Marketing', granted: false },
          { consentType: 'DataSharing', granted: true },
        ],
      }),
    );
  });

  it('resets registration consent decisions to not granted when the registration modal is reopened', () => {
    const { fixture } = setup();
    fixture.detectChanges();
    fixture.componentInstance.openRegistration();
    fixture.componentInstance.setRegistrationConsent('Registration', true);
    fixture.componentInstance.setRegistrationConsent('Marketing', true);

    fixture.componentInstance.openRegistration();

    expect(fixture.componentInstance.registrationConsents()).toEqual({
      Registration: false,
      Treatment: false,
      Marketing: false,
      DataSharing: false,
    });
  });

  it('loads and displays the current versioned consent notice when registration opens', async () => {
    const { fixture, patientsApi } = setup();
    fixture.detectChanges();

    fixture.componentInstance.openRegistration();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(patientsApi.getConsentNotice).toHaveBeenCalled();
    expect(fixture.componentInstance.consentNotice()).toEqual(consentNotice);
    expect(fixture.componentInstance.consentNoticeLoading()).toBe(false);
    expect(fixture.componentInstance.consentNoticeError()).toBeNull();
  });

  it('shows an unavailable-notice error instead of recording consent when no notice is published', async () => {
    const { fixture, patientsApi } = setup({
      getConsentNotice: jest.fn().mockReturnValue(
        throwError(() => ({
          status: 404,
          message: 'No consent notice is currently published',
        })),
      ),
    });
    fixture.detectChanges();

    fixture.componentInstance.openRegistration();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(patientsApi.getConsentNotice).toHaveBeenCalled();
    expect(fixture.componentInstance.consentNotice()).toBeNull();
    expect(fixture.componentInstance.consentNoticeError()).toContain(
      'No consent notice is currently published',
    );
    expect(
      fixture.componentInstance.shortNoticeHash(consentNotice.contentHash),
    ).toBe('aaaaaaaaaaaa…');
  });

  it('loads a patient consents into the management modal and saves explicit changes', async () => {
    const patient = {
      id: 'patient-1',
      patientNo: 'PAT-1',
      firstName: 'Asha',
      lastName: 'Rao',
      gender: 'Female',
      isActive: true,
    } as Patient;
    const { fixture, patientsApi } = setup({
      getConsents: jest.fn().mockReturnValue(
        of([
          {
            consentType: 'Registration',
            granted: true,
            noticeVersion: 'v1',
            noticeContentHash: 'a'.repeat(64),
          },
          {
            consentType: 'Treatment',
            granted: true,
            noticeVersion: 'v1',
            noticeContentHash: 'a'.repeat(64),
          },
          {
            consentType: 'Marketing',
            granted: false,
            noticeVersion: null,
            noticeContentHash: null,
          },
          {
            consentType: 'DataSharing',
            granted: false,
            noticeVersion: 'v1',
            noticeContentHash: 'a'.repeat(64),
          },
        ]),
      ),
    });
    fixture.detectChanges();

    fixture.componentInstance.openConsents(patient);
    await fixture.whenStable();

    expect(patientsApi.getConsents).toHaveBeenCalledWith('patient-1');
    expect(patientsApi.getConsentNotice).toHaveBeenCalled();
    expect(fixture.componentInstance.showConsentsModal()).toBe(true);
    expect(fixture.componentInstance.consentNotice()).toEqual(consentNotice);
    expect(
      fixture.componentInstance.consentRow('Registration')?.noticeVersion,
    ).toBe('v1');
    expect(
      fixture.componentInstance.consentRow('Registration')?.noticeContentHash,
    ).toBe('a'.repeat(64));
    expect(fixture.componentInstance.consentForm()).toEqual({
      Registration: true,
      Treatment: true,
      Marketing: false,
      DataSharing: false,
    });

    fixture.componentInstance.setConsent('Marketing', true);
    fixture.componentInstance.saveConsents();
    await fixture.whenStable();

    expect(patientsApi.updateConsents).toHaveBeenCalledWith('patient-1', {
      consents: [
        { consentType: 'Registration', granted: true },
        { consentType: 'Treatment', granted: true },
        { consentType: 'Marketing', granted: true },
        { consentType: 'DataSharing', granted: false },
      ],
    });
    expect(fixture.componentInstance.showConsentsModal()).toBe(false);
  });

  it('closes the consent modal when loading fails instead of presenting empty decisions as editable', async () => {
    const patient = {
      id: 'patient-1',
      patientNo: 'PAT-1',
      firstName: 'Asha',
      lastName: 'Rao',
      gender: 'Female',
      isActive: true,
    } as Patient;
    const { fixture } = setup({
      getConsents: jest
        .fn()
        .mockReturnValue(throwError(() => new Error('boom'))),
    });
    fixture.detectChanges();

    fixture.componentInstance.openConsents(patient);
    await fixture.whenStable();

    expect(fixture.componentInstance.consentsLoading()).toBe(false);
    expect(fixture.componentInstance.showConsentsModal()).toBe(false);
  });
});
