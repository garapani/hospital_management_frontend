import { TestBed } from '@angular/core/testing';
import { Subject, of, throwError } from 'rxjs';
import { MessageService } from 'primeng/api';
import { AuthService } from '@org/auth';
import { ApiError } from '@org/api-client';
import { MarketingList } from './marketing-list.js';
import { MarketingApiService } from './marketing-api.service.js';
import { Patient, PatientsApiService } from '../patients/patients-api.service.js';
import { PatientReferral, ReferralSource } from './marketing.model.js';
import { DirectoryResolverService } from '../directory/directory-resolver.service.js';

describe('MarketingList', () => {
  const sampleSources: ReferralSource[] = [
    {
      id: 'src-1',
      name: 'City Clinic',
      sourceType: 'Doctor',
      isActive: true,
    },
    {
      id: 'src-2',
      name: 'Legacy Banner',
      sourceType: 'Advertising',
      isActive: false,
    },
  ];

  const sampleReferrals: PatientReferral[] = [
    {
      id: 'ref-1',
      patientId: 'patient-1',
      sourceId: 'src-1',
      referredByDoctorId: 'doc-1',
      referredAt: '2026-09-01T10:00:00.000Z',
      notes: 'Cardiology consult',
      recordedBy: 'user-1',
      createdAt: '2026-09-01T10:05:00.000Z',
    },
  ];

  const samplePatient: Patient = {
    id: 'patient-1',
    patientNo: 'PAT-001',
    firstName: 'Jane',
    lastName: 'Doe',
    gender: 'Female',
    isActive: true,
    createdAt: '2026-01-01',
    updatedAt: '2026-01-01',
  };

  function setup(permissions: string[] = ['marketing.read', 'marketing.manage', 'marketing.create']) {
    const api = {
      listSources: jest.fn().mockReturnValue(of(sampleSources)),
      createSource: jest.fn().mockReturnValue(of(sampleSources[0])),
      deactivateSource: jest.fn().mockReturnValue(of({ ...sampleSources[0], isActive: false })),
      reactivateSource: jest.fn().mockReturnValue(of({ ...sampleSources[1], isActive: true })),
      listReferrals: jest.fn().mockReturnValue(
        of({
          data: sampleReferrals,
          meta: { total: sampleReferrals.length, page: 1, limit: 20, totalPages: 1 },
        }),
      ),
      getReferral: jest.fn().mockReturnValue(of(sampleReferrals[0])),
      recordReferral: jest.fn().mockReturnValue(of(sampleReferrals[0])),
    } as unknown as MarketingApiService;

    const patientsApi = {
      search: jest.fn().mockReturnValue(
        of({ data: [samplePatient], meta: { total: 1, page: 1, limit: 10, totalPages: 1 } }),
      ),
    } as unknown as PatientsApiService;

    const messageService = { add: jest.fn() } as unknown as MessageService;

    const auth = {
      hasPermission: jest.fn((p: string) => permissions.includes(p)),
    } as unknown as AuthService;

    const directoryResolver = {
      resolve: jest.fn().mockReturnValue(of(null)),
    } as unknown as DirectoryResolverService;

    TestBed.configureTestingModule({
      imports: [MarketingList],
      providers: [
        { provide: MarketingApiService, useValue: api },
        { provide: PatientsApiService, useValue: patientsApi },
        { provide: MessageService, useValue: messageService },
        { provide: AuthService, useValue: auth },
        { provide: DirectoryResolverService, useValue: directoryResolver },
      ],
    });

    const fixture = TestBed.createComponent(MarketingList);
    return { fixture, api, patientsApi, messageService, auth };
  }

  it('loads sources and referrals on init', async () => {
    const { fixture, api } = setup();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(api.listSources).toHaveBeenCalled();
    expect(api.listReferrals).toHaveBeenCalledWith({
      patientId: undefined,
      sourceId: undefined,
      page: 1,
      limit: 20,
    });
    expect(fixture.componentInstance.sources().length).toBe(2);
    expect(fixture.componentInstance.activeSources().length).toBe(1);
    expect(fixture.componentInstance.referrals().length).toBe(1);
    expect(fixture.componentInstance.sourceName('src-1')).toBe('City Clinic');
    expect(fixture.componentInstance.sourceName('unknown-id')).toBe('unknown-id');
  });

  it('sets permission flags based on AuthService', async () => {
    const { fixture } = setup(['marketing.read']);
    fixture.detectChanges();
    await fixture.whenStable();

    expect(fixture.componentInstance.canRead).toBe(true);
    expect(fixture.componentInstance.canManage).toBe(false);
    expect(fixture.componentInstance.canCreateReferral).toBe(false);
  });

  it('allows create-only users to record a referral without calling read endpoints', async () => {
    const { fixture, api, messageService } = setup(['marketing.create']);
    fixture.detectChanges();
    await fixture.whenStable();

    expect(fixture.componentInstance.canRead).toBe(false);
    expect(fixture.componentInstance.canCreateReferral).toBe(true);
    expect(api.listSources).not.toHaveBeenCalled();
    expect(api.listReferrals).not.toHaveBeenCalled();
    expect(messageService.add).not.toHaveBeenCalled();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Record Referral');

    fixture.componentInstance.openCreateReferralModal();
    fixture.componentInstance.referralForm.set({
      patientId: 'patient-1',
      sourceId: 'src-1',
    });
    fixture.componentInstance.submitCreateReferral();
    await fixture.whenStable();

    expect(api.recordReferral).toHaveBeenCalledWith({
      patientId: 'patient-1',
      sourceId: 'src-1',
    });
    expect(api.listReferrals).not.toHaveBeenCalled();
    expect(messageService.add).toHaveBeenCalledWith(
      expect.objectContaining({ severity: 'success', summary: 'Referral Recorded' }),
    );
  });

  it('creates a source and toasts success', async () => {
    const { fixture, api, messageService } = setup();
    fixture.detectChanges();
    await fixture.whenStable();

    fixture.componentInstance.openCreateSourceModal();
    fixture.componentInstance.sourceForm.set({ name: 'City Clinic', sourceType: 'Doctor' });
    fixture.componentInstance.submitCreateSource();
    await fixture.whenStable();

    expect(api.createSource).toHaveBeenCalledWith({ name: 'City Clinic', sourceType: 'Doctor' });
    expect(fixture.componentInstance.showCreateSourceModal()).toBe(false);
    expect(messageService.add).toHaveBeenCalledWith(
      expect.objectContaining({ severity: 'success', summary: 'Source Created' }),
    );
  });

  it('validates source name and handles create source error', async () => {
    const { fixture, api } = setup();
    (api.createSource as jest.Mock).mockReturnValue(
      throwError(() => ({ message: 'Referral source already exists' } as ApiError)),
    );
    fixture.detectChanges();
    await fixture.whenStable();

    fixture.componentInstance.openCreateSourceModal();
    fixture.componentInstance.sourceForm.set({ name: '   ', sourceType: 'Other' });
    fixture.componentInstance.submitCreateSource();
    expect(fixture.componentInstance.sourceError()).toBe('Source name is required.');
    expect(api.createSource).not.toHaveBeenCalled();

    fixture.componentInstance.sourceForm.set({ name: 'City Clinic', sourceType: 'Doctor' });
    fixture.componentInstance.submitCreateSource();
    await fixture.whenStable();

    expect(fixture.componentInstance.sourceError()).toBe('Referral source already exists');
    expect(fixture.componentInstance.showCreateSourceModal()).toBe(true);
    expect(fixture.componentInstance.sourceSaving()).toBe(false);
  });

  it('deactivates and reactivates a source', async () => {
    const { fixture, api, messageService } = setup();
    fixture.detectChanges();
    await fixture.whenStable();

    fixture.componentInstance.deactivateSource(sampleSources[0]);
    await fixture.whenStable();
    expect(api.deactivateSource).toHaveBeenCalledWith('src-1');
    expect(messageService.add).toHaveBeenCalledWith(
      expect.objectContaining({ severity: 'success', summary: 'Source Deactivated' }),
    );

    fixture.componentInstance.reactivateSource(sampleSources[1]);
    await fixture.whenStable();
    expect(api.reactivateSource).toHaveBeenCalledWith('src-2');
    expect(messageService.add).toHaveBeenCalledWith(
      expect.objectContaining({ severity: 'success', summary: 'Source Reactivated' }),
    );
  });

  it('filters and resets referrals', async () => {
    const { fixture, api } = setup();
    fixture.detectChanges();
    await fixture.whenStable();

    fixture.componentInstance.patientFilter.set('patient-1');
    fixture.componentInstance.sourceFilter.set('src-1');
    fixture.componentInstance.applyReferralFilters();
    await fixture.whenStable();

    expect(api.listReferrals).toHaveBeenCalledWith({
      patientId: 'patient-1',
      sourceId: 'src-1',
      page: 1,
      limit: 20,
    });

    fixture.componentInstance.resetReferralFilters();
    await fixture.whenStable();

    expect(fixture.componentInstance.patientFilter()).toBe('');
    expect(fixture.componentInstance.sourceFilter()).toBeNull();
    expect(api.listReferrals).toHaveBeenCalledWith({
      patientId: undefined,
      sourceId: undefined,
      page: 1,
      limit: 20,
    });
  });

  it('does not let a slower referral response overwrite a later one', async () => {
    const { fixture, api } = setup();
    fixture.detectChanges();
    await fixture.whenStable();

    const slow$ = new Subject<{
      data: PatientReferral[];
      meta: { total: number; page: number; limit: number; totalPages: number };
    }>();
    const fast$ = new Subject<{
      data: PatientReferral[];
      meta: { total: number; page: number; limit: number; totalPages: number };
    }>();
    (api.listReferrals as jest.Mock).mockReturnValueOnce(slow$).mockReturnValueOnce(fast$);

    fixture.componentInstance.onReferralsLazyLoad({ first: 0, rows: 20 });
    fixture.componentInstance.onReferralsLazyLoad({ first: 20, rows: 20 });

    fast$.next({
      data: [{ ...sampleReferrals[0], id: 'page2-ref' }],
      meta: { total: 40, page: 2, limit: 20, totalPages: 2 },
    });
    fast$.complete();
    await fixture.whenStable();

    slow$.next({
      data: [{ ...sampleReferrals[0], id: 'page1-ref' }],
      meta: { total: 40, page: 1, limit: 20, totalPages: 2 },
    });
    slow$.complete();
    await fixture.whenStable();

    expect(fixture.componentInstance.referrals().map((r) => r.id)).toEqual(['page2-ref']);
    expect(fixture.componentInstance.firstRecord()).toBe(20);
  });

  it('handles referral list load error without advancing paginator', async () => {
    const { fixture, api, messageService } = setup();
    fixture.detectChanges();
    await fixture.whenStable();

    const page2$ = new Subject<never>();
    (api.listReferrals as jest.Mock).mockReturnValueOnce(page2$);
    fixture.componentInstance.onReferralsLazyLoad({ first: 20, rows: 20 });
    page2$.error(new Error('network error'));
    await fixture.whenStable();

    expect(fixture.componentInstance.firstRecord()).toBe(0);
    expect(fixture.componentInstance.referralsLoading()).toBe(false);
    expect(messageService.add).toHaveBeenCalledWith(
      expect.objectContaining({ severity: 'error', summary: 'Error' }),
    );
  });

  it('searches and selects patient and records referral', async () => {
    const { fixture, api, patientsApi, messageService } = setup();
    fixture.detectChanges();
    await fixture.whenStable();

    fixture.componentInstance.openCreateReferralModal();
    fixture.componentInstance.patientSearchQuery.set('Jane');
    fixture.componentInstance.searchPatients();
    await fixture.whenStable();

    expect(patientsApi.search).toHaveBeenCalledWith({ page: 1, limit: 10, q: 'Jane' });
    fixture.componentInstance.selectPatient(samplePatient);
    expect(fixture.componentInstance.referralForm().patientId).toBe('patient-1');

    fixture.componentInstance.referralForm.set({
      patientId: 'patient-1',
      sourceId: 'src-1',
      referredByDoctorId: 'doc-1',
      notes: 'Walk-in follow up',
    });
    fixture.componentInstance.submitCreateReferral();
    await fixture.whenStable();

    expect(api.recordReferral).toHaveBeenCalledWith({
      patientId: 'patient-1',
      sourceId: 'src-1',
      referredByDoctorId: 'doc-1',
      notes: 'Walk-in follow up',
    });
    expect(fixture.componentInstance.showCreateReferralModal()).toBe(false);
    expect(messageService.add).toHaveBeenCalledWith(
      expect.objectContaining({ severity: 'success', summary: 'Referral Recorded' }),
    );
  });

  it('opens referral detail dialog and fetches fresh record', async () => {
    const { fixture, api, messageService } = setup();
    fixture.detectChanges();
    await fixture.whenStable();

    fixture.componentInstance.openReferralDetail(sampleReferrals[0]);
    await fixture.whenStable();

    expect(api.getReferral).toHaveBeenCalledWith('ref-1');
    expect(fixture.componentInstance.showReferralDetailModal()).toBe(true);
    expect(fixture.componentInstance.selectedReferral()).toEqual(sampleReferrals[0]);
    expect(fixture.componentInstance.referralDetailLoading()).toBe(false);

    (api.getReferral as jest.Mock).mockReturnValueOnce(throwError(() => new Error('boom')));
    fixture.componentInstance.openReferralDetail(sampleReferrals[0]);
    await fixture.whenStable();

    expect(fixture.componentInstance.referralDetailLoading()).toBe(false);
    expect(messageService.add).toHaveBeenCalledWith(
      expect.objectContaining({ severity: 'error', summary: 'Error' }),
    );
  });
});
