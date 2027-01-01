import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { MessageService } from 'primeng/api';
import { ApiError } from '@org/api-client';
import { AuthService } from '@org/auth';
import { DirectoryResolverService } from '../directory/directory-resolver.service.js';
import {
  Patient,
  PatientsApiService,
} from '../patients/patients-api.service.js';
import { GrievancesList } from './grievances-list.js';
import { PrivacyApiService } from './privacy-api.service.js';
import { Grievance } from './privacy.model.js';

const baseGrievance: Grievance = {
  id: 'gr-1',
  patientId: 'patient-1',
  subject: 'Billing desk behaviour',
  description: 'Staff were rude',
  status: 'Open',
  requesterName: 'Asha Rao',
  requesterRelationship: 'Self',
  requesterContact: '9876543210',
  resolution: null,
  resolvedBy: null,
  resolvedAt: null,
  createdBy: 'account-1',
  updatedBy: 'account-1',
  createdAt: '2027-01-01T10:00:00.000Z',
  updatedAt: '2027-01-01T10:00:00.000Z',
};

const patient: Patient = {
  id: 'patient-1',
  patientNo: 'PAT-0001',
  firstName: 'Asha',
  lastName: 'Rao',
  gender: 'Female',
  phoneNumber: '9876543210',
  isActive: true,
  createdAt: '',
  updatedAt: '',
};

describe('GrievancesList', () => {
  function setup(
    options: {
      canManage?: boolean;
      privacyOverrides?: Partial<PrivacyApiService>;
      listResult?: Grievance[];
    } = {},
  ) {
    const canManage = options.canManage ?? true;
    const privacyApi = {
      listGrievances: jest.fn().mockReturnValue(
        of({
          data: options.listResult ?? [],
          meta: {
            total: (options.listResult ?? []).length,
            page: 1,
            limit: 20,
            totalPages: 1,
          },
        }),
      ),
      getGrievance: jest.fn().mockReturnValue(of(baseGrievance)),
      createGrievance: jest.fn().mockReturnValue(of(baseGrievance)),
      updateGrievance: jest
        .fn()
        .mockReturnValue(of({ ...baseGrievance, status: 'InProgress' })),
      ...options.privacyOverrides,
    } as unknown as PrivacyApiService;
    const patientsApi = {
      search: jest.fn().mockReturnValue(
        of({
          data: [patient],
          meta: { total: 1, page: 1, limit: 10, totalPages: 1 },
        }),
      ),
    } as unknown as PatientsApiService;
    const messageService = { add: jest.fn() } as unknown as MessageService;
    const auth = {
      hasPermission: (permission: string) =>
        permission === 'privacy.manage' ? canManage : false,
    } as unknown as AuthService;
    const directoryResolver = {
      resolve: jest.fn().mockReturnValue(of('Asha Rao (PAT-0001)')),
    } as unknown as DirectoryResolverService;

    TestBed.configureTestingModule({
      imports: [GrievancesList],
      providers: [
        { provide: PrivacyApiService, useValue: privacyApi },
        { provide: PatientsApiService, useValue: patientsApi },
        { provide: MessageService, useValue: messageService },
        { provide: AuthService, useValue: auth },
        { provide: DirectoryResolverService, useValue: directoryResolver },
      ],
    });

    const fixture = TestBed.createComponent(GrievancesList);
    return { fixture, privacyApi, patientsApi, messageService };
  }

  it('loads the first page on init and exposes privacy.manage gating', async () => {
    const { fixture, privacyApi } = setup();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(privacyApi.listGrievances).toHaveBeenCalledWith({
      page: 1,
      limit: 20,
    });
    expect(fixture.componentInstance.canManage).toBe(true);
  });

  it('hides create/update controls when the user only has privacy.read', async () => {
    const { fixture } = setup({
      canManage: false,
      listResult: [baseGrievance],
    });
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(fixture.componentInstance.canManage).toBe(false);
    expect(text).not.toContain('New Grievance');
    expect(text).not.toContain('Update');
    expect(text).toContain('Grievances');
  });

  it('filters by status and resets the filter', async () => {
    const { fixture, privacyApi } = setup();
    fixture.detectChanges();
    await fixture.whenStable();

    fixture.componentInstance.statusFilter.set('Resolved');
    fixture.componentInstance.applyFilters();
    expect(privacyApi.listGrievances).toHaveBeenLastCalledWith({
      page: 1,
      limit: 20,
      status: 'Resolved',
    });

    fixture.componentInstance.resetFilters();
    expect(fixture.componentInstance.statusFilter()).toBeNull();
    expect(privacyApi.listGrievances).toHaveBeenLastCalledWith({
      page: 1,
      limit: 20,
    });
  });

  it('searches patients, selects one, and records a trimmed grievance payload', async () => {
    const { fixture, privacyApi, patientsApi } = setup();
    fixture.detectChanges();
    await fixture.whenStable();

    fixture.componentInstance.openCreateModal();
    fixture.componentInstance.patientSearchQuery.set('Asha');
    fixture.componentInstance.searchPatients();
    await fixture.whenStable();

    expect(patientsApi.search).toHaveBeenCalledWith({
      page: 1,
      limit: 10,
      q: 'Asha',
    });
    fixture.componentInstance.selectPatient(patient);

    fixture.componentInstance.createForm.set({
      patientId: patient.id,
      subject: ' Billing desk behaviour ',
      description: ' Staff were rude ',
      requesterName: ' Asha Rao ',
      requesterRelationship: ' Self ',
      requesterContact: ' 9876543210 ',
    });
    fixture.componentInstance.submitCreate();
    await fixture.whenStable();

    expect(privacyApi.createGrievance).toHaveBeenCalledWith({
      patientId: 'patient-1',
      subject: 'Billing desk behaviour',
      description: 'Staff were rude',
      requesterName: 'Asha Rao',
      requesterRelationship: 'Self',
      requesterContact: '9876543210',
    });
    expect(fixture.componentInstance.showCreateModal()).toBe(false);
    expect(privacyApi.listGrievances).toHaveBeenCalledTimes(2);
  });

  it('blocks creation with a validation error when required fields are missing', async () => {
    const { fixture, privacyApi } = setup();
    fixture.detectChanges();
    await fixture.whenStable();

    fixture.componentInstance.openCreateModal();
    fixture.componentInstance.submitCreate();

    expect(fixture.componentInstance.createError()).toContain(
      'Select a patient',
    );
    expect(privacyApi.createGrievance).not.toHaveBeenCalled();
  });

  it('shows the backend error and stops saving when creation fails', async () => {
    const { fixture } = setup({
      privacyOverrides: {
        createGrievance: jest
          .fn()
          .mockReturnValue(
            throwError(
              () =>
                ({ status: 400, message: 'Subject is required' }) as ApiError,
            ),
          ),
      },
    });
    fixture.detectChanges();
    await fixture.whenStable();

    fixture.componentInstance.openCreateModal();
    fixture.componentInstance.createForm.set({
      patientId: 'patient-1',
      subject: 'Billing',
      description: 'Rude',
      requesterName: 'Asha Rao',
    });
    fixture.componentInstance.submitCreate();
    await fixture.whenStable();

    expect(fixture.componentInstance.createSaving()).toBe(false);
    expect(fixture.componentInstance.createError()).toBe('Subject is required');
  });

  it('loads a grievance by id, requires resolution for terminal states, and updates it', async () => {
    const { fixture, privacyApi } = setup();
    fixture.detectChanges();
    await fixture.whenStable();

    fixture.componentInstance.openDetail(baseGrievance);
    await fixture.whenStable();

    expect(privacyApi.getGrievance).toHaveBeenCalledWith('gr-1');
    expect(fixture.componentInstance.selected()?.status).toBe('Open');
    expect(
      fixture.componentInstance.detailStatusOptions().map((o) => o.value),
    ).toEqual(['InProgress', 'Resolved', 'Rejected']);
    expect(fixture.componentInstance.detailForm().status).toBe('InProgress');

    fixture.componentInstance.setDetailStatus('Resolved');
    expect(fixture.componentInstance.requiresResolution()).toBe(true);
    fixture.componentInstance.setDetailResolution('   ');
    fixture.componentInstance.submitUpdate();
    expect(fixture.componentInstance.detailError()).toContain(
      'A resolution is required',
    );
    expect(privacyApi.updateGrievance).not.toHaveBeenCalled();

    fixture.componentInstance.setDetailResolution(' Apology issued ');
    fixture.componentInstance.submitUpdate();
    await fixture.whenStable();

    expect(privacyApi.updateGrievance).toHaveBeenCalledWith('gr-1', {
      status: 'Resolved',
      resolution: 'Apology issued',
    });
    expect(fixture.componentInstance.showDetailModal()).toBe(false);
    expect(privacyApi.listGrievances).toHaveBeenCalledTimes(2);
  });

  it('does not allow terminal grievances to advance', async () => {
    const terminal = {
      ...baseGrievance,
      status: 'Resolved' as const,
      resolution: 'Apology issued',
      resolvedBy: 'account-2',
      resolvedAt: '2027-01-02T10:00:00.000Z',
    };
    const { fixture, privacyApi } = setup({
      privacyOverrides: {
        getGrievance: jest.fn().mockReturnValue(of(terminal)),
      },
    });
    fixture.detectChanges();
    await fixture.whenStable();

    fixture.componentInstance.openDetail(terminal);
    await fixture.whenStable();

    expect(fixture.componentInstance.canAdvanceStatus()).toBe(false);
    expect(fixture.componentInstance.detailStatusOptions()).toEqual([]);
    fixture.componentInstance.submitUpdate();
    expect(privacyApi.updateGrievance).not.toHaveBeenCalled();
  });

  it('resets loading and toasts when the list request fails', async () => {
    const { fixture, messageService } = setup({
      privacyOverrides: {
        listGrievances: jest
          .fn()
          .mockReturnValue(throwError(() => new Error('network'))),
      },
    });
    fixture.detectChanges();
    await fixture.whenStable();

    expect(fixture.componentInstance.loading()).toBe(false);
    expect(messageService.add).toHaveBeenCalledWith(
      expect.objectContaining({ severity: 'error' }),
    );
  });
});
