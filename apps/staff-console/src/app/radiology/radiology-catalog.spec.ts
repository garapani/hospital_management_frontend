import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { MessageService } from 'primeng/api';
import { AuthService } from '@org/auth';
import { RadiologyCatalog } from './radiology-catalog.js';
import { RadiologyApiService } from './radiology-api.service.js';
import {
  RadiologyImagingItem,
  RadiologyImagingType,
} from './radiology.model.js';

describe('RadiologyCatalog', () => {
  const types: RadiologyImagingType[] = [
    {
      id: 'type-1',
      name: 'X-Ray',
      procedureCoding: null,
      displaySequence: 1,
      createdAt: '2026-08-01T00:00:00Z',
      updatedAt: '2026-08-01T00:00:00Z',
    },
  ];
  const items: RadiologyImagingItem[] = [
    {
      id: 'item-1',
      imagingTypeId: 'type-1',
      name: 'Chest X-Ray PA',
      procedureCode: null,
      displaySequence: 1,
      price: 500,
      hsnSacCode: '9993',
      isActive: true,
      createdAt: '2026-08-01T00:00:00Z',
      updatedAt: '2026-08-01T00:00:00Z',
    },
  ];

  function setup(canManageCatalog = true) {
    const radiologyApi = {
      listImagingTypes: jest.fn().mockReturnValue(of(types)),
      listItemsByType: jest.fn().mockReturnValue(of(items)),
      createItem: jest.fn().mockReturnValue(of(items[0])),
      updateItem: jest.fn().mockReturnValue(of(items[0])),
    } as unknown as RadiologyApiService;
    const messageService = { add: jest.fn() } as unknown as MessageService;
    const auth = {
      hasPermission: (permission: string) =>
        permission === 'radiology.read' ||
        (canManageCatalog && permission === 'radiology.catalog.manage'),
    } as unknown as AuthService;

    TestBed.configureTestingModule({
      imports: [RadiologyCatalog],
      providers: [
        { provide: RadiologyApiService, useValue: radiologyApi },
        { provide: MessageService, useValue: messageService },
        { provide: AuthService, useValue: auth },
      ],
    });

    const fixture = TestBed.createComponent(RadiologyCatalog);
    return { fixture, radiologyApi, messageService };
  }

  it('loads imaging types on init', async () => {
    const { fixture, radiologyApi } = setup();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(radiologyApi.listImagingTypes).toHaveBeenCalledTimes(1);
    expect(fixture.componentInstance.types()).toEqual(types);
    expect(fixture.componentInstance.typeOptions()).toEqual([
      { label: 'X-Ray', value: 'type-1' },
    ]);
  });

  it('loads items when an imaging type is selected', async () => {
    const { fixture, radiologyApi } = setup();
    fixture.detectChanges();
    await fixture.whenStable();

    fixture.componentInstance.onTypeChange('type-1');

    expect(radiologyApi.listItemsByType).toHaveBeenCalledWith('type-1');
    expect(fixture.componentInstance.selectedTypeId()).toBe('type-1');
    expect(fixture.componentInstance.items()).toEqual(items);
  });

  it('clears items when the type selection is cleared', async () => {
    const { fixture } = setup();
    fixture.detectChanges();
    await fixture.whenStable();

    fixture.componentInstance.onTypeChange('type-1');
    fixture.componentInstance.onTypeChange('');

    expect(fixture.componentInstance.items()).toEqual([]);
    expect(fixture.componentInstance.loadingItems()).toBe(false);
  });

  it('clears the loading flag when loading types errors', async () => {
    const { fixture, radiologyApi } = setup();
    (radiologyApi.listImagingTypes as jest.Mock).mockReturnValue(
      throwError(() => new Error('boom')),
    );

    fixture.detectChanges();
    await fixture.whenStable();

    expect(fixture.componentInstance.loadingTypes()).toBe(false);
  });

  it('clears the loading flag when loading items errors', async () => {
    const { fixture, radiologyApi } = setup();
    (radiologyApi.listItemsByType as jest.Mock).mockReturnValue(
      throwError(() => new Error('boom')),
    );
    fixture.detectChanges();
    await fixture.whenStable();

    fixture.componentInstance.onTypeChange('type-1');

    expect(fixture.componentInstance.loadingItems()).toBe(false);
  });

  it('resets type selection via resetType()', async () => {
    const { fixture } = setup();
    fixture.detectChanges();
    await fixture.whenStable();

    fixture.componentInstance.onTypeChange('type-1');
    expect(fixture.componentInstance.selectedTypeId()).toBe('type-1');

    fixture.componentInstance.resetType();
    expect(fixture.componentInstance.selectedTypeId()).toBe('');
    expect(fixture.componentInstance.items()).toEqual([]);
  });

  describe('imaging item management', () => {
    it('exposes canManageCatalog from radiology.catalog.manage', () => {
      const { fixture } = setup(false);
      fixture.detectChanges();

      expect(fixture.componentInstance.canManageCatalog).toBe(false);
    });

    it('creates an imaging item with an HSN/SAC code and reloads the selected type', async () => {
      const { fixture, radiologyApi, messageService } = setup();
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.componentInstance.onTypeChange('type-1');

      fixture.componentInstance.openAddItemModal();
      fixture.componentInstance.itemForm.set({
        name: 'MRI Brain',
        procedureCode: 'MRI-BR',
        displaySequence: 2,
        price: 6000,
        hsnSacCode: ' 9993 ',
      });
      fixture.componentInstance.submitItem();
      await fixture.whenStable();

      expect(radiologyApi.createItem).toHaveBeenCalledWith({
        imagingTypeId: 'type-1',
        name: 'MRI Brain',
        procedureCode: 'MRI-BR',
        displaySequence: 2,
        price: 6000,
        hsnSacCode: '9993',
      });
      expect(radiologyApi.listItemsByType).toHaveBeenLastCalledWith('type-1');
      expect(fixture.componentInstance.showItemModal()).toBe(false);
      expect(messageService.add).toHaveBeenCalledWith(
        expect.objectContaining({
          severity: 'success',
          summary: 'Imaging item added',
        }),
      );
    });

    it('edits an imaging item and clears a blank HSN/SAC code to null', async () => {
      const { fixture, radiologyApi } = setup();
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.componentInstance.onTypeChange('type-1');

      fixture.componentInstance.openEditItemModal(items[0]);
      fixture.componentInstance.itemForm.set({
        ...fixture.componentInstance.itemForm(),
        name: 'Chest X-Ray AP',
        hsnSacCode: '',
      });
      fixture.componentInstance.submitItem();
      await fixture.whenStable();

      expect(radiologyApi.updateItem).toHaveBeenCalledWith('item-1', {
        name: 'Chest X-Ray AP',
        procedureCode: undefined,
        displaySequence: 1,
        price: 500,
        hsnSacCode: null,
      });
    });

    it('surfaces the backend error and keeps the dialog open', async () => {
      const { fixture, radiologyApi } = setup();
      (radiologyApi.createItem as jest.Mock).mockReturnValue(
        throwError(() => ({ message: 'Name already exists' })),
      );
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.componentInstance.onTypeChange('type-1');

      fixture.componentInstance.openAddItemModal();
      fixture.componentInstance.itemForm.set({
        name: 'Chest X-Ray PA',
        procedureCode: '',
        displaySequence: 0,
        price: null,
        hsnSacCode: '',
      });
      fixture.componentInstance.submitItem();
      await fixture.whenStable();

      expect(fixture.componentInstance.itemSaving()).toBe(false);
      expect(fixture.componentInstance.itemError()).toBe('Name already exists');
      expect(fixture.componentInstance.showItemModal()).toBe(true);
    });
  });
});
