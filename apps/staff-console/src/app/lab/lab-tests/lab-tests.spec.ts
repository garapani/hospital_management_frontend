import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { MessageService } from 'primeng/api';
import { AuthService } from '@org/auth';
import { LabTests } from './lab-tests.js';
import { LabApiService, LabTest, LabTestCategory } from '../lab-api.service.js';

describe('LabTests', () => {
  const categories: LabTestCategory[] = [
    {
      id: 'cat-1',
      name: 'Hematology',
      displaySequence: 1,
      createdAt: '2026-08-01T00:00:00Z',
      updatedAt: '2026-08-01T00:00:00Z',
    },
    {
      id: 'cat-2',
      name: 'Biochemistry',
      displaySequence: 2,
      createdAt: '2026-08-01T00:00:00Z',
      updatedAt: '2026-08-01T00:00:00Z',
    },
  ];

  const tests: LabTest[] = [
    {
      id: 'test-1',
      categoryId: 'cat-1',
      name: 'Complete Blood Count',
      code: 'CBC',
      specimenType: 'Blood',
      price: 350,
      hsnSacCode: '9993',
      isActive: true,
      createdAt: '2026-08-01T00:00:00Z',
      updatedAt: '2026-08-01T00:00:00Z',
    },
    {
      id: 'test-2',
      categoryId: 'cat-2',
      name: 'Lipid Profile',
      code: 'LIPID',
      specimenType: 'Blood',
      price: null,
      hsnSacCode: null,
      isActive: true,
      createdAt: '2026-08-01T00:00:00Z',
      updatedAt: '2026-08-01T00:00:00Z',
    },
  ];

  function setup(
    labApiOverrides: Partial<LabApiService> = {},
    canManageCatalog = true,
  ) {
    const labApi = {
      listCategories: jest.fn().mockReturnValue(of(categories)),
      listTestsByCategory: jest.fn().mockReturnValue(of(tests)),
      createTest: jest.fn().mockReturnValue(of(tests[0])),
      updateTest: jest.fn().mockReturnValue(of(tests[0])),
      ...labApiOverrides,
    } as unknown as LabApiService;
    const messageService = { add: jest.fn() } as unknown as MessageService;
    const auth = {
      hasPermission: (permission: string) =>
        canManageCatalog && permission === 'lab.catalog.manage',
    } as unknown as AuthService;

    TestBed.configureTestingModule({
      imports: [LabTests],
      providers: [
        { provide: LabApiService, useValue: labApi },
        { provide: MessageService, useValue: messageService },
        { provide: AuthService, useValue: auth },
      ],
    });

    const fixture = TestBed.createComponent(LabTests);
    return { fixture, labApi, messageService };
  }

  it('loads categories on init and selects the first category', async () => {
    const { fixture, labApi } = setup();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(labApi.listCategories).toHaveBeenCalledTimes(1);
    expect(fixture.componentInstance.categories()).toEqual(categories);
    expect(fixture.componentInstance.selectedCategoryId()).toBe('cat-1');
    expect(labApi.listTestsByCategory).toHaveBeenCalledWith('cat-1');
    expect(fixture.componentInstance.tests()).toEqual(tests);
  });

  it('loads the tests for a newly selected category', async () => {
    const { fixture, labApi } = setup();
    fixture.detectChanges();
    await fixture.whenStable();

    fixture.componentInstance.selectCategory('cat-2');

    expect(fixture.componentInstance.selectedCategoryId()).toBe('cat-2');
    expect(labApi.listTestsByCategory).toHaveBeenCalledWith('cat-2');
    expect(fixture.componentInstance.tests()).toEqual(tests);
  });

  it('ignores an undefined tab selection', async () => {
    const { fixture, labApi } = setup();
    fixture.detectChanges();
    await fixture.whenStable();

    fixture.componentInstance.selectCategory(undefined);

    expect(labApi.listTestsByCategory).toHaveBeenCalledTimes(1);
  });

  it('clears the loading flag when categories fail to load', async () => {
    const { fixture } = setup({
      listCategories: jest
        .fn()
        .mockReturnValue(throwError(() => new Error('boom'))),
    });
    fixture.detectChanges();
    await fixture.whenStable();

    expect(fixture.componentInstance.categories()).toEqual([]);
    expect(fixture.componentInstance.loadingCategories()).toBe(false);
  });

  it('clears the loading flag when the tests request errors', async () => {
    const { fixture } = setup({
      listTestsByCategory: jest
        .fn()
        .mockReturnValue(throwError(() => new Error('boom'))),
    });
    fixture.detectChanges();
    await fixture.whenStable();

    expect(fixture.componentInstance.tests()).toEqual([]);
    expect(fixture.componentInstance.loadingTests()).toBe(false);
  });

  describe('lab test management', () => {
    it('exposes canManageCatalog from lab.catalog.manage', () => {
      const { fixture } = setup({}, false);
      fixture.detectChanges();

      expect(fixture.componentInstance.canManageCatalog).toBe(false);
    });

    it('creates a test with an HSN/SAC code (uppercased) and reloads the category', async () => {
      const { fixture, labApi, messageService } = setup();
      fixture.detectChanges();
      await fixture.whenStable();

      fixture.componentInstance.openAddTestModal();
      fixture.componentInstance.testForm.set({
        name: 'Thyroid Profile',
        code: 'THY',
        specimenType: 'Blood',
        price: 500,
        hsnSacCode: ' 9993 ',
      });
      fixture.componentInstance.submitTest();
      await fixture.whenStable();

      expect(labApi.createTest).toHaveBeenCalledWith({
        categoryId: 'cat-1',
        name: 'Thyroid Profile',
        code: 'THY',
        specimenType: 'Blood',
        price: 500,
        hsnSacCode: '9993',
      });
      expect(fixture.componentInstance.showTestModal()).toBe(false);
      expect(labApi.listTestsByCategory).toHaveBeenLastCalledWith('cat-1');
      expect(messageService.add).toHaveBeenCalledWith(
        expect.objectContaining({ severity: 'success', summary: 'Test added' }),
      );
    });

    it('edits a test and clears a blank HSN/SAC code to null', async () => {
      const { fixture, labApi } = setup();
      fixture.detectChanges();
      await fixture.whenStable();

      fixture.componentInstance.openEditTestModal(tests[0]);
      fixture.componentInstance.testForm.set({
        ...fixture.componentInstance.testForm(),
        name: 'CBC (updated)',
        hsnSacCode: '  ',
      });
      fixture.componentInstance.submitTest();
      await fixture.whenStable();

      expect(labApi.updateTest).toHaveBeenCalledWith('test-1', {
        name: 'CBC (updated)',
        code: 'CBC',
        specimenType: 'Blood',
        price: 350,
        hsnSacCode: null,
      });
      expect(fixture.componentInstance.editingTestId()).toBe('test-1');
    });

    it('surfaces the backend error and keeps the dialog open when saving fails', async () => {
      const { fixture } = setup({
        createTest: jest
          .fn()
          .mockReturnValue(
            throwError(() => ({ message: 'Code already in use' })),
          ),
      });
      fixture.detectChanges();
      await fixture.whenStable();

      fixture.componentInstance.openAddTestModal();
      fixture.componentInstance.testForm.set({
        name: 'CBC',
        code: 'CBC',
        specimenType: 'Blood',
        price: null,
        hsnSacCode: '',
      });
      fixture.componentInstance.submitTest();
      await fixture.whenStable();

      expect(fixture.componentInstance.testSaving()).toBe(false);
      expect(fixture.componentInstance.testError()).toBe('Code already in use');
      expect(fixture.componentInstance.showTestModal()).toBe(true);
    });
  });
});
