import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { MessageService } from 'primeng/api';
import { ApiError } from '@org/api-client';
import { AuthService } from '@org/auth';
import { BillingSettingsComponent } from './billing-settings.js';
import { BillingSettingsApiService } from './billing-settings-api.service.js';
import {
  GstSummaryReport,
  HsnSacOverrideHistory,
  HsnSacTaxRate,
} from './billing-settings.model.js';

const SETTINGS = {
  gstin: '27ABC',
  stateCode: 'MH',
  hospitalLegalName: 'Demo Hospital',
  defaultTaxPercent: 12,
};

const GST_SUMMARY: GstSummaryReport = {
  from: null,
  to: null,
  rows: [],
  totals: {
    taxableAmount: 0,
    cgstAmount: 0,
    sgstAmount: 0,
    igstAmount: 0,
    totalTaxAmount: 0,
  },
  invoiceTotals: {
    invoiceCount: 0,
    taxableAmount: 0,
    taxAmount: 0,
    totalAmount: 0,
  },
};

const RATE: HsnSacTaxRate = {
  id: 'r1',
  code: '9993',
  description: 'Healthcare',
  ratePercent: 5,
  category: 'SAC',
  isActive: true,
  effectiveFrom: '2026-04-01',
  createdAt: '',
  updatedAt: '',
};

const HISTORY: HsnSacOverrideHistory = {
  entry: RATE,
  versions: [
    {
      id: 'v1',
      overrideId: 'r1',
      ratePercent: 5,
      effectiveFrom: '2026-04-01',
      editable: false,
      createdAt: '',
      createdBy: null,
      updatedAt: '',
      updatedBy: null,
    },
    {
      id: 'v2',
      overrideId: 'r1',
      ratePercent: 18,
      effectiveFrom: '2026-06-01',
      editable: true,
      createdAt: '',
      createdBy: null,
      updatedAt: '',
      updatedBy: null,
    },
  ],
  auditTrail: [
    {
      id: 'a1',
      tableName: 'hsn_sac_rate_overrides',
      recordId: 'r1',
      action: 'create',
      changedByAccountId: null,
      correlationId: null,
      diff: null,
      occurredAt: '2026-04-01T00:00:00Z',
    },
  ],
};

describe('BillingSettingsComponent', () => {
  function setup(
    updateResult: 'ok' | 'error',
    permissions: string[] = [
      'billing.read',
      'billing.manage',
      'billing.gst-override.manage',
      'master-data.manage',
    ],
  ) {
    const api = {
      getSettings: jest.fn().mockReturnValue(of(SETTINGS)),
      updateSettings:
        updateResult === 'ok'
          ? jest.fn().mockReturnValue(of(SETTINGS))
          : jest
              .fn()
              .mockReturnValue(
                throwError(
                  () => ({ status: 500, message: 'boom' }) as ApiError,
                ),
              ),
      listHsnSacRates: jest.fn().mockReturnValue(of([RATE])),
      createHsnSacRate: jest.fn().mockReturnValue(of(RATE)),
      updateHsnSacRate: jest.fn().mockReturnValue(of(RATE)),
      getHsnSacRateHistory: jest.fn().mockReturnValue(of(HISTORY)),
      addHsnSacRateVersion: jest.fn().mockReturnValue(of(HISTORY.versions[1])),
      updateHsnSacRateVersion: jest
        .fn()
        .mockReturnValue(of(HISTORY.versions[1])),
      getGstSummary: jest.fn().mockReturnValue(of(GST_SUMMARY)),
      exportGstSummaryCsv: jest
        .fn()
        .mockReturnValue(of(new Blob(['a,b'], { type: 'text/csv' }))),
      exportGstSummaryExcel: jest.fn().mockReturnValue(
        of(
          new Blob(['PK'], {
            type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          }),
        ),
      ),
    } as unknown as BillingSettingsApiService;
    const messageService = { add: jest.fn() } as unknown as MessageService;
    const auth = {
      hasPermission: (p: string) => permissions.includes(p),
    } as unknown as AuthService;

    TestBed.configureTestingModule({
      imports: [BillingSettingsComponent],
      providers: [
        { provide: BillingSettingsApiService, useValue: api },
        { provide: MessageService, useValue: messageService },
        { provide: AuthService, useValue: auth },
      ],
    });

    const fixture = TestBed.createComponent(BillingSettingsComponent);
    return { fixture, api, messageService };
  }

  it('loads settings (incl. defaultTaxPercent), HSN/SAC rates, and GST summary on construction', async () => {
    const { fixture, api } = setup('ok');
    await fixture.whenStable();

    expect(api.getSettings).toHaveBeenCalledTimes(1);
    expect(api.listHsnSacRates).toHaveBeenCalledTimes(1);
    expect(api.getGstSummary).toHaveBeenCalledTimes(1);
    expect(fixture.componentInstance.settingsForm()).toEqual(SETTINGS);
  });

  it('defaults defaultTaxPercent to 0 when an older settings payload omits it', async () => {
    const { fixture, api } = setup('ok');
    (api.getSettings as jest.Mock).mockReturnValue(
      of({
        gstin: '27ABC',
        stateCode: 'MH',
        hospitalLegalName: 'Demo Hospital',
      }),
    );
    fixture.componentInstance.load();
    await fixture.whenStable();

    expect(fixture.componentInstance.settingsForm().defaultTaxPercent).toBe(0);
  });

  it('skips HSN/SAC and GST summary fetches without billing.read', async () => {
    const { fixture, api } = setup('ok', []);
    await fixture.whenStable();

    expect(api.listHsnSacRates).not.toHaveBeenCalled();
    expect(api.getGstSummary).not.toHaveBeenCalled();
  });

  it('toasts success on save instead of alert()', async () => {
    const { fixture, api, messageService } = setup('ok');
    await fixture.whenStable();

    fixture.componentInstance.settingsForm.update((form) => ({
      ...form,
      defaultTaxPercent: 18,
    }));
    fixture.componentInstance.save();

    expect(api.updateSettings).toHaveBeenCalledWith(
      expect.objectContaining({ defaultTaxPercent: 18, gstin: '27ABC' }),
    );
    expect(messageService.add).toHaveBeenCalledWith(
      expect.objectContaining({
        severity: 'success',
        summary: 'Settings saved',
      }),
    );
  });

  it('toasts failure on save instead of alert()', async () => {
    const { fixture, messageService } = setup('error');
    await fixture.whenStable();

    fixture.componentInstance.save();

    expect(messageService.add).toHaveBeenCalledWith(
      expect.objectContaining({ severity: 'error', summary: 'Save failed' }),
    );
    expect(fixture.componentInstance.saving()).toBe(false);
  });

  it('hides rate management actions for billing staff without billing.gst-override.manage', async () => {
    const { fixture } = setup('ok', ['billing.read', 'billing.manage']);
    fixture.detectChanges();
    await fixture.whenStable();

    expect(fixture.componentInstance.canManageOverrides).toBe(false);
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).not.toContain('Add Rate');
    expect(text).not.toContain('Deactivate');
    expect(text).not.toContain('New Version');
  });

  it('shows rate management actions when the user holds billing.gst-override.manage', async () => {
    const { fixture } = setup('ok', [
      'billing.read',
      'billing.gst-override.manage',
    ]);
    await fixture.whenStable();

    expect(fixture.componentInstance.canManageOverrides).toBe(true);
  });

  it('opens read-only for billing.read users, hiding settings edits and rate writes', async () => {
    const { fixture, api } = setup('ok', ['billing.read']);
    fixture.detectChanges();
    await fixture.whenStable();

    expect(fixture.componentInstance.canReadBilling).toBe(true);
    expect(fixture.componentInstance.canManageSettings).toBe(false);
    expect(fixture.componentInstance.canManageOverrides).toBe(false);
    expect(api.getSettings).toHaveBeenCalledTimes(1);
    expect(api.listHsnSacRates).toHaveBeenCalledTimes(1);
    expect(api.getGstSummary).toHaveBeenCalledTimes(1);

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).not.toContain('Save Settings');
    expect(text).not.toContain('Add Rate');
    expect(text).not.toContain('New Version');
    expect(text).not.toContain('Deactivate');
    const gstin = (fixture.nativeElement as HTMLElement).querySelector(
      '#gstin',
    ) as HTMLInputElement | null;
    expect(gstin).not.toBeNull();
    expect(gstin?.disabled).toBe(true);

    // Programmatic calls cannot bypass the permission gates either.
    fixture.componentInstance.save();
    fixture.componentInstance.openCreateRateModal();
    fixture.componentInstance.openEditRateModal(RATE);
    fixture.componentInstance.submitRate();
    fixture.componentInstance.openAddVersionModal(RATE);
    fixture.componentInstance.submitVersion();
    fixture.componentInstance.openHistoryModal(RATE);
    fixture.componentInstance.toggleRateActive(RATE);
    expect(api.updateSettings).not.toHaveBeenCalled();
    expect(api.createHsnSacRate).not.toHaveBeenCalled();
    expect(api.updateHsnSacRate).not.toHaveBeenCalled();
    expect(api.addHsnSacRateVersion).not.toHaveBeenCalled();
    expect(api.getHsnSacRateHistory).not.toHaveBeenCalled();
    expect(fixture.componentInstance.showRateModal()).toBe(false);
    expect(fixture.componentInstance.showVersionModal()).toBe(false);
    expect(fixture.componentInstance.showHistoryModal()).toBe(false);
  });

  it('creates a rate with an effective date and edits metadata without changing the rate', async () => {
    const { fixture, api, messageService } = setup('ok');
    await fixture.whenStable();

    fixture.componentInstance.openCreateRateModal();
    fixture.componentInstance.rateForm.set({
      code: '9993',
      description: 'Healthcare',
      ratePercent: 0,
      category: 'SAC',
      effectiveFrom: '2027-04-01',
    });
    fixture.componentInstance.submitRate();
    expect(api.createHsnSacRate).toHaveBeenCalledWith({
      code: '9993',
      description: 'Healthcare',
      ratePercent: 0,
      category: 'SAC',
      effectiveFrom: '2027-04-01',
    });
    expect(messageService.add).toHaveBeenCalledWith(
      expect.objectContaining({ severity: 'success', summary: 'Rate added' }),
    );

    fixture.componentInstance.openEditRateModal(RATE);
    fixture.componentInstance.rateForm.set({
      ...fixture.componentInstance.rateForm(),
      description: 'Updated description',
      category: 'HSN',
    });
    fixture.componentInstance.submitRate();
    expect(api.updateHsnSacRate).toHaveBeenCalledWith('r1', {
      description: 'Updated description',
      category: 'HSN',
    });

    fixture.componentInstance.toggleRateActive(RATE);
    expect(api.updateHsnSacRate).toHaveBeenCalledWith('r1', {
      isActive: false,
    });
  });

  it('adds a new effective-dated rate version and edits an editable version', async () => {
    const { fixture, api, messageService } = setup('ok');
    await fixture.whenStable();

    fixture.componentInstance.openAddVersionModal(RATE);
    fixture.componentInstance.versionForm.set({
      ratePercent: 18,
      effectiveFrom: '2027-04-01',
    });
    fixture.componentInstance.submitVersion();
    expect(api.addHsnSacRateVersion).toHaveBeenCalledWith('r1', {
      ratePercent: 18,
      effectiveFrom: '2027-04-01',
    });
    expect(messageService.add).toHaveBeenCalledWith(
      expect.objectContaining({
        severity: 'success',
        summary: 'Version added',
      }),
    );

    fixture.componentInstance.openEditVersionModal(RATE, HISTORY.versions[1]);
    fixture.componentInstance.versionForm.set({
      ratePercent: 12,
      effectiveFrom: '2027-05-01',
    });
    fixture.componentInstance.submitVersion();
    expect(api.updateHsnSacRateVersion).toHaveBeenCalledWith('r1', 'v2', {
      ratePercent: 12,
      effectiveFrom: '2027-05-01',
    });
  });

  it('loads override history (versions and audit trail) into the history dialog', async () => {
    const { fixture, api } = setup('ok');
    await fixture.whenStable();

    fixture.componentInstance.openHistoryModal(RATE);
    expect(api.getHsnSacRateHistory).toHaveBeenCalledWith('r1');
    expect(fixture.componentInstance.showHistoryModal()).toBe(true);
    expect(fixture.componentInstance.history()).toEqual(HISTORY);
    expect(fixture.componentInstance.historyLoading()).toBe(false);
  });

  it('filters and resets the GST summary date range', async () => {
    const { fixture, api } = setup('ok');
    await fixture.whenStable();

    fixture.componentInstance.gstFrom.set('2026-08-01');
    fixture.componentInstance.gstTo.set('2026-08-31');
    fixture.componentInstance.loadGstSummary();
    expect(api.getGstSummary).toHaveBeenCalledWith({
      from: '2026-08-01',
      to: '2026-08-31',
    });

    fixture.componentInstance.resetGstFilters();
    expect(api.getGstSummary).toHaveBeenLastCalledWith({
      from: undefined,
      to: undefined,
    });
  });

  describe('GST summary exports', () => {
    beforeEach(() => {
      URL.createObjectURL = jest.fn().mockReturnValue('blob:fake-url');
      URL.revokeObjectURL = jest.fn();
      jest
        .spyOn(HTMLAnchorElement.prototype, 'click')
        .mockImplementation(() => undefined);
    });

    afterEach(() => {
      jest.restoreAllMocks();
    });

    it('downloads the CSV export with the current date filters', async () => {
      const { fixture, api } = setup('ok');
      await fixture.whenStable();

      fixture.componentInstance.gstFrom.set('2026-08-01');
      fixture.componentInstance.gstTo.set('2026-08-31');
      fixture.componentInstance.exportGstCsv();

      expect(api.exportGstSummaryCsv).toHaveBeenCalledWith({
        from: '2026-08-01',
        to: '2026-08-31',
      });
      expect(URL.createObjectURL).toHaveBeenCalled();
      expect(fixture.componentInstance.exportingGstCsv()).toBe(false);
    });

    it('downloads the XLSX export with the current date filters', async () => {
      const { fixture, api } = setup('ok');
      await fixture.whenStable();

      fixture.componentInstance.gstFrom.set('2026-08-01');
      fixture.componentInstance.exportGstExcel();

      expect(api.exportGstSummaryExcel).toHaveBeenCalledWith({
        from: '2026-08-01',
        to: undefined,
      });
      expect(URL.createObjectURL).toHaveBeenCalled();
      expect(fixture.componentInstance.exportingGstExcel()).toBe(false);
    });

    it('toasts and clears the loading flag when an export fails', async () => {
      const { fixture, api, messageService } = setup('ok');
      (api.exportGstSummaryCsv as jest.Mock).mockReturnValue(
        throwError(() => new Error('boom')),
      );
      await fixture.whenStable();

      fixture.componentInstance.exportGstCsv();

      expect(fixture.componentInstance.exportingGstCsv()).toBe(false);
      expect(messageService.add).toHaveBeenCalledWith(
        expect.objectContaining({
          severity: 'error',
          summary: 'Export failed',
        }),
      );
    });
  });
});
