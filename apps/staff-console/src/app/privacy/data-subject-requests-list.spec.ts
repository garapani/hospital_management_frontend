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
import { DataSubjectRequestsList } from './data-subject-requests-list.js';
import { PrivacyApiService } from './privacy-api.service.js';
import { DataSubjectRequest } from './privacy.model.js';

const baseRequest: DataSubjectRequest = {
  id: 'dsr-1',
  patientId: 'patient-1',
  requestType: 'Access',
  status: 'Open',
  requesterName: 'Asha Rao',
  requesterRelationship: 'Self',
  requesterContact: '9876543210',
  description: 'Copy of records',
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

describe('DataSubjectRequestsList', () => {
  function setup(
    options: {
      canManage?: boolean;
      privacyOverrides?: Partial<PrivacyApiService>;
      listResult?: Partial<DataSubjectRequest>[];
    } = {},
  ) {
    const canManage = options.canManage ?? true;
    const privacyApi = {
      listDataSubjectRequests: jest.fn().mockReturnValue(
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
      getDataSubjectRequest: jest.fn().mockReturnValue(of(baseRequest)),
      createDataSubjectRequest: jest.fn().mockReturnValue(of(baseRequest)),
      updateDataSubjectRequest: jest
        .fn()
        .mockReturnValue(of({ ...baseRequest, status: 'InProgress' })),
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
      imports: [DataSubjectRequestsList],
      providers: [
        { provide: PrivacyApiService, useValue: privacyApi },
        { provide: PatientsApiService, useValue: patientsApi },
        { provide: MessageService, useValue: messageService },
        { provide: AuthService, useValue: auth },
        { provide: DirectoryResolverService, useValue: directoryResolver },
      ],
    });

    const fixture = TestBed.createComponent(DataSubjectRequestsList);
    return { fixture, privacyApi, patientsApi, messageService };
  }

  it('loads the first page on init and exposes privacy.manage gating', async () => {
    const { fixture, privacyApi } = setup();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(privacyApi.listDataSubjectRequests).toHaveBeenCalledWith({
      page: 1,
      limit: 20,
    });
    expect(fixture.componentInstance.canManage).toBe(true);
  });

  it('hides create/update controls when the user only has privacy.read', async () => {
    const { fixture } = setup({
      canManage: false,
      listResult: [baseRequest],
    });
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(fixture.componentInstance.canManage).toBe(false);
    expect(text).not.toContain('New Request');
    expect(text).toContain('Data Subject Requests');
    expect(text).not.toContain('Update');
  });

  it('refreshes the list with status/type filters and resets them', async () => {
    const { fixture, privacyApi } = setup();
    fixture.detectChanges();
    await fixture.whenStable();

    fixture.componentInstance.statusFilter.set('Open');
    fixture.componentInstance.requestTypeFilter.set('Correction');
    fixture.componentInstance.applyFilters();
    expect(privacyApi.listDataSubjectRequests).toHaveBeenLastCalledWith({
      page: 1,
      limit: 20,
      status: 'Open',
      requestType: 'Correction',
    });

    fixture.componentInstance.resetFilters();
    expect(fixture.componentInstance.statusFilter()).toBeNull();
    expect(fixture.componentInstance.requestTypeFilter()).toBeNull();
    expect(fixture.componentInstance.firstRecord()).toBe(0);
    expect(privacyApi.listDataSubjectRequests).toHaveBeenLastCalledWith({
      page: 1,
      limit: 20,
    });
  });

  it('searches patients, selects one, and records a trimmed request payload', async () => {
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
    expect(fixture.componentInstance.patientResults()).toEqual([patient]);

    fixture.componentInstance.selectPatient(patient);
    expect(fixture.componentInstance.selectedPatient()).toEqual(patient);
    expect(fixture.componentInstance.patientResults()).toEqual([]);

    fixture.componentInstance.createForm.set({
      patientId: patient.id,
      requestType: 'Correction',
      requesterName: ' Asha Rao ',
      requesterRelationship: '   ',
      requesterContact: ' 9876543210 ',
      description: ' Fix surname ',
    });
    fixture.componentInstance.submitCreate();
    await fixture.whenStable();

    expect(privacyApi.createDataSubjectRequest).toHaveBeenCalledWith({
      patientId: 'patient-1',
      requestType: 'Correction',
      requesterName: 'Asha Rao',
      requesterContact: '9876543210',
      description: 'Fix surname',
    });
    expect(fixture.componentInstance.showCreateModal()).toBe(false);
    expect(privacyApi.listDataSubjectRequests).toHaveBeenCalledTimes(2);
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
    expect(privacyApi.createDataSubjectRequest).not.toHaveBeenCalled();
  });

  it('shows the backend error and stops saving when creation fails', async () => {
    const { fixture } = setup({
      privacyOverrides: {
        createDataSubjectRequest: jest
          .fn()
          .mockReturnValue(
            throwError(
              () => ({ status: 400, message: 'Patient not found' }) as ApiError,
            ),
          ),
      },
    });
    fixture.detectChanges();
    await fixture.whenStable();

    fixture.componentInstance.openCreateModal();
    fixture.componentInstance.createForm.set({
      patientId: 'patient-1',
      requestType: 'Access',
      requesterName: 'Asha Rao',
      description: 'Copy of records',
    });
    fixture.componentInstance.submitCreate();
    await fixture.whenStable();

    expect(fixture.componentInstance.createSaving()).toBe(false);
    expect(fixture.componentInstance.createError()).toBe('Patient not found');
    expect(fixture.componentInstance.showCreateModal()).toBe(true);
  });

  it('loads a request by id, requires a resolution for terminal states, and updates it', async () => {
    const { fixture, privacyApi } = setup();
    fixture.detectChanges();
    await fixture.whenStable();

    fixture.componentInstance.openDetail(baseRequest as DataSubjectRequest);
    await fixture.whenStable();

    expect(privacyApi.getDataSubjectRequest).toHaveBeenCalledWith('dsr-1');
    expect(fixture.componentInstance.selected()?.status).toBe('Open');
    expect(
      fixture.componentInstance.detailStatusOptions().map((o) => o.value),
    ).toEqual(['InProgress', 'Completed', 'Rejected']);
    expect(fixture.componentInstance.detailForm().status).toBe('InProgress');

    fixture.componentInstance.setDetailStatus('Completed');
    expect(fixture.componentInstance.requiresResolution()).toBe(true);
    fixture.componentInstance.setDetailResolution('   ');
    fixture.componentInstance.submitUpdate();
    expect(fixture.componentInstance.detailError()).toContain(
      'A resolution is required',
    );
    expect(privacyApi.updateDataSubjectRequest).not.toHaveBeenCalled();

    fixture.componentInstance.setDetailResolution(' Corrected in PMI ');
    fixture.componentInstance.submitUpdate();
    await fixture.whenStable();

    expect(privacyApi.updateDataSubjectRequest).toHaveBeenCalledWith('dsr-1', {
      status: 'Completed',
      resolution: 'Corrected in PMI',
    });
    expect(fixture.componentInstance.showDetailModal()).toBe(false);
    expect(privacyApi.listDataSubjectRequests).toHaveBeenCalledTimes(2);
  });

  it('does not allow terminal requests to advance and omits resolution for InProgress', async () => {
    const terminal = {
      ...baseRequest,
      status: 'Completed' as const,
      resolution: 'Done',
      resolvedBy: 'account-2',
      resolvedAt: '2027-01-02T10:00:00.000Z',
    };
    const { fixture, privacyApi } = setup({
      privacyOverrides: {
        getDataSubjectRequest: jest.fn().mockReturnValue(of(terminal)),
      },
    });
    fixture.detectChanges();
    await fixture.whenStable();

    fixture.componentInstance.openDetail(terminal);
    await fixture.whenStable();

    expect(fixture.componentInstance.canAdvanceStatus()).toBe(false);
    expect(fixture.componentInstance.detailStatusOptions()).toEqual([]);
    expect(fixture.componentInstance.detailForm().status).toBeNull();
    fixture.componentInstance.submitUpdate();
    expect(privacyApi.updateDataSubjectRequest).not.toHaveBeenCalled();

    const inProgress = {
      ...baseRequest,
      status: 'InProgress' as const,
    };
    fixture.componentInstance.selected.set(inProgress);
    fixture.componentInstance.setDetailStatus('Completed');
    fixture.componentInstance.setDetailResolution('Completed outcome');
    fixture.componentInstance.submitUpdate();
    await fixture.whenStable();
    expect(privacyApi.updateDataSubjectRequest).toHaveBeenCalledWith('dsr-1', {
      status: 'Completed',
      resolution: 'Completed outcome',
    });
  });

  it('resets loading and toasts when the list request fails', async () => {
    const { fixture, messageService } = setup({
      privacyOverrides: {
        listDataSubjectRequests: jest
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
