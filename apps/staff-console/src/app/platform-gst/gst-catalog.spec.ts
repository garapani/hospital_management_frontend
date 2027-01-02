import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { Confirmation, ConfirmationService, MessageService } from 'primeng/api';
import { ApiError } from '@org/api-client';
import { AuthService } from '@org/auth';
import { PlatformGstCatalog } from './gst-catalog.js';
import { PlatformGstCatalogApiService } from './gst-catalog-api.service.js';
import {
  HsnSacCatalogEntry,
  HsnSacCatalogHistory,
  HsnSacCatalogVersion,
} from './gst-catalog.model.js';

const ENTRY: HsnSacCatalogEntry = {
  id: 'c1',
  code: '30049099',
  description: 'Medicaments',
  category: 'HSN',
  isActive: true,
  effectiveRatePercent: 12,
  effectiveFrom: '2027-04-01',
  createdAt: '2027-01-01T00:00:00Z',
  updatedAt: '2027-01-01T00:00:00Z',
};

const VERSIONS: HsnSacCatalogVersion[] = [
  {
    id: 'v1',
    catalogId: 'c1',
    ratePercent: 12,
    effectiveFrom: '2027-04-01',
    editable: true,
    createdAt: '2027-01-01T00:00:00Z',
    createdBy: 'acc-1',
    updatedAt: '2027-01-01T00:00:00Z',
    updatedBy: 'acc-1',
  },
];

const HISTORY: HsnSacCatalogHistory = {
  entry: ENTRY,
  versions: VERSIONS,
  auditTrail: [
    {
      id: 'a1',
      action: 'catalog.create',
      versionId: null,
      actorAccountId: 'acc-1',
      correlationId: 'corr-1',
      before: null,
      after: { code: '30049099' },
      occurredAt: '2027-01-01T00:00:00Z',
    },
  ],
};

describe('PlatformGstCatalog', () => {
  function setup(canManage = true) {
    const api = {
      list: jest.fn().mockReturnValue(of([ENTRY])),
      create: jest.fn().mockReturnValue(of(ENTRY)),
      update: jest.fn().mockReturnValue(of(ENTRY)),
      getHistory: jest.fn().mockReturnValue(of(HISTORY)),
      addVersion: jest.fn().mockReturnValue(of(VERSIONS[0])),
      updateVersion: jest.fn().mockReturnValue(of(VERSIONS[0])),
    } as unknown as PlatformGstCatalogApiService;
    const messageService = { add: jest.fn() } as unknown as MessageService;
    const confirmationService = {
      confirm: jest.fn((c: Confirmation) => c.accept?.()),
    } as unknown as ConfirmationService;
    const auth = { hasPermission: () => canManage } as unknown as AuthService;

    TestBed.configureTestingModule({
      imports: [PlatformGstCatalog],
      providers: [
        { provide: PlatformGstCatalogApiService, useValue: api },
        { provide: MessageService, useValue: messageService },
        { provide: ConfirmationService, useValue: confirmationService },
        { provide: AuthService, useValue: auth },
      ],
    });

    const fixture = TestBed.createComponent(PlatformGstCatalog);
    return { fixture, api, messageService, confirmationService };
  }

  it('loads the template library on construction and re-queries for an effective date', async () => {
    const { fixture, api } = setup();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(api.list).toHaveBeenCalledWith(undefined);
    expect(fixture.componentInstance.entries()).toEqual([ENTRY]);

    fixture.componentInstance.asOfDate.set('2027-04-01');
    fixture.componentInstance.applyEffectiveOn();
    expect(api.list).toHaveBeenLastCalledWith('2027-04-01');

    fixture.componentInstance.resetEffectiveOn();
    expect(api.list).toHaveBeenLastCalledWith(undefined);
  });

  it('lets a catalog manager populate the initially empty catalog', async () => {
    const { fixture, api, messageService } = setup();
    (api.list as jest.Mock).mockReturnValue(of([]));
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.componentInstance.loadCatalog();
    await fixture.whenStable();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Add HSN/SAC');
    expect(text).toContain('No HSN/SAC codes in the template library yet');

    fixture.componentInstance.openCreateEntryModal();
    fixture.componentInstance.entryForm.set({
      code: '30049099',
      description: 'Medicaments',
      category: 'HSN',
      ratePercent: 12,
      effectiveFrom: '2027-04-01',
    });
    fixture.componentInstance.submitEntry();

    expect(api.create).toHaveBeenCalledWith({
      code: '30049099',
      description: 'Medicaments',
      category: 'HSN',
      ratePercent: 12,
      effectiveFrom: '2027-04-01',
    });
    expect(fixture.componentInstance.showEntryModal()).toBe(false);
    expect(messageService.add).toHaveBeenCalledWith(
      expect.objectContaining({
        severity: 'success',
        summary: 'HSN/SAC code added',
      }),
    );
  });

  it('hides management controls when the user lacks billing.gst-catalog.manage', async () => {
    const { fixture } = setup(false);
    fixture.detectChanges();
    await fixture.whenStable();

    expect(fixture.componentInstance.canManage).toBe(false);
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).not.toContain('Add HSN/SAC');
    expect(text).not.toContain('Deactivate');
  });

  it('edits an entry description/category without changing rates', async () => {
    const { fixture, api } = setup();
    fixture.detectChanges();
    await fixture.whenStable();

    fixture.componentInstance.openEditEntryModal(ENTRY);
    fixture.componentInstance.entryForm.set({
      ...fixture.componentInstance.entryForm(),
      description: 'Medicaments (updated)',
      category: 'SAC',
    });
    fixture.componentInstance.submitEntry();

    expect(api.update).toHaveBeenCalledWith('c1', {
      description: 'Medicaments (updated)',
      category: 'SAC',
    });
  });

  it('adds and edits effective-dated rate versions', async () => {
    const { fixture, api, messageService } = setup();
    fixture.detectChanges();
    await fixture.whenStable();

    fixture.componentInstance.openAddVersionModal(ENTRY);
    fixture.componentInstance.versionForm.set({
      ratePercent: 18,
      effectiveFrom: '2027-10-01',
    });
    fixture.componentInstance.submitVersion();
    expect(api.addVersion).toHaveBeenCalledWith('c1', {
      ratePercent: 18,
      effectiveFrom: '2027-10-01',
    });
    expect(messageService.add).toHaveBeenCalledWith(
      expect.objectContaining({
        severity: 'success',
        summary: 'Rate version added',
      }),
    );

    fixture.componentInstance.openEditVersionModal(ENTRY, VERSIONS[0]);
    fixture.componentInstance.versionForm.set({
      ratePercent: 5,
      effectiveFrom: '2027-06-01',
    });
    fixture.componentInstance.submitVersion();
    expect(api.updateVersion).toHaveBeenCalledWith('c1', 'v1', {
      ratePercent: 5,
      effectiveFrom: '2027-06-01',
    });
  });

  it('loads version history and audit trail into the history dialog', async () => {
    const { fixture, api } = setup();
    fixture.detectChanges();
    await fixture.whenStable();

    fixture.componentInstance.openHistoryModal(ENTRY);

    expect(api.getHistory).toHaveBeenCalledWith('c1');
    expect(fixture.componentInstance.showHistoryModal()).toBe(true);
    expect(fixture.componentInstance.history()).toEqual(HISTORY);
    expect(fixture.componentInstance.historyLoading()).toBe(false);
  });

  it('deactivates an active entry via the confirmation dialog and reactivates directly', async () => {
    const { fixture, api, confirmationService } = setup();
    fixture.detectChanges();
    await fixture.whenStable();

    fixture.componentInstance.toggleEntryActive(ENTRY);
    expect(confirmationService.confirm).toHaveBeenCalled();
    expect(api.update).toHaveBeenCalledWith('c1', { isActive: false });

    fixture.componentInstance.toggleEntryActive({ ...ENTRY, isActive: false });
    expect(api.update).toHaveBeenLastCalledWith('c1', { isActive: true });
  });

  it('surfaces backend errors in the entry dialog and clears the saving flag', async () => {
    const { fixture, api } = setup();
    (api.create as jest.Mock).mockReturnValue(
      throwError(
        () =>
          ({
            status: 409,
            message: 'HSN/SAC catalog code already exists',
          }) as ApiError,
      ),
    );
    fixture.detectChanges();
    await fixture.whenStable();

    fixture.componentInstance.openCreateEntryModal();
    fixture.componentInstance.entryForm.set({
      code: '30049099',
      description: 'Medicaments',
      category: 'HSN',
      ratePercent: 12,
      effectiveFrom: '2027-04-01',
    });
    fixture.componentInstance.submitEntry();

    expect(fixture.componentInstance.entrySaving()).toBe(false);
    expect(fixture.componentInstance.entryError()).toBe(
      'HSN/SAC catalog code already exists',
    );
    expect(fixture.componentInstance.showEntryModal()).toBe(true);
  });

  it('clears loading flags and toasts when loading the catalog fails', async () => {
    const { fixture, api, messageService } = setup();
    (api.list as jest.Mock).mockReturnValue(
      throwError(() => new Error('boom')),
    );
    fixture.detectChanges();
    fixture.componentInstance.loadCatalog();
    await fixture.whenStable();

    expect(fixture.componentInstance.loading()).toBe(false);
    expect(messageService.add).toHaveBeenCalledWith(
      expect.objectContaining({ severity: 'error' }),
    );
  });
});
