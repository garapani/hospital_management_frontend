import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { MessageService } from 'primeng/api';
import { ApiError } from '@org/api-client';
import { TenantList } from './tenant-list.js';
import { TenantsApiService } from '../tenants-api.service.js';
import { SubscriptionsApiService } from '../subscriptions-api.service.js';

describe('TenantList', () => {
  function setup(provisionResult: 'ok' | 'error', listAllSubscriptionsMock?: jest.Mock) {
    const tenantsApi = {
      list: jest.fn().mockReturnValue(of([])),
      listPackages: jest.fn().mockReturnValue(
        of([
          { code: 'basic', name: 'Basic', description: null, modules: [], createdAt: '' },
          { code: 'standard', name: 'Standard', description: null, modules: [], createdAt: '' },
        ]),
      ),
      provision:
        provisionResult === 'ok'
          ? jest.fn().mockReturnValue(
              of({ hospitalId: 'h1', hospitalName: 'New Hospital', packageCode: 'basic' }),
            )
          : jest.fn().mockReturnValue(
              throwError(() => ({ status: 500, message: 'boom' } as ApiError)),
            ),
    } as unknown as TenantsApiService;
    const subscriptionsApi = {
      listAllSubscriptions:
        listAllSubscriptionsMock ??
        jest.fn().mockReturnValue(
          of({ data: [], meta: { total: 0, page: 1, limit: 20, totalPages: 0 } }),
        ),
    } as unknown as SubscriptionsApiService;
    const messageService = { add: jest.fn() } as unknown as MessageService;

    TestBed.configureTestingModule({
      imports: [TenantList],
      providers: [
        provideRouter([]),
        { provide: TenantsApiService, useValue: tenantsApi },
        { provide: SubscriptionsApiService, useValue: subscriptionsApi },
        { provide: MessageService, useValue: messageService },
      ],
    });

    const fixture = TestBed.createComponent(TenantList);
    return { fixture, tenantsApi, subscriptionsApi, messageService };
  }

  it('loads tenants and packages on open, with roles auto-enabled by the backend', async () => {
    const { fixture, tenantsApi } = setup('ok');
    fixture.detectChanges();
    await fixture.whenStable();

    fixture.componentInstance.openProvisionModal();
    await fixture.whenStable();

    expect(tenantsApi.list).toHaveBeenCalledTimes(1);
    expect(tenantsApi.listPackages).toHaveBeenCalledTimes(1);
    expect(fixture.componentInstance.packageOptions()).toEqual([
      { label: 'Basic', value: 'basic' },
      { label: 'Standard', value: 'standard' },
    ]);
    // The provision payload carries only package selection (roles are the package's business)
    // plus optional bootstrap-admin fields.
    expect(fixture.componentInstance.provisionForm()).toEqual({
      hospitalId: '',
      hospitalName: '',
      packageCode: 'basic',
      adminUsername: '',
      adminEmail: '',
      adminPassword: '',
    });
  });

  it('provisions with the selected package, reloads, and toasts success', async () => {
    const { fixture, tenantsApi, messageService } = setup('ok');
    fixture.detectChanges();
    await fixture.whenStable();

    fixture.componentInstance.provisionForm.set({
      hospitalId: 'new_hospital',
      hospitalName: 'New Hospital',
      packageCode: 'standard',
      adminUsername: '',
      adminEmail: '',
      adminPassword: '',
    });
    fixture.componentInstance.submitProvision();
    await fixture.whenStable();

    expect(tenantsApi.provision).toHaveBeenCalledWith({
      hospitalId: 'new_hospital',
      hospitalName: 'New Hospital',
      packageCode: 'standard',
      adminUsername: undefined,
      adminEmail: undefined,
      adminPassword: undefined,
    });
    expect(fixture.componentInstance.showProvisionModal()).toBe(false);
    expect(tenantsApi.list).toHaveBeenCalledTimes(2);
    expect(messageService.add).toHaveBeenCalledWith(
      expect.objectContaining({ severity: 'success', summary: 'Tenant provisioned' }),
    );
  });

  it('toasts the backend error instead of failing silently', async () => {
    const { fixture, messageService } = setup('error');
    fixture.detectChanges();
    await fixture.whenStable();

    fixture.componentInstance.openProvisionModal();
    fixture.componentInstance.provisionForm.set({
      hospitalId: 'dup_hospital',
      hospitalName: 'Dup Hospital',
      packageCode: 'basic',
      adminUsername: '',
      adminEmail: '',
      adminPassword: '',
    });
    fixture.componentInstance.submitProvision();
    await fixture.whenStable();

    expect(fixture.componentInstance.showProvisionModal()).toBe(true);
    expect(messageService.add).toHaveBeenCalledWith(
      expect.objectContaining({ severity: 'error', summary: 'Provision failed', detail: 'boom' }),
    );
  });

  it('keeps the modal open and shows generated admin credentials on success', async () => {
    const { fixture, tenantsApi, messageService } = setup('ok');
    (tenantsApi.provision as jest.Mock).mockReturnValue(
      of({
        hospitalId: 'h1',
        hospitalName: 'New Hospital',
        packageCode: 'basic',
        adminCredentials: { username: 'admin.h1', password: 'Secret123' },
      }),
    );
    fixture.detectChanges();
    await fixture.whenStable();

    fixture.componentInstance.openProvisionModal();
    fixture.componentInstance.provisionForm.set({
      hospitalId: 'h1',
      hospitalName: 'New Hospital',
      packageCode: 'basic',
      adminUsername: '',
      adminEmail: '',
      adminPassword: '',
    });
    fixture.componentInstance.submitProvision();
    await fixture.whenStable();

    expect(fixture.componentInstance.showProvisionModal()).toBe(true);
    expect(fixture.componentInstance.provisionResult()?.adminCredentials).toEqual({
      username: 'admin.h1',
      password: 'Secret123',
    });
    // No success toast needed while the credentials panel is on screen.
    expect(messageService.add).not.toHaveBeenCalled();

    fixture.componentInstance.closeProvision();
    expect(fixture.componentInstance.showProvisionModal()).toBe(false);
  });

  it('loads cross-tenant subscriptions on init and filters by status', async () => {
    const listAllSubscriptionsMock = jest.fn().mockReturnValue(
      of({
        data: [
          {
            id: 's1',
            tenantId: 't1',
            packageCode: 'basic',
            billingCycle: 'monthly',
            pricePerCycle: 5000,
            status: 'active',
            currentPeriodStart: '2026-08-01T00:00:00Z',
            currentPeriodEnd: '2026-09-01T00:00:00Z',
            createdAt: '2026-08-01T00:00:00Z',
          },
          {
            id: 's2',
            tenantId: 't2',
            packageCode: 'standard',
            billingCycle: 'annual',
            pricePerCycle: 90000,
            status: 'canceled',
            currentPeriodStart: '2026-01-01T00:00:00Z',
            currentPeriodEnd: '2027-01-01T00:00:00Z',
            createdAt: '2026-01-01T00:00:00Z',
          },
        ],
        meta: { total: 2, page: 1, limit: 20, totalPages: 1 },
      }),
    );
    const { fixture, subscriptionsApi } = setup('ok', listAllSubscriptionsMock);

    fixture.detectChanges();
    await fixture.whenStable();

    expect(subscriptionsApi.listAllSubscriptions).toHaveBeenCalledWith({ page: 1, limit: 20 });
    expect(fixture.componentInstance.filteredSubscriptions()).toHaveLength(2);

    fixture.componentInstance.subscriptionStatusFilter.set('active');
    expect(fixture.componentInstance.filteredSubscriptions().map((s) => s.id)).toEqual(['s1']);

    fixture.componentInstance.subscriptionStatusFilter.set('canceled');
    expect(fixture.componentInstance.filteredSubscriptions().map((s) => s.id)).toEqual(['s2']);
  });

  it('toasts an error and clears loading when loading subscriptions fails', async () => {
    const listAllSubscriptionsMock = jest.fn().mockReturnValue(
      throwError(() => new Error('boom')),
    );
    const { fixture, messageService } = setup('ok', listAllSubscriptionsMock);

    fixture.detectChanges();
    await fixture.whenStable();

    expect(fixture.componentInstance.subscriptionsLoading()).toBe(false);
    expect(messageService.add).toHaveBeenCalledWith(
      expect.objectContaining({ severity: 'error', summary: 'Error', detail: 'Failed to load subscriptions' }),
    );
  });
});
