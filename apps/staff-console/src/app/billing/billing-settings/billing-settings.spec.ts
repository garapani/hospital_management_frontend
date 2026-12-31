import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { MessageService } from 'primeng/api';
import { ApiError } from '@org/api-client';
import { AuthService } from '@org/auth';
import { BillingSettingsComponent } from './billing-settings.js';
import { BillingSettingsApiService } from './billing-settings-api.service.js';

describe('BillingSettingsComponent', () => {
  function setup(updateResult: 'ok' | 'error', permissions: string[] = ['billing.read', 'billing.manage']) {
    const api = {
      getSettings: jest
        .fn()
        .mockReturnValue(
          of({ gstin: '27ABC', stateCode: 'MH', hospitalLegalName: 'Demo Hospital' }),
        ),
      updateSettings:
        updateResult === 'ok'
          ? jest.fn().mockReturnValue(of({ gstin: '27ABC', stateCode: 'MH', hospitalLegalName: 'Demo Hospital' }))
          : jest
              .fn()
              .mockReturnValue(
                throwError(() => ({ status: 500, message: 'boom' } as ApiError)),
              ),
      listHsnSacRates: jest.fn().mockReturnValue(of([])),
      createHsnSacRate: jest.fn().mockReturnValue(of({ id: 'r1', code: '9993', description: 'Healthcare', ratePercent: 0, category: 'SAC', isActive: true })),
      updateHsnSacRate: jest.fn().mockReturnValue(of({ id: 'r1', code: '9993', description: 'Healthcare', ratePercent: 5, category: 'SAC', isActive: false })),
      getGstSummary: jest.fn().mockReturnValue(
        of({
          from: null,
          to: null,
          rows: [],
          totals: { taxableAmount: 0, cgstAmount: 0, sgstAmount: 0, igstAmount: 0, totalTaxAmount: 0 },
        }),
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

  it('loads settings, HSN/SAC rates, and GST summary on construction', async () => {
    const { fixture, api } = setup('ok');
    await fixture.whenStable();

    expect(api.getSettings).toHaveBeenCalledTimes(1);
    expect(api.listHsnSacRates).toHaveBeenCalledTimes(1);
    expect(api.getGstSummary).toHaveBeenCalledTimes(1);
    expect(fixture.componentInstance.settingsForm()).toEqual({
      gstin: '27ABC',
      stateCode: 'MH',
      hospitalLegalName: 'Demo Hospital',
    });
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

    fixture.componentInstance.save();

    expect(api.updateSettings).toHaveBeenCalledWith(fixture.componentInstance.settingsForm());
    expect(messageService.add).toHaveBeenCalledWith(
      expect.objectContaining({ severity: 'success', summary: 'Settings saved' }),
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

  it('creates and updates an HSN/SAC rate and toggles active status', async () => {
    const { fixture, api, messageService } = setup('ok');
    await fixture.whenStable();

    fixture.componentInstance.openCreateRateModal();
    fixture.componentInstance.rateForm.set({
      code: '9993',
      description: 'Healthcare',
      ratePercent: 0,
      category: 'SAC',
    });
    fixture.componentInstance.submitRate();
    expect(api.createHsnSacRate).toHaveBeenCalledWith({
      code: '9993',
      description: 'Healthcare',
      ratePercent: 0,
      category: 'SAC',
    });
    expect(messageService.add).toHaveBeenCalledWith(
      expect.objectContaining({ severity: 'success', summary: 'Rate added' }),
    );

    const existing = {
      id: 'r1',
      code: '9993',
      description: 'Healthcare',
      ratePercent: 0,
      category: 'SAC' as const,
      isActive: true,
      createdAt: '',
      updatedAt: '',
    };
    fixture.componentInstance.openEditRateModal(existing);
    fixture.componentInstance.rateForm.set({ ...fixture.componentInstance.rateForm(), ratePercent: 5 });
    fixture.componentInstance.submitRate();
    expect(api.updateHsnSacRate).toHaveBeenCalledWith('r1', {
      description: 'Healthcare',
      ratePercent: 5,
      category: 'SAC',
    });

    fixture.componentInstance.toggleRateActive(existing);
    expect(api.updateHsnSacRate).toHaveBeenCalledWith('r1', { isActive: false });
  });

  it('filters and resets the GST summary date range', async () => {
    const { fixture, api } = setup('ok');
    await fixture.whenStable();

    fixture.componentInstance.gstFrom.set('2026-08-01');
    fixture.componentInstance.gstTo.set('2026-08-31');
    fixture.componentInstance.loadGstSummary();
    expect(api.getGstSummary).toHaveBeenCalledWith({ from: '2026-08-01', to: '2026-08-31' });

    fixture.componentInstance.resetGstFilters();
    expect(api.getGstSummary).toHaveBeenLastCalledWith({ from: undefined, to: undefined });
  });
});
