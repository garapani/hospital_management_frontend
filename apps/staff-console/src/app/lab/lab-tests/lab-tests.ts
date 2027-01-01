import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TabsModule } from 'primeng/tabs';
import { TableModule } from 'primeng/table';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { MessageService } from 'primeng/api';
import { ApiError } from '@org/api-client';
import { AuthService, Permissions } from '@org/auth';

import { LabApiService, LabTest, LabTestCategory } from '../lab-api.service.js';
import { labTestPrice } from '../lab.model.js';

interface LabTestFormState {
  name: string;
  code: string;
  specimenType: string;
  price: number | null;
  hsnSacCode: string;
}

const EMPTY_TEST_FORM: LabTestFormState = {
  name: '',
  code: '',
  specimenType: '',
  price: null,
  hsnSacCode: '',
};

@Component({
  selector: 'hms-lab-tests',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    TabsModule,
    TableModule,
    ButtonModule,
    DialogModule,
    InputNumberModule,
    InputTextModule,
  ],
  templateUrl: './lab-tests.html',
})
export class LabTests {
  private readonly labApi = inject(LabApiService);
  private readonly messageService = inject(MessageService);
  readonly auth = inject(AuthService);
  readonly canManageCatalog = this.auth.hasPermission(
    Permissions.LAB_CATALOG_MANAGE,
  );

  readonly categories = signal<LabTestCategory[]>([]);
  readonly loadingCategories = signal(false);
  readonly selectedCategoryId = signal<string | undefined>(undefined);
  readonly tests = signal<LabTest[]>([]);
  readonly loadingTests = signal(false);

  readonly showTestModal = signal(false);
  readonly editingTestId = signal<string | null>(null);
  readonly testForm = signal<LabTestFormState>({ ...EMPTY_TEST_FORM });
  readonly testSaving = signal(false);
  readonly testError = signal<string | null>(null);

  readonly price = labTestPrice;

  constructor() {
    this.loadCategories();
  }

  loadCategories() {
    this.loadingCategories.set(true);
    this.labApi.listCategories().subscribe({
      next: (categories) => {
        this.categories.set(categories);
        this.loadingCategories.set(false);
        const first = categories[0];
        if (first) {
          this.selectCategory(first.id);
        }
      },
      error: () => this.loadingCategories.set(false),
    });
  }

  selectCategory(categoryId: string | number | undefined) {
    if (categoryId === undefined) {
      return;
    }
    const id = String(categoryId);
    this.selectedCategoryId.set(id);
    this.loadTests(id);
  }

  loadTests(categoryId: string) {
    this.loadingTests.set(true);
    this.labApi.listTestsByCategory(categoryId).subscribe({
      next: (tests) => {
        this.tests.set(tests);
        this.loadingTests.set(false);
      },
      error: () => this.loadingTests.set(false),
    });
  }

  openAddTestModal(): void {
    if (!this.selectedCategoryId()) {
      return;
    }
    this.editingTestId.set(null);
    this.testForm.set({ ...EMPTY_TEST_FORM });
    this.testError.set(null);
    this.showTestModal.set(true);
  }

  openEditTestModal(test: LabTest): void {
    this.editingTestId.set(test.id);
    this.testForm.set({
      name: test.name,
      code: test.code,
      specimenType: test.specimenType,
      price: test.price,
      hsnSacCode: test.hsnSacCode ?? '',
    });
    this.testError.set(null);
    this.showTestModal.set(true);
  }

  submitTest(): void {
    const categoryId = this.selectedCategoryId();
    const editingId = this.editingTestId();
    const form = this.testForm();
    const name = form.name.trim();
    const code = form.code.trim();
    const specimenType = form.specimenType.trim();
    if ((!categoryId && !editingId) || !name || !code || !specimenType) {
      return;
    }
    const hsnSacCode = form.hsnSacCode.trim()
      ? form.hsnSacCode.trim().toUpperCase()
      : null;

    this.testSaving.set(true);
    this.testError.set(null);
    const request$ = editingId
      ? this.labApi.updateTest(editingId, {
          name,
          code,
          specimenType,
          price: form.price ?? undefined,
          hsnSacCode,
        })
      : this.labApi.createTest({
          categoryId: categoryId as string,
          name,
          code,
          specimenType,
          price: form.price ?? undefined,
          hsnSacCode,
        });

    request$.subscribe({
      next: () => {
        this.testSaving.set(false);
        this.showTestModal.set(false);
        if (categoryId) {
          this.loadTests(categoryId);
        }
        this.messageService.add({
          severity: 'success',
          summary: editingId ? 'Test updated' : 'Test added',
          detail: name,
        });
      },
      error: (err: ApiError) => {
        this.testSaving.set(false);
        this.testError.set(err.message || 'Failed to save the lab test.');
      },
    });
  }
}
