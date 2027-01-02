import { TestBed } from '@angular/core/testing';
import {
  ActivatedRoute,
  convertToParamMap,
  provideRouter,
} from '@angular/router';
import { of, throwError } from 'rxjs';
import { ConfirmationService, Confirmation } from 'primeng/api';
import { AuthService } from '@org/auth';
import { PharmacyDispensingDetail } from './pharmacy-dispensing-detail.js';
import { PharmacyDispensingApiService } from './pharmacy-dispensing-api.service.js';
import { PharmacyDispensing } from './pharmacy-dispensing.model.js';
import { DirectoryResolverService } from '../directory/directory-resolver.service.js';

const directoryResolverProvider = {
  provide: DirectoryResolverService,
  useValue: {
    resolve: jest.fn().mockReturnValue(of(null)),
  } as unknown as DirectoryResolverService,
};

describe('PharmacyDispensingDetail', () => {
  const dispensing: PharmacyDispensing = {
    id: 'disp-1',
    orderItemId: 'order-1',
    inventoryItemId: 'inv-1',
    dispensingNumber: 'PH-2026-0001',
    quantity: '2',
    status: 'Pending',
    dispensedBy: null,
    dispensedAt: null,
    cancelReason: null,
    reversedBy: null,
    reversedAt: null,
    reversalReason: null,
    createdAt: '2026-08-01T00:00:00Z',
    updatedAt: '2026-08-01T00:00:00Z',
  };

  function setup() {
    const pharmacyApi = {
      getById: jest.fn().mockReturnValue(of(dispensing)),
      dispense: jest.fn().mockReturnValue(
        of({
          ...dispensing,
          status: 'Dispensed',
          dispensedBy: 'user-1',
          dispensedAt: '2026-08-02T00:00:00Z',
        }),
      ),
      cancel: jest.fn().mockReturnValue(
        of({
          ...dispensing,
          status: 'Cancelled',
          cancelReason: 'Wrong item',
        }),
      ),
      reverse: jest.fn().mockReturnValue(
        of({
          ...dispensing,
          status: 'Reversed',
          reversalReason: 'Dispensed to wrong patient',
          reversedAt: '2026-08-03T00:00:00Z',
        }),
      ),
      getDispensingLabelPdf: jest
        .fn()
        .mockReturnValue(
          of(new Blob(['%PDF-fake'], { type: 'application/pdf' })),
        ),
    } as unknown as PharmacyDispensingApiService;
    const auth = { hasPermission: () => true } as unknown as AuthService;
    const activatedRoute = {
      paramMap: of(convertToParamMap({ id: 'disp-1' })),
    } as unknown as ActivatedRoute;

    TestBed.configureTestingModule({
      imports: [PharmacyDispensingDetail],
      providers: [
        provideRouter([]),
        { provide: PharmacyDispensingApiService, useValue: pharmacyApi },
        { provide: AuthService, useValue: auth },
        { provide: ActivatedRoute, useValue: activatedRoute },
        directoryResolverProvider,
      ],
    });

    const fixture = TestBed.createComponent(PharmacyDispensingDetail);
    // The app provides ConfirmationService at the shell level (mirrored in test-setup.ts), so
    // spy on that instance and auto-accept — no <p-confirmDialog> is rendered in these tests.
    const confirmationService =
      fixture.debugElement.injector.get(ConfirmationService);
    jest
      .spyOn(confirmationService, 'confirm')
      .mockImplementation((c: Confirmation) => {
        c.accept?.();
        return confirmationService;
      });
    return { fixture, pharmacyApi, confirmationService };
  }

  it('loads the dispensing record on init', async () => {
    const { fixture } = setup();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(fixture.componentInstance.dispensing()).toEqual(dispensing);
    expect(fixture.componentInstance.loading()).toBe(false);
  });

  it('clears the loading flag when the initial load errors', async () => {
    const pharmacyApi = {
      getById: jest.fn().mockReturnValue(throwError(() => new Error('boom'))),
    } as unknown as PharmacyDispensingApiService;
    const auth = { hasPermission: () => true } as unknown as AuthService;
    const activatedRoute = {
      paramMap: of(convertToParamMap({ id: 'disp-1' })),
    } as unknown as ActivatedRoute;
    TestBed.configureTestingModule({
      imports: [PharmacyDispensingDetail],
      providers: [
        provideRouter([]),
        { provide: PharmacyDispensingApiService, useValue: pharmacyApi },
        { provide: AuthService, useValue: auth },
        { provide: ActivatedRoute, useValue: activatedRoute },
        directoryResolverProvider,
      ],
    });
    const fixture = TestBed.createComponent(PharmacyDispensingDetail);

    fixture.detectChanges();
    await fixture.whenStable();

    expect(fixture.componentInstance.loading()).toBe(false);
  });

  it('confirms before dispensing, via the dispense endpoint, and updates status', async () => {
    const { fixture, pharmacyApi, confirmationService } = setup();
    fixture.detectChanges();
    await fixture.whenStable();

    fixture.componentInstance.dispenseDrug();

    expect(confirmationService.confirm).toHaveBeenCalled();
    expect(pharmacyApi.dispense).toHaveBeenCalledWith('disp-1');
    expect(fixture.componentInstance.dispensing()?.status).toBe('Dispensed');
  });

  it('cancels a pending dispensing with a reason', async () => {
    const { fixture, pharmacyApi } = setup();
    fixture.detectChanges();
    await fixture.whenStable();

    fixture.componentInstance.openCancelModal();
    fixture.componentInstance.cancelReason.set('Wrong item');
    fixture.componentInstance.confirmCancel();
    await fixture.whenStable();

    expect(pharmacyApi.cancel).toHaveBeenCalledWith('disp-1', 'Wrong item');
    expect(fixture.componentInstance.dispensing()?.status).toBe('Cancelled');
    expect(fixture.componentInstance.showCancelModal()).toBe(false);
  });

  it('reverses a dispensed record, requiring a reason', async () => {
    const { fixture, pharmacyApi } = setup();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.componentInstance.dispensing.set({
      ...dispensing,
      status: 'Dispensed',
    });

    fixture.componentInstance.openReverseModal();
    fixture.componentInstance.confirmReverse();
    expect(pharmacyApi.reverse).not.toHaveBeenCalled();

    fixture.componentInstance.reversalReason.set('Dispensed to wrong patient');
    fixture.componentInstance.confirmReverse();
    await fixture.whenStable();

    expect(pharmacyApi.reverse).toHaveBeenCalledWith(
      'disp-1',
      'Dispensed to wrong patient',
    );
    expect(fixture.componentInstance.dispensing()?.status).toBe('Reversed');
    expect(fixture.componentInstance.showReverseModal()).toBe(false);
  });

  it('clears the dispensing flag when dispense errors', async () => {
    const { fixture, pharmacyApi } = setup();
    fixture.detectChanges();
    await fixture.whenStable();
    (pharmacyApi.dispense as jest.Mock).mockReturnValue(
      throwError(() => new Error('boom')),
    );

    fixture.componentInstance.dispenseDrug();

    expect(fixture.componentInstance.dispensingInProgress()).toBe(false);
  });

  it('does not dispense a record that is not Pending', async () => {
    const { fixture, pharmacyApi } = setup();
    fixture.detectChanges();
    await fixture.whenStable();

    fixture.componentInstance.dispensing.set({
      ...dispensing,
      status: 'Dispensed',
    });
    fixture.componentInstance.dispenseDrug();

    expect(pharmacyApi.dispense).not.toHaveBeenCalled();
  });

  describe('printDispensingLabel', () => {
    let openSpy: jest.SpyInstance;

    beforeEach(() => {
      URL.createObjectURL = jest.fn().mockReturnValue('blob:fake-url');
      URL.revokeObjectURL = jest.fn();
      openSpy = jest.spyOn(window, 'open').mockReturnValue(null);
    });

    afterEach(() => openSpy.mockRestore());

    it('fetches the dispensing label and opens it in a new tab', async () => {
      const { fixture, pharmacyApi } = setup();
      fixture.detectChanges();
      await fixture.whenStable();

      fixture.componentInstance.printDispensingLabel();
      await fixture.whenStable();

      expect(pharmacyApi.getDispensingLabelPdf).toHaveBeenCalledWith('disp-1');
      expect(openSpy).toHaveBeenCalledWith('blob:fake-url', '_blank');
      expect(fixture.componentInstance.printingLabel()).toBe(false);
    });

    it('toasts an error and clears loading when generating the label fails', async () => {
      const { fixture, pharmacyApi } = setup();
      fixture.detectChanges();
      await fixture.whenStable();
      (pharmacyApi.getDispensingLabelPdf as jest.Mock).mockReturnValue(
        throwError(() => new Error('boom')),
      );

      fixture.componentInstance.printDispensingLabel();
      await fixture.whenStable();

      expect(fixture.componentInstance.printingLabel()).toBe(false);
      expect(openSpy).not.toHaveBeenCalled();
    });
  });
});
