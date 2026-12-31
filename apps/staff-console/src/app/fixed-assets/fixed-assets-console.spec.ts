import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { MessageService, ConfirmationService, Confirmation } from 'primeng/api';
import { ApiError } from '@org/api-client';
import { AuthService } from '@org/auth';
import { MasterDataApiService } from '../master-data/master-data-api.service.js';
import { FixedAssetsConsole } from './fixed-assets-console.js';
import { FixedAssetsApiService } from './fixed-assets-api.service.js';

describe('FixedAssetsConsole', () => {
  function setup(canManage = true) {
    const api = {
      listCategories: jest.fn().mockReturnValue(of([])),
      createCategory: jest.fn().mockReturnValue(of({})),
      deactivateCategory: jest.fn().mockReturnValue(of({})),
      reactivateCategory: jest.fn().mockReturnValue(of({})),
      listAssets: jest.fn().mockReturnValue(of({ data: [], meta: { total: 0, page: 1, limit: 20, totalPages: 0 } })),
      createAsset: jest.fn().mockReturnValue(of({ id: 'a1', assetCode: 'FA-0001' })),
      updateAsset: jest.fn().mockReturnValue(of({ id: 'a1', assetCode: 'FA-0001', name: 'Updated MRI' })),
      getValuation: jest.fn().mockReturnValue(of({})),
      deactivateAsset: jest.fn().mockReturnValue(of({})),
      reactivateAsset: jest.fn().mockReturnValue(of({})),
      disposeAsset: jest.fn().mockReturnValue(of({ id: 'a1', assetCode: 'FA-0001', condition: 'Retired', isActive: false })),
      transferAsset: jest.fn().mockReturnValue(of({ id: 'a1', assetCode: 'FA-0001', departmentId: 'dept-2' })),
      runDepreciation: jest.fn().mockReturnValue(of([])),
      listDepreciation: jest.fn().mockReturnValue(of({ data: [], meta: { total: 0, page: 1, limit: 20, totalPages: 0 } })),
    } as unknown as FixedAssetsApiService;
    const masterDataApi = {
      listDepartments: jest.fn().mockReturnValue(
        of([
          { id: 'dept-1', departmentName: 'Radiology', isActive: true },
          { id: 'dept-2', departmentName: 'ICU', isActive: true },
        ]),
      ),
    } as unknown as MasterDataApiService;
    const messageService = { add: jest.fn() } as unknown as MessageService;
    const confirmationService = {
      confirm: jest.fn((c: Confirmation) => c.accept?.()),
    } as unknown as ConfirmationService;
    const auth = { hasPermission: () => canManage } as unknown as AuthService;

    TestBed.configureTestingModule({
      imports: [FixedAssetsConsole],
      providers: [
        { provide: FixedAssetsApiService, useValue: api },
        { provide: MasterDataApiService, useValue: masterDataApi },
        { provide: MessageService, useValue: messageService },
        { provide: ConfirmationService, useValue: confirmationService },
        { provide: AuthService, useValue: auth },
      ],
    });

    const fixture = TestBed.createComponent(FixedAssetsConsole);
    return { fixture, api, messageService, confirmationService };
  }

  it('loads categories and assets on init', async () => {
    const { fixture, api } = setup();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(api.listCategories).toHaveBeenCalled();
    expect(api.listAssets).toHaveBeenCalled();
  });

  it('adds a category and toasts success', async () => {
    const { fixture, api, messageService } = setup();
    fixture.detectChanges();
    await fixture.whenStable();

    fixture.componentInstance.newCategoryName.set('Medical Equipment');
    fixture.componentInstance.addCategory();
    await fixture.whenStable();

    expect(api.createCategory).toHaveBeenCalledWith('Medical Equipment');
    expect(messageService.add).toHaveBeenCalledWith(expect.objectContaining({ severity: 'success', summary: 'Category added' }));
  });

  it('registers an asset and toasts success', async () => {
    const { fixture, api, messageService } = setup();
    fixture.detectChanges();
    await fixture.whenStable();

    fixture.componentInstance.openAssetModal();
    fixture.componentInstance.assetForm.set({ categoryId: 'c1', name: 'MRI Machine', purchaseDate: '2026-01-01', purchaseCost: 5000000 });
    fixture.componentInstance.submitAsset();
    await fixture.whenStable();

    expect(api.createAsset).toHaveBeenCalledWith({ categoryId: 'c1', name: 'MRI Machine', purchaseDate: '2026-01-01', purchaseCost: 5000000 });
    expect(messageService.add).toHaveBeenCalledWith(expect.objectContaining({ severity: 'success', summary: 'Asset registered' }));
  });

  it('loads the valuation dialog for an asset', async () => {
    const { fixture, api } = setup();
    fixture.detectChanges();
    await fixture.whenStable();

    fixture.componentInstance.viewValuation({ id: 'a1', assetCode: 'FA-0001', name: 'MRI Machine' } as never);
    await fixture.whenStable();

    expect(api.getValuation).toHaveBeenCalledWith('a1');
    expect(fixture.componentInstance.showValuation()).toBe(true);
  });

  it('shows an error toast when registering an asset fails', async () => {
    const { fixture, api } = setup();
    (api.createAsset as jest.Mock).mockReturnValue({
      subscribe: (handlers: { error: (err: ApiError) => void }) =>
        handlers.error({ status: 400, message: 'Invalid category', body: null }),
    });
    fixture.detectChanges();
    await fixture.whenStable();

    fixture.componentInstance.assetForm.set({ categoryId: 'bad', name: 'X', purchaseDate: '2026-01-01', purchaseCost: 1 });
    fixture.componentInstance.submitAsset();
    await fixture.whenStable();

    expect(fixture.componentInstance.assetError()).toBe('Invalid category');
  });

  it('confirms before deactivating an asset, but not before reactivating one', async () => {
    const { fixture, api, confirmationService } = setup();
    fixture.detectChanges();
    await fixture.whenStable();

    fixture.componentInstance.toggleAssetActive({ id: 'a1', isActive: true, assetCode: 'FA-0001', name: 'MRI' } as never);
    expect(confirmationService.confirm).toHaveBeenCalled();
    expect(api.deactivateAsset).toHaveBeenCalledWith('a1');

    fixture.componentInstance.toggleAssetActive({ id: 'a2', isActive: false, assetCode: 'FA-0002', name: 'X-Ray' } as never);
    expect(api.reactivateAsset).toHaveBeenCalledWith('a2');
  });

  it('loads assets with page/limit, page 1 on init', async () => {
    const { fixture, api } = setup();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(api.listAssets).toHaveBeenCalledWith({ page: 1, limit: 20 });
  });

  it('hides mutating actions for a read-only user', async () => {
    const { fixture } = setup(false);
    fixture.detectChanges();
    await fixture.whenStable();

    expect(fixture.componentInstance.canManage).toBe(false);
  });

  it('maps asset condition and active state to status severity correctly', () => {
    const { fixture } = setup();

    expect(fixture.componentInstance.statusSeverity({ condition: 'In Service', isActive: true })).toBe('success');
    expect(fixture.componentInstance.statusSeverity({ condition: 'Retired', isActive: true })).toBe('danger');
    expect(fixture.componentInstance.statusSeverity({ condition: 'Under Repair', isActive: true })).toBe('warn');
    expect(fixture.componentInstance.statusSeverity({ condition: 'In Service', isActive: false })).toBe('secondary');
    expect(fixture.componentInstance.statusSeverity({ condition: 'Other', isActive: true })).toBe('info');
  });

  it('opens the edit modal populated from the asset and submits updates', async () => {
    const { fixture, api, messageService } = setup();
    fixture.detectChanges();
    await fixture.whenStable();

    const asset = {
      id: 'a1',
      assetCode: 'FA-0001',
      categoryId: 'c1',
      name: 'MRI Machine',
      description: '3T scanner',
      purchaseDate: '2026-01-01',
      purchaseCost: 5000000,
      supplierName: 'Siemens',
      departmentId: null,
      condition: 'In Service' as const,
      depreciationMethod: 'StraightLine',
      usefulLifeYears: 10,
      salvageValue: 100000,
      isActive: true,
    };

    fixture.componentInstance.openEditModal(asset);
    expect(fixture.componentInstance.showEditModal()).toBe(true);
    expect(fixture.componentInstance.editForm().name).toBe('MRI Machine');

    fixture.componentInstance.editForm.set({ ...fixture.componentInstance.editForm(), name: 'Updated MRI', condition: 'Under Repair' });
    fixture.componentInstance.submitEdit();
    await fixture.whenStable();

    expect(api.updateAsset).toHaveBeenCalledWith('a1', expect.objectContaining({ name: 'Updated MRI', condition: 'Under Repair' }));
    expect(fixture.componentInstance.showEditModal()).toBe(false);
    expect(messageService.add).toHaveBeenCalledWith(expect.objectContaining({ severity: 'success', summary: 'Asset updated' }));
  });

  it('shows an error message when editing an asset fails', async () => {
    const { fixture, api } = setup();
    (api.updateAsset as jest.Mock).mockReturnValue({
      subscribe: (handlers: { error: (err: ApiError) => void }) =>
        handlers.error({ status: 400, message: 'Invalid cost', body: null }),
    });
    fixture.detectChanges();
    await fixture.whenStable();

    fixture.componentInstance.editingAssetId.set('a1');
    fixture.componentInstance.editForm.set({ name: 'X' });
    fixture.componentInstance.submitEdit();
    await fixture.whenStable();

    expect(fixture.componentInstance.editError()).toBe('Invalid cost');
    expect(fixture.componentInstance.editSaving()).toBe(false);
  });

  it('loads depreciation history on init and applies/resets period filters', async () => {
    const { fixture, api } = setup();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(api.listDepreciation).toHaveBeenCalledWith({ month: undefined, year: undefined, page: 1, limit: 20 });

    fixture.componentInstance.depreciationMonthFilter.set(8);
    fixture.componentInstance.depreciationYearFilter.set(2026);
    fixture.componentInstance.applyDepreciationFilters();
    expect(api.listDepreciation).toHaveBeenCalledWith({ month: 8, year: 2026, page: 1, limit: 20 });

    fixture.componentInstance.resetDepreciationFilters();
    expect(fixture.componentInstance.depreciationMonthFilter()).toBeNull();
    expect(fixture.componentInstance.depreciationYearFilter()).toBeNull();
    expect(api.listDepreciation).toHaveBeenLastCalledWith({ month: undefined, year: undefined, page: 1, limit: 20 });
  });

  it('runs depreciation accrual and reloads history with a success toast', async () => {
    const { fixture, api, messageService } = setup();
    (api.runDepreciation as jest.Mock).mockReturnValue(
      of([{ id: 'd1', assetId: 'a1', periodMonth: 8, periodYear: 2026, depreciationAmount: 1000, accumulatedDepreciation: 1000, bookValue: 9000, accruedBy: 'u1' }]),
    );
    fixture.detectChanges();
    await fixture.whenStable();

    fixture.componentInstance.openRunDepreciationModal();
    fixture.componentInstance.runDepreciationForm.set({ month: 8, year: 2026 });
    fixture.componentInstance.submitRunDepreciation();
    await fixture.whenStable();

    expect(api.runDepreciation).toHaveBeenCalledWith({ month: 8, year: 2026 });
    expect(fixture.componentInstance.showRunDepreciationModal()).toBe(false);
    expect(messageService.add).toHaveBeenCalledWith(expect.objectContaining({ severity: 'success', summary: 'Depreciation accrued' }));
  });

  it('handles error when running depreciation fails', async () => {
    const { fixture, api } = setup();
    (api.runDepreciation as jest.Mock).mockReturnValue({
      subscribe: (handlers: { error: (err: ApiError) => void }) =>
        handlers.error({ status: 409, message: 'Already accrued', body: null }),
    });
    fixture.detectChanges();
    await fixture.whenStable();

    fixture.componentInstance.runDepreciationForm.set({ month: 8, year: 2026 });
    fixture.componentInstance.submitRunDepreciation();
    await fixture.whenStable();

    expect(fixture.componentInstance.runDepreciationError()).toBe('Already accrued');
    expect(fixture.componentInstance.runDepreciationSaving()).toBe(false);
  });

  describe('Dispose & Transfer', () => {
    const activeAsset = {
      id: 'a1',
      assetCode: 'FA-0001',
      categoryId: 'c1',
      name: 'MRI Machine',
      description: null,
      purchaseDate: '2026-01-01',
      purchaseCost: 5000000,
      supplierName: null,
      departmentId: 'dept-1',
      condition: 'In Service' as const,
      depreciationMethod: 'StraightLine',
      usefulLifeYears: 10,
      salvageValue: 100000,
      isActive: true,
    };

    it('disables lifecycle actions and skips opening modals for retired or inactive assets', () => {
      const { fixture } = setup();
      const retired = { ...activeAsset, condition: 'Retired' as const };
      const inactive = { ...activeAsset, isActive: false };

      expect(fixture.componentInstance.isAssetDisabledForLifecycle(activeAsset)).toBe(false);
      expect(fixture.componentInstance.isAssetDisabledForLifecycle(retired)).toBe(true);
      expect(fixture.componentInstance.isAssetDisabledForLifecycle(inactive)).toBe(true);

      fixture.componentInstance.openDisposeModal(retired);
      expect(fixture.componentInstance.showDisposeModal()).toBe(false);
      fixture.componentInstance.openTransferModal(inactive);
      expect(fixture.componentInstance.showTransferModal()).toBe(false);
    });

    it('disposes an active asset, omits blank disposalDate, reloads, and toasts success', async () => {
      const { fixture, api, messageService } = setup();
      fixture.detectChanges();
      await fixture.whenStable();

      fixture.componentInstance.openDisposeModal(activeAsset);
      fixture.componentInstance.disposeForm.set({ reason: ' End of life ', disposalDate: '', disposalValue: 5000 });
      fixture.componentInstance.submitDispose();
      await fixture.whenStable();

      expect(api.disposeAsset).toHaveBeenCalledWith('a1', { reason: 'End of life', disposalValue: 5000 });
      expect(fixture.componentInstance.showDisposeModal()).toBe(false);
      expect(messageService.add).toHaveBeenCalledWith(expect.objectContaining({ severity: 'success', summary: 'Asset disposed' }));
    });

    it('shows an inline error when disposing fails', async () => {
      const { fixture, api } = setup();
      (api.disposeAsset as jest.Mock).mockReturnValue({
        subscribe: (handlers: { error: (err: ApiError) => void }) =>
          handlers.error({ status: 409, message: 'Asset is already retired', body: null }),
      });
      fixture.detectChanges();
      await fixture.whenStable();

      fixture.componentInstance.openDisposeModal(activeAsset);
      fixture.componentInstance.disposeForm.set({ reason: 'Broken' });
      fixture.componentInstance.submitDispose();
      await fixture.whenStable();

      expect(fixture.componentInstance.disposeError()).toBe('Asset is already retired');
      expect(fixture.componentInstance.disposeSaving()).toBe(false);
      expect(fixture.componentInstance.showDisposeModal()).toBe(true);
    });

    it('transfers an active asset to a different department and blocks same-department transfer', async () => {
      const { fixture, api, messageService } = setup();
      fixture.detectChanges();
      await fixture.whenStable();

      fixture.componentInstance.openTransferModal(activeAsset);
      fixture.componentInstance.transferForm.set({ departmentId: 'dept-1', notes: 'Same dept' });
      fixture.componentInstance.submitTransfer();
      expect(api.transferAsset).not.toHaveBeenCalled();

      fixture.componentInstance.transferForm.set({ departmentId: 'dept-2', notes: ' Moved to ICU ' });
      fixture.componentInstance.submitTransfer();
      await fixture.whenStable();

      expect(api.transferAsset).toHaveBeenCalledWith('a1', { departmentId: 'dept-2', notes: 'Moved to ICU' });
      expect(fixture.componentInstance.showTransferModal()).toBe(false);
      expect(messageService.add).toHaveBeenCalledWith(expect.objectContaining({ severity: 'success', summary: 'Asset transferred' }));
    });

    it('shows an inline error when transferring fails', async () => {
      const { fixture, api } = setup();
      (api.transferAsset as jest.Mock).mockReturnValue({
        subscribe: (handlers: { error: (err: ApiError) => void }) =>
          handlers.error({ status: 409, message: 'Already in department', body: null }),
      });
      fixture.detectChanges();
      await fixture.whenStable();

      fixture.componentInstance.openTransferModal(activeAsset);
      fixture.componentInstance.transferForm.set({ departmentId: 'dept-2' });
      fixture.componentInstance.submitTransfer();
      await fixture.whenStable();

      expect(fixture.componentInstance.transferError()).toBe('Already in department');
      expect(fixture.componentInstance.transferSaving()).toBe(false);
      expect(fixture.componentInstance.showTransferModal()).toBe(true);
    });
  });
});

