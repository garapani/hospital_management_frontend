import { CurrencyPipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TableLazyLoadEvent, TableModule } from 'primeng/table';
import { ButtonModule } from 'primeng/button';
import { TagModule } from 'primeng/tag';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { InputNumberModule } from 'primeng/inputnumber';
import { SelectModule } from 'primeng/select';
import { TabsModule } from 'primeng/tabs';
import { MessageService, ConfirmationService } from 'primeng/api';
import { ApiError } from '@org/api-client';
import { AuthService } from '@org/auth';
import { MasterDataApiService } from '../master-data/master-data-api.service.js';
import { FixedAssetsApiService } from './fixed-assets-api.service.js';
import {
  AssetDepreciationEntry,
  CreateFixedAssetDto,
  DisposeFixedAssetDto,
  FIXED_ASSET_CONDITIONS,
  FixedAsset,
  FixedAssetCategory,
  FixedAssetValuation,
  RunDepreciationDto,
  TransferFixedAssetDto,
  UpdateFixedAssetDto,
  fixedAssetStatusSeverity,
} from './fixed-assets.model.js';

const EMPTY_ASSET_FORM: CreateFixedAssetDto = { categoryId: '', name: '', purchaseDate: '', purchaseCost: 0 };

const MONTH_OPTIONS = [
  { label: 'January', value: 1 },
  { label: 'February', value: 2 },
  { label: 'March', value: 3 },
  { label: 'April', value: 4 },
  { label: 'May', value: 5 },
  { label: 'June', value: 6 },
  { label: 'July', value: 7 },
  { label: 'August', value: 8 },
  { label: 'September', value: 9 },
  { label: 'October', value: 10 },
  { label: 'November', value: 11 },
  { label: 'December', value: 12 },
];

@Component({
  imports: [CurrencyPipe, FormsModule, TableModule, ButtonModule, TagModule, DialogModule, InputTextModule, InputNumberModule, SelectModule, TabsModule],
  selector: 'hms-fixed-assets-console',
  templateUrl: './fixed-assets-console.html',
})
export class FixedAssetsConsole {
  private readonly api = inject(FixedAssetsApiService);
  private readonly masterDataApi = inject(MasterDataApiService);
  private readonly messageService = inject(MessageService);
  private readonly confirmationService = inject(ConfirmationService);
  readonly auth = inject(AuthService);
  readonly canManage = this.auth.hasPermission('fixed-asset.manage');
  readonly statusSeverity = fixedAssetStatusSeverity;

  readonly categories = signal<FixedAssetCategory[]>([]);
  readonly categoriesLoading = signal(false);
  readonly newCategoryName = signal('');
  readonly categorySaving = signal(false);

  readonly assets = signal<FixedAsset[]>([]);
  readonly assetsTotalRecords = signal(0);
  readonly assetsPageSize = signal(20);
  readonly assetsFirstRecord = signal(0);
  readonly assetsLoading = signal(false);
  readonly showAssetModal = signal(false);
  readonly assetForm = signal<CreateFixedAssetDto>(EMPTY_ASSET_FORM);
  readonly assetSaving = signal(false);
  readonly assetError = signal<string | null>(null);

  readonly showValuation = signal(false);
  readonly valuation = signal<FixedAssetValuation | null>(null);
  readonly valuationLoading = signal(false);
  readonly valuationAssetName = signal('');

  readonly conditionOptions = FIXED_ASSET_CONDITIONS.map((c) => ({ label: c, value: c }));
  readonly showEditModal = signal(false);
  readonly editingAssetId = signal<string | null>(null);
  readonly editingAssetCode = signal('');
  readonly editForm = signal<UpdateFixedAssetDto>({});
  readonly editSaving = signal(false);
  readonly editError = signal<string | null>(null);

  readonly monthOptions = MONTH_OPTIONS;
  readonly depreciationEntries = signal<AssetDepreciationEntry[]>([]);
  readonly depreciationTotalRecords = signal(0);
  readonly depreciationPageSize = signal(20);
  readonly depreciationFirstRecord = signal(0);
  readonly depreciationLoading = signal(false);
  readonly depreciationMonthFilter = signal<number | null>(null);
  readonly depreciationYearFilter = signal<number | null>(null);

  readonly showRunDepreciationModal = signal(false);
  readonly runDepreciationForm = signal<RunDepreciationDto>({
    month: new Date().getMonth() + 1,
    year: new Date().getFullYear(),
  });
  readonly runDepreciationSaving = signal(false);
  readonly runDepreciationError = signal<string | null>(null);

  readonly departmentOptions = signal<{ label: string; value: string }[]>([]);

  readonly showDisposeModal = signal(false);
  readonly disposingAsset = signal<FixedAsset | null>(null);
  readonly disposeForm = signal<DisposeFixedAssetDto>({ reason: '', disposalDate: '', disposalValue: undefined });
  readonly disposeSaving = signal(false);
  readonly disposeError = signal<string | null>(null);

  readonly showTransferModal = signal(false);
  readonly transferringAsset = signal<FixedAsset | null>(null);
  readonly transferForm = signal<TransferFixedAssetDto>({ departmentId: '', notes: '' });
  readonly transferSaving = signal(false);
  readonly transferError = signal<string | null>(null);

  get categoryOptions(): { label: string; value: string }[] {
    return this.categories()
      .filter((c) => c.isActive)
      .map((c) => ({ label: c.name, value: c.id }));
  }

  categoryNameFor(categoryId: string): string {
    return this.categories().find((c) => c.id === categoryId)?.name ?? categoryId;
  }

  assetLabelFor(assetId: string): string {
    const asset = this.assets().find((a) => a.id === assetId);
    return asset ? `${asset.assetCode} — ${asset.name}` : assetId;
  }

  constructor() {
    this.loadCategories();
    this.loadAssets(1, this.assetsPageSize());
    this.loadDepreciation(1, this.depreciationPageSize());
    this.masterDataApi.listDepartments().subscribe({
      next: (departments) =>
        this.departmentOptions.set(
          departments.filter((d) => d.isActive).map((d) => ({ label: d.departmentName, value: d.id })),
        ),
      error: () => this.departmentOptions.set([]),
    });
  }

  // --- Categories ---

  loadCategories(): void {
    this.categoriesLoading.set(true);
    this.api.listCategories().subscribe({
      next: (data) => {
        this.categories.set(data);
        this.categoriesLoading.set(false);
      },
      error: () => {
        this.categoriesLoading.set(false);
        this.messageService.add({ severity: 'error', summary: 'Error', detail: 'Could not load asset categories.' });
      },
    });
  }

  addCategory(): void {
    const name = this.newCategoryName().trim();
    if (!name) return;
    this.categorySaving.set(true);
    this.api.createCategory(name).subscribe({
      next: () => {
        this.categorySaving.set(false);
        this.newCategoryName.set('');
        this.loadCategories();
        this.messageService.add({ severity: 'success', summary: 'Category added', detail: name });
      },
      error: (err: ApiError) => {
        this.categorySaving.set(false);
        this.messageService.add({ severity: 'error', summary: 'Action failed', detail: err.message || 'Please try again.' });
      },
    });
  }

  toggleCategoryActive(category: FixedAssetCategory): void {
    const doToggle = () => {
      const action = category.isActive ? this.api.deactivateCategory(category.id) : this.api.reactivateCategory(category.id);
      action.subscribe({
        next: () => {
          this.loadCategories();
          this.messageService.add({
            severity: 'success',
            summary: category.isActive ? 'Category deactivated' : 'Category reactivated',
            detail: category.name,
          });
        },
        error: (err: ApiError) => {
          this.messageService.add({ severity: 'error', summary: 'Action failed', detail: err.message || 'Please try again.' });
        },
      });
    };

    if (!category.isActive) {
      doToggle();
      return;
    }
    this.confirmationService.confirm({
      header: 'Deactivate Category',
      message: `Deactivate "${category.name}"? It will no longer be selectable for new assets.`,
      icon: 'pi pi-exclamation-triangle',
      acceptButtonProps: { label: 'Deactivate', severity: 'danger' },
      rejectButtonProps: { label: 'Cancel', severity: 'secondary', outlined: true },
      accept: doToggle,
    });
  }

  // --- Assets ---

  onAssetsLazyLoad(event: TableLazyLoadEvent): void {
    const rows = event.rows ?? this.assetsPageSize();
    const page = Math.floor((event.first ?? 0) / rows) + 1;
    this.loadAssets(page, rows);
  }

  loadAssets(page: number, limit: number): void {
    this.assetsLoading.set(true);
    this.assetsFirstRecord.set((page - 1) * limit);
    this.api.listAssets({ page, limit }).subscribe({
      next: (result) => {
        this.assets.set(result.data);
        this.assetsTotalRecords.set(result.meta.total);
        this.assetsLoading.set(false);
      },
      error: () => {
        this.assetsLoading.set(false);
        this.messageService.add({ severity: 'error', summary: 'Error', detail: 'Could not load fixed assets.' });
      },
    });
  }

  openAssetModal(): void {
    this.assetForm.set(EMPTY_ASSET_FORM);
    this.assetError.set(null);
    this.showAssetModal.set(true);
  }

  submitAsset(): void {
    this.assetSaving.set(true);
    this.assetError.set(null);
    this.api.createAsset(this.assetForm()).subscribe({
      next: (asset) => {
        this.assetSaving.set(false);
        this.showAssetModal.set(false);
        this.loadAssets(1, this.assetsPageSize());
        this.messageService.add({ severity: 'success', summary: 'Asset registered', detail: asset.assetCode });
      },
      error: (err: ApiError) => {
        this.assetSaving.set(false);
        this.assetError.set(err.message || 'Failed to register the asset.');
      },
    });
  }

  toggleAssetActive(asset: FixedAsset): void {
    const doToggle = () => {
      const action = asset.isActive ? this.api.deactivateAsset(asset.id) : this.api.reactivateAsset(asset.id);
      action.subscribe({
        next: () => {
          this.loadAssets(1, this.assetsPageSize());
          this.messageService.add({
            severity: 'success',
            summary: asset.isActive ? 'Asset deactivated' : 'Asset reactivated',
            detail: asset.name,
          });
        },
        error: (err: ApiError) => {
          this.messageService.add({ severity: 'error', summary: 'Action failed', detail: err.message || 'Please try again.' });
        },
      });
    };

    if (!asset.isActive) {
      doToggle();
      return;
    }
    this.confirmationService.confirm({
      header: 'Deactivate Asset',
      message: `Deactivate "${asset.assetCode} — ${asset.name}"?`,
      icon: 'pi pi-exclamation-triangle',
      acceptButtonProps: { label: 'Deactivate', severity: 'danger' },
      rejectButtonProps: { label: 'Cancel', severity: 'secondary', outlined: true },
      accept: doToggle,
    });
  }

  viewValuation(asset: FixedAsset): void {
    this.valuationAssetName.set(`${asset.assetCode} — ${asset.name}`);
    this.valuationLoading.set(true);
    this.valuation.set(null);
    this.showValuation.set(true);
    this.api.getValuation(asset.id).subscribe({
      next: (data) => {
        this.valuation.set(data);
        this.valuationLoading.set(false);
      },
      error: () => {
        this.valuationLoading.set(false);
        this.messageService.add({ severity: 'error', summary: 'Error', detail: 'Could not load the valuation.' });
      },
    });
  }

  // --- Edit Asset ---

  openEditModal(asset: FixedAsset): void {
    this.editingAssetId.set(asset.id);
    this.editingAssetCode.set(asset.assetCode);
    this.editForm.set({
      name: asset.name,
      description: asset.description ?? undefined,
      purchaseDate: asset.purchaseDate,
      purchaseCost: asset.purchaseCost,
      supplierName: asset.supplierName ?? undefined,
      condition: asset.condition,
      usefulLifeYears: asset.usefulLifeYears ?? undefined,
      salvageValue: asset.salvageValue,
    });
    this.editError.set(null);
    this.showEditModal.set(true);
  }

  submitEdit(): void {
    const id = this.editingAssetId();
    if (!id) return;
    this.editSaving.set(true);
    this.editError.set(null);
    const currentPage = Math.floor(this.assetsFirstRecord() / this.assetsPageSize()) + 1;
    this.api.updateAsset(id, this.editForm()).subscribe({
      next: (updated) => {
        this.editSaving.set(false);
        this.showEditModal.set(false);
        this.loadAssets(currentPage, this.assetsPageSize());
        this.messageService.add({ severity: 'success', summary: 'Asset updated', detail: updated.assetCode });
      },
      error: (err: ApiError) => {
        this.editSaving.set(false);
        this.editError.set(err.message || 'Failed to update the asset.');
      },
    });
  }

  // --- Depreciation ---

  onDepreciationLazyLoad(event: TableLazyLoadEvent): void {
    const rows = event.rows ?? this.depreciationPageSize();
    const page = Math.floor((event.first ?? 0) / rows) + 1;
    this.loadDepreciation(page, rows);
  }

  applyDepreciationFilters(): void {
    this.loadDepreciation(1, this.depreciationPageSize());
  }

  resetDepreciationFilters(): void {
    this.depreciationMonthFilter.set(null);
    this.depreciationYearFilter.set(null);
    this.loadDepreciation(1, this.depreciationPageSize());
  }

  loadDepreciation(page: number, limit: number): void {
    this.depreciationLoading.set(true);
    this.depreciationFirstRecord.set((page - 1) * limit);
    this.api
      .listDepreciation({
        month: this.depreciationMonthFilter() ?? undefined,
        year: this.depreciationYearFilter() ?? undefined,
        page,
        limit,
      })
      .subscribe({
        next: (result) => {
          this.depreciationEntries.set(result.data);
          this.depreciationTotalRecords.set(result.meta.total);
          this.depreciationLoading.set(false);
        },
        error: () => {
          this.depreciationLoading.set(false);
          this.messageService.add({ severity: 'error', summary: 'Error', detail: 'Could not load depreciation history.' });
        },
      });
  }

  openRunDepreciationModal(): void {
    const now = new Date();
    this.runDepreciationForm.set({ month: now.getMonth() + 1, year: now.getFullYear() });
    this.runDepreciationError.set(null);
    this.showRunDepreciationModal.set(true);
  }

  submitRunDepreciation(): void {
    const form = this.runDepreciationForm();
    if (!form.month || form.month < 1 || form.month > 12 || !form.year) return;
    this.runDepreciationSaving.set(true);
    this.runDepreciationError.set(null);
    this.api.runDepreciation(form).subscribe({
      next: (entries) => {
        this.runDepreciationSaving.set(false);
        this.showRunDepreciationModal.set(false);
        this.loadDepreciation(1, this.depreciationPageSize());
        this.messageService.add({
          severity: 'success',
          summary: 'Depreciation accrued',
          detail: `${entries.length} ${entries.length === 1 ? 'entry' : 'entries'} posted for ${String(form.month).padStart(2, '0')}/${form.year}.`,
        });
      },
      error: (err: ApiError) => {
        this.runDepreciationSaving.set(false);
        this.runDepreciationError.set(err.message || 'Failed to run depreciation accrual.');
      },
    });
  }

  // --- Dispose Asset ---

  isAssetDisabledForLifecycle(asset: FixedAsset): boolean {
    return !asset.isActive || asset.condition === 'Retired';
  }

  departmentNameFor(departmentId: string | null): string {
    if (!departmentId) return 'Unassigned';
    return this.departmentOptions().find((d) => d.value === departmentId)?.label ?? departmentId;
  }

  openDisposeModal(asset: FixedAsset): void {
    if (this.isAssetDisabledForLifecycle(asset)) return;
    this.disposingAsset.set(asset);
    this.disposeForm.set({ reason: '', disposalDate: '', disposalValue: undefined });
    this.disposeError.set(null);
    this.showDisposeModal.set(true);
  }

  submitDispose(): void {
    const asset = this.disposingAsset();
    if (!asset) return;
    const form = this.disposeForm();
    const reason = form.reason.trim();
    if (!reason) return;

    const payload: DisposeFixedAssetDto = {
      reason,
      ...(form.disposalDate ? { disposalDate: form.disposalDate } : {}),
      ...(form.disposalValue !== undefined && form.disposalValue !== null ? { disposalValue: form.disposalValue } : {}),
    };

    this.disposeSaving.set(true);
    this.disposeError.set(null);
    const currentPage = Math.floor(this.assetsFirstRecord() / this.assetsPageSize()) + 1;
    this.api.disposeAsset(asset.id, payload).subscribe({
      next: (disposed) => {
        this.disposeSaving.set(false);
        this.showDisposeModal.set(false);
        this.loadAssets(currentPage, this.assetsPageSize());
        this.messageService.add({ severity: 'success', summary: 'Asset disposed', detail: disposed.assetCode });
      },
      error: (err: ApiError) => {
        this.disposeSaving.set(false);
        this.disposeError.set(err.message || 'Failed to dispose the asset.');
      },
    });
  }

  // --- Transfer Asset ---

  openTransferModal(asset: FixedAsset): void {
    if (this.isAssetDisabledForLifecycle(asset)) return;
    this.transferringAsset.set(asset);
    this.transferForm.set({ departmentId: '', notes: '' });
    this.transferError.set(null);
    this.showTransferModal.set(true);
  }

  submitTransfer(): void {
    const asset = this.transferringAsset();
    if (!asset) return;
    const form = this.transferForm();
    if (!form.departmentId || form.departmentId === asset.departmentId) return;

    const payload: TransferFixedAssetDto = {
      departmentId: form.departmentId,
      ...(form.notes?.trim() ? { notes: form.notes.trim() } : {}),
    };

    this.transferSaving.set(true);
    this.transferError.set(null);
    const currentPage = Math.floor(this.assetsFirstRecord() / this.assetsPageSize()) + 1;
    this.api.transferAsset(asset.id, payload).subscribe({
      next: (transferred) => {
        this.transferSaving.set(false);
        this.showTransferModal.set(false);
        this.loadAssets(currentPage, this.assetsPageSize());
        this.messageService.add({ severity: 'success', summary: 'Asset transferred', detail: transferred.assetCode });
      },
      error: (err: ApiError) => {
        this.transferSaving.set(false);
        this.transferError.set(err.message || 'Failed to transfer the asset.');
      },
    });
  }
}
