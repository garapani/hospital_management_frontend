import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterModule } from '@angular/router';
import { TableLazyLoadEvent, TableModule } from 'primeng/table';
import { ButtonModule } from 'primeng/button';
import { TagModule } from 'primeng/tag';
import { DialogModule } from 'primeng/dialog';
import { FormsModule } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { TabsModule } from 'primeng/tabs';
import { MessageService } from 'primeng/api';
import { ApiError } from '@org/api-client';
import { TenantsApiService, ProvisionResult } from '../tenants-api.service.js';
import { SubscriptionsApiService } from '../subscriptions-api.service.js';
import { Subscription, SubscriptionStatus } from '../subscription.model.js';
import { packageDisplayName, packageSeverity, Tenant, tenantStatusSeverity } from '../tenant.model.js';

interface SelectOption {
  label: string;
  value: string;
}

interface ProvisionForm {
  hospitalId: string;
  hospitalName: string;
  packageCode: string;
  adminUsername: string;
  adminEmail: string;
  adminPassword: string;
}

const EMPTY_FORM: ProvisionForm = {
  hospitalId: '',
  hospitalName: '',
  packageCode: 'basic',
  adminUsername: '',
  adminEmail: '',
  adminPassword: '',
};

@Component({
  imports: [
    CurrencyPipe,
    DatePipe,
    RouterModule,
    TableModule,
    ButtonModule,
    TagModule,
    DialogModule,
    FormsModule,
    InputTextModule,
    SelectModule,
    TabsModule,
  ],
  selector: 'hms-tenant-list',
  templateUrl: './tenant-list.html',
})
export class TenantList {
  private readonly tenantsApi = inject(TenantsApiService);
  private readonly subscriptionsApi = inject(SubscriptionsApiService);
  private readonly messageService = inject(MessageService);

  readonly tenants = signal<Tenant[]>([]);
  readonly loading = signal(false);

  // Cross-tenant subscriptions tab state
  readonly subscriptions = signal<Subscription[]>([]);
  readonly subscriptionsLoading = signal(false);
  readonly subscriptionsTotalRecords = signal(0);
  readonly subscriptionsPageSize = signal(20);
  readonly subscriptionsFirstRecord = signal(0);
  readonly subscriptionStatusFilter = signal<SubscriptionStatus | 'all'>('all');
  readonly subscriptionStatusOptions = [
    { label: 'All statuses', value: 'all' },
    { label: 'Active', value: 'active' },
    { label: 'Canceled', value: 'canceled' },
  ];
  readonly filteredSubscriptions = computed(() => {
    const filter = this.subscriptionStatusFilter();
    const list = this.subscriptions();
    return filter === 'all' ? list : list.filter((s) => s.status === filter);
  });

  readonly tenantStatusSeverity = tenantStatusSeverity;
  readonly packageDisplayName = packageDisplayName;
  readonly packageSeverity = packageSeverity;

  subscriptionStatusSeverity(status: SubscriptionStatus): 'success' | 'danger' {
    return status === 'active' ? 'success' : 'danger';
  }

  // Provision modal state. Roles are NOT picked here anymore — the package decides which roles
  // are enabled (backend auto-enables the package's default roles); only the initial Hospital
  // Admin account is bootstrapped here (optional fields — the backend generates one otherwise).
  readonly showProvisionModal = signal(false);
  readonly provisionForm = signal<ProvisionForm>({ ...EMPTY_FORM });
  readonly provisionLoading = signal(false);
  /** Set when provision succeeds and the backend generated/handed back admin credentials. */
  readonly provisionResult = signal<ProvisionResult | null>(null);

  readonly packageOptions = signal<SelectOption[]>([]);

  // GET /tenants returns the full, unpaginated tenant list (platform-scale hospital counts
  // are small) — the table below paginates client-side rather than issuing paged requests.
  private load(): void {
    this.loading.set(true);
    this.tenantsApi.list().subscribe({
      next: (tenants) => {
        this.tenants.set(tenants);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Failed to load tenants',
        });
      },
    });
  }

  openProvisionModal(): void {
    this.provisionForm.set({ ...EMPTY_FORM });
    this.provisionResult.set(null);
    this.showProvisionModal.set(true);

    if (this.packageOptions().length === 0) {
      this.tenantsApi.listPackages().subscribe({
        next: (packages) => {
          this.packageOptions.set(packages.map((p) => ({ label: p.name, value: p.code })));
        },
        error: () => {
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: 'Could not load packages. Please try again.',
          });
        },
      });
    }
  }

  submitProvision(): void {
    this.provisionLoading.set(true);
    const form = this.provisionForm();
    this.tenantsApi
      .provision({
        hospitalId: form.hospitalId,
        hospitalName: form.hospitalName,
        packageCode: form.packageCode,
        adminUsername: form.adminUsername || undefined,
        adminEmail: form.adminEmail || undefined,
        adminPassword: form.adminPassword || undefined,
      })
      .subscribe({
        next: (result) => {
          this.provisionLoading.set(false);
          if (result.adminCredentials) {
            // Show the bootstrap credentials — they are the tenant's first login, so keep them
            // on screen until the platform admin copies them.
            this.provisionResult.set(result);
            return;
          }
          this.showProvisionModal.set(false);
          this.load();
          this.messageService.add({
            severity: 'success',
            summary: 'Tenant provisioned',
            detail: `${result.hospitalName} is live on ${packageDisplayName(result.packageCode)}.`,
          });
        },
        error: (error: ApiError) => {
          this.provisionLoading.set(false);
          // Toast, not silence — a failed provision must be visible (was a silent no-op before).
          this.messageService.add({
            severity: 'error',
            summary: 'Provision failed',
            detail: error.message || 'Could not provision the tenant. Please try again.',
          });
        },
      });
  }

  closeProvision(): void {
    this.showProvisionModal.set(false);
    if (this.provisionResult()) {
      this.provisionResult.set(null);
      this.load();
    }
  }

  onSubscriptionsLazyLoad(event: TableLazyLoadEvent): void {
    const rows = event.rows ?? this.subscriptionsPageSize();
    const page = Math.floor((event.first ?? 0) / rows) + 1;
    this.loadSubscriptions(page, rows);
  }

  loadSubscriptions(page: number, limit: number): void {
    this.subscriptionsLoading.set(true);
    this.subscriptionsFirstRecord.set((page - 1) * limit);
    this.subscriptionsApi.listAllSubscriptions({ page, limit }).subscribe({
      next: (result) => {
        this.subscriptions.set(result.data);
        this.subscriptionsTotalRecords.set(result.meta.total);
        this.subscriptionsLoading.set(false);
      },
      error: () => {
        this.subscriptionsLoading.set(false);
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Failed to load subscriptions',
        });
      },
    });
  }

  constructor() {
    this.load();
    this.loadSubscriptions(1, this.subscriptionsPageSize());
  }
}
