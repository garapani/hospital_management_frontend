import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TableModule } from 'primeng/table';
import { SelectModule } from 'primeng/select';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { InputNumberModule } from 'primeng/inputnumber';
import { MessageService } from 'primeng/api';
import { ApiError } from '@org/api-client';
import { AuthService, Permissions } from '@org/auth';

import { RadiologyApiService } from './radiology-api.service.js';
import {
  RadiologyImagingItem,
  RadiologyImagingType,
} from './radiology.model.js';

interface RadiologyItemFormState {
  name: string;
  procedureCode: string;
  displaySequence: number;
  price: number | null;
  hsnSacCode: string;
}

const EMPTY_ITEM_FORM: RadiologyItemFormState = {
  name: '',
  procedureCode: '',
  displaySequence: 0,
  price: null,
  hsnSacCode: '',
};

@Component({
  selector: 'hms-radiology-catalog',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    TableModule,
    SelectModule,
    ButtonModule,
    DialogModule,
    InputTextModule,
    InputNumberModule,
  ],
  templateUrl: './radiology-catalog.html',
})
export class RadiologyCatalog {
  private readonly radiologyApi = inject(RadiologyApiService);
  private readonly messageService = inject(MessageService);
  readonly auth = inject(AuthService);
  readonly canManageCatalog = this.auth.hasPermission(
    Permissions.RADIOLOGY_CATALOG_MANAGE,
  );

  readonly types = signal<RadiologyImagingType[]>([]);
  readonly items = signal<RadiologyImagingItem[]>([]);
  readonly selectedTypeId = signal('');
  readonly loadingTypes = signal(false);
  readonly loadingItems = signal(false);

  readonly showItemModal = signal(false);
  readonly editingItemId = signal<string | null>(null);
  readonly itemForm = signal<RadiologyItemFormState>({ ...EMPTY_ITEM_FORM });
  readonly itemSaving = signal(false);
  readonly itemError = signal<string | null>(null);

  readonly typeOptions = computed(() =>
    this.types().map((t) => ({ label: t.name, value: t.id })),
  );

  private itemsRequestToken = 0;

  constructor() {
    this.loadTypes();
  }

  loadTypes(): void {
    this.loadingTypes.set(true);
    this.radiologyApi.listImagingTypes().subscribe({
      next: (types) => {
        this.types.set(types);
        this.loadingTypes.set(false);
      },
      error: () => this.loadingTypes.set(false),
    });
  }

  onTypeChange(typeId: string | null): void {
    const id = typeId ?? '';
    this.selectedTypeId.set(id);
    this.items.set([]);
    const requestToken = ++this.itemsRequestToken;
    if (!id) return;

    this.loadingItems.set(true);
    this.radiologyApi.listItemsByType(id).subscribe({
      next: (items) => {
        if (requestToken !== this.itemsRequestToken) return;
        this.items.set(items);
        this.loadingItems.set(false);
      },
      error: () => {
        if (requestToken !== this.itemsRequestToken) return;
        this.loadingItems.set(false);
      },
    });
  }

  resetType(): void {
    this.onTypeChange(null);
  }

  openAddItemModal(): void {
    if (!this.selectedTypeId()) {
      return;
    }
    this.editingItemId.set(null);
    this.itemForm.set({ ...EMPTY_ITEM_FORM });
    this.itemError.set(null);
    this.showItemModal.set(true);
  }

  openEditItemModal(item: RadiologyImagingItem): void {
    this.editingItemId.set(item.id);
    this.itemForm.set({
      name: item.name,
      procedureCode: item.procedureCode ?? '',
      displaySequence: item.displaySequence,
      price: item.price,
      hsnSacCode: item.hsnSacCode ?? '',
    });
    this.itemError.set(null);
    this.showItemModal.set(true);
  }

  submitItem(): void {
    const imagingTypeId = this.selectedTypeId();
    const editingId = this.editingItemId();
    const form = this.itemForm();
    const name = form.name.trim();
    if ((!imagingTypeId && !editingId) || !name) {
      return;
    }
    const procedureCode = form.procedureCode.trim() || undefined;
    const hsnSacCode = form.hsnSacCode.trim()
      ? form.hsnSacCode.trim().toUpperCase()
      : null;

    this.itemSaving.set(true);
    this.itemError.set(null);
    const request$ = editingId
      ? this.radiologyApi.updateItem(editingId, {
          name,
          procedureCode,
          displaySequence: form.displaySequence ?? 0,
          price: form.price ?? undefined,
          hsnSacCode,
        })
      : this.radiologyApi.createItem({
          imagingTypeId: imagingTypeId as string,
          name,
          procedureCode,
          displaySequence: form.displaySequence ?? 0,
          price: form.price ?? undefined,
          hsnSacCode,
        });

    request$.subscribe({
      next: () => {
        this.itemSaving.set(false);
        this.showItemModal.set(false);
        if (imagingTypeId) {
          this.onTypeChange(imagingTypeId);
        }
        this.messageService.add({
          severity: 'success',
          summary: editingId ? 'Imaging item updated' : 'Imaging item added',
          detail: name,
        });
      },
      error: (err: ApiError) => {
        this.itemSaving.set(false);
        this.itemError.set(err.message || 'Failed to save the imaging item.');
      },
    });
  }
}
