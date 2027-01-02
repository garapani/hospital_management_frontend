import { Route } from '@angular/router';
import {
  permissionGuard,
  platformGuard,
  tenantGuard,
  Permissions,
} from '@org/auth';
import { AppShell } from './shell/app-shell.js';
import { PlatformShell } from './shell/platform-shell.js';
import { Login } from './login/login.js';
import { ChangePassword } from './change-password/change-password.js';
import { rootRedirectGuard } from './root-redirect.guard.js';

export const appRoutes: Route[] = [
  // Bare '' cannot redirect to a fixed URL: the two audiences have different landing pages, and
  // a fixed target would bounce every user of the other audience off a guard.
  {
    path: '',
    pathMatch: 'full',
    canActivate: [rootRedirectGuard],
    children: [],
  },
  { path: 'login', component: Login },
  // Deliberately outside both shells and unguarded: login issues no tokens for accounts flagged
  // must-change-password, so the user has no session while on this screen (see AuthService).
  { path: 'change-password', component: ChangePassword },
  {
    path: '',
    component: PlatformShell,
    canActivate: [platformGuard],
    runGuardsAndResolvers: 'always',
    children: [
      {
        path: 'platform/dashboard',
        title: 'Platform Dashboard',
        loadComponent: () =>
          import('./admin-dashboard/admin-dashboard.js').then(
            (m) => m.AdminDashboard,
          ),
      },
      {
        path: 'platform/tenants',
        title: 'Tenants',
        loadComponent: () =>
          import('./tenants/tenant-list/tenant-list.js').then(
            (m) => m.TenantList,
          ),
      },
      {
        path: 'platform/tenants/:id',
        title: 'Tenant Details',
        loadComponent: () =>
          import('./tenants/tenant-detail/tenant-detail.js').then(
            (m) => m.TenantDetail,
          ),
      },
      {
        path: 'platform/catalog',
        title: 'Global Catalog',
        loadComponent: () =>
          import('./global-catalog/global-catalog-list.js').then(
            (m) => m.GlobalCatalogList,
          ),
      },
      {
        // Platform-global HSN/SAC template library: Super Admin only
        // (billing.gst-catalog.manage). Templates are advisory reference data; hospital admins
        // maintain their own catalog on /admin/billing-settings and import templates there.
        path: 'platform/gst-catalog',
        title: 'HSN/SAC Template Library',
        loadComponent: () =>
          import('./platform-gst/gst-catalog.js').then(
            (m) => m.PlatformGstCatalog,
          ),
        canActivate: [permissionGuard(Permissions.BILLING_GST_CATALOG_MANAGE)],
      },
      // Same components as the tenant tree's /admin/users and /admin/audit: both are scoped by the
      // JWT's tenant, so under a platform admin they resolve to platform admins and the platform
      // audit trail with no parameterization.
      {
        path: 'platform/admins',
        title: 'Platform Admins',
        loadComponent: () =>
          import('./users/user-list.js').then((m) => m.UserList),
      },
      {
        path: 'platform/admins/:id',
        title: 'Platform Admin Details',
        loadComponent: () =>
          import('./users/user-detail.js').then((m) => m.UserDetail),
      },
      {
        path: 'platform/audit',
        title: 'Platform Audit',
        loadComponent: () =>
          import('./audit/audit-list.js').then((m) => m.AuditList),
      },
    ],
  },
  {
    path: '',
    component: AppShell,
    // tenantGuard alone: its first branch already redirects unauthenticated users to /login, so
    // pairing it with authGuard would be redundant and asymmetric with the platform tree above.
    canActivate: [tenantGuard],
    // Angular reuses this parent route node across sibling-to-sibling navigation within the
    // shell and, by default, skips re-running canActivate when the node itself is reused —
    // 'always' forces the guard to actually run on every navigation, not just first entry.
    runGuardsAndResolvers: 'always',
    children: [
      {
        path: 'dashboard',
        title: 'Dashboard',
        loadComponent: () =>
          import('./dashboard/dashboard-home.js').then((m) => m.DashboardHome),
      },
      {
        // billing.read, not billing.manage — every role holding billing.manage already holds
        // billing.read too (seed-rbac-catalog.ts), and Auditor/Compliance's billing.read (added
        // specifically for read-only compliance visibility into invoices) was otherwise
        // unreachable since this route never accepted it. The write actions on these two screens
        // (Record Payment/Cancel/Return) independently check billing.manage themselves, so a
        // read-only visitor still sees no mutating controls.
        path: 'billing/invoices',
        title: 'Invoices',
        loadComponent: () =>
          import('./billing/invoice-list/invoice-list.js').then(
            (m) => m.InvoiceList,
          ),
        canActivate: [permissionGuard(Permissions.BILLING_READ)],
      },
      {
        path: 'billing/invoices/:id',
        title: 'Invoice Details',
        loadComponent: () =>
          import('./billing/invoice-detail/invoice-detail.js').then(
            (m) => m.InvoiceDetail,
          ),
        canActivate: [permissionGuard(Permissions.BILLING_READ)],
      },
      {
        path: 'billing/cashier-shifts',
        title: 'Cashier Shift',
        loadComponent: () =>
          import('./billing/cashier-shift/cashier-shift.js').then(
            (m) => m.CashierShiftComponent,
          ),
        canActivate: [permissionGuard(Permissions.BILLING_READ)],
      },
      {
        path: 'admin/billing-settings',
        title: 'Billing Settings',
        loadComponent: () =>
          import('./billing/billing-settings/billing-settings.js').then(
            (m) => m.BillingSettingsComponent,
          ),
        // billing.read opens the page read-only (rate overrides, GST summary, settings view);
        // every write control inside independently checks master-data.manage or
        // billing.gst-override.manage, matching the backend's PATCH permission split.
        canActivate: [
          permissionGuard([
            Permissions.MASTER_DATA_MANAGE,
            Permissions.BILLING_READ,
          ]),
        ],
      },
      {
        path: 'accounting',
        title: 'Accounting',
        loadComponent: () =>
          import('./accounting/accounting-console.js').then(
            (m) => m.AccountingConsole,
          ),
        canActivate: [permissionGuard(Permissions.ACCOUNTING_READ)],
      },
      {
        path: 'clinical/nursing',
        title: 'Nursing',
        loadComponent: () =>
          import('./nursing/nursing-console.js').then((m) => m.NursingConsole),
        canActivate: [permissionGuard(Permissions.NURSING_READ)],
      },
      {
        path: 'clinical/ot',
        title: 'Operation Theatre',
        loadComponent: () => import('./ot/ot-list.js').then((m) => m.OtList),
        canActivate: [permissionGuard(Permissions.OT_READ)],
      },
      {
        path: 'clinical/maternity',
        title: 'Maternity',
        loadComponent: () =>
          import('./maternity/maternity-list.js').then((m) => m.MaternityList),
        canActivate: [permissionGuard(Permissions.MATERNITY_READ)],
      },
      {
        path: 'clinical/vaccination',
        title: 'Vaccination',
        loadComponent: () =>
          import('./vaccination/vaccination-list.js').then(
            (m) => m.VaccinationList,
          ),
        canActivate: [permissionGuard(Permissions.VACCINATION_READ)],
      },
      {
        path: 'cssd',
        title: 'CSSD',
        loadComponent: () =>
          import('./cssd/cssd-console.js').then((m) => m.CssdConsole),
        canActivate: [permissionGuard(Permissions.CSSD_READ)],
      },
      {
        path: 'ward-supply',
        title: 'Ward Supply',
        loadComponent: () =>
          import('./ward-supply/ward-supply-console.js').then(
            (m) => m.WardSupplyConsole,
          ),
        canActivate: [permissionGuard(Permissions.WARD_SUPPLY_READ)],
      },
      {
        path: 'fixed-assets',
        title: 'Fixed Assets',
        loadComponent: () =>
          import('./fixed-assets/fixed-assets-console.js').then(
            (m) => m.FixedAssetsConsole,
          ),
        canActivate: [permissionGuard(Permissions.FIXED_ASSET_READ)],
      },
      {
        path: 'fraction',
        title: 'Doctor Revenue Share',
        loadComponent: () =>
          import('./fraction/fraction-console.js').then(
            (m) => m.FractionConsole,
          ),
        canActivate: [permissionGuard(Permissions.FRACTION_READ)],
      },
      {
        path: 'helpdesk',
        title: 'Helpdesk',
        loadComponent: () =>
          import('./helpdesk/helpdesk-list.js').then((m) => m.HelpdeskList),
        // OR'd with HELPDESK_CREATE: every staff role can raise a ticket, but only
        // Helpdesk Agent/Hospital Admin/Super Admin hold HELPDESK_READ — a create-only role
        // still needs to reach this screen to see and file their own tickets.
        canActivate: [
          permissionGuard([
            Permissions.HELPDESK_READ,
            Permissions.HELPDESK_CREATE,
          ]),
        ],
      },
      {
        path: 'helpdesk/:id',
        title: 'Ticket Details',
        // Not OR'd with HELPDESK_CREATE — GET /helpdesk/tickets/:id is HELPDESK_READ-only on the
        // backend, so a create-only user reaching this route would always 403.
        loadComponent: () =>
          import('./helpdesk/helpdesk-ticket-detail.js').then(
            (m) => m.HelpdeskTicketDetail,
          ),
        canActivate: [permissionGuard(Permissions.HELPDESK_READ)],
      },
      {
        path: 'ssu',
        title: 'Social Service (SSU)',
        loadComponent: () => import('./ssu/ssu-list.js').then((m) => m.SsuList),
        canActivate: [permissionGuard(Permissions.SSU_READ)],
      },
      {
        path: 'marketing',
        title: 'Marketing',
        loadComponent: () =>
          import('./marketing/marketing-list.js').then((m) => m.MarketingList),
        // OR'd with MARKETING_CREATE: Receptionist / Front Desk and Billing/Accounts Staff can
        // record referrals without holding MARKETING_READ (matching /helpdesk above).
        canActivate: [
          permissionGuard([
            Permissions.MARKETING_READ,
            Permissions.MARKETING_CREATE,
          ]),
        ],
      },
      {
        path: 'admin/users',
        title: 'Staff Accounts',
        loadComponent: () =>
          import('./users/user-list.js').then((m) => m.UserList),
        canActivate: [permissionGuard(Permissions.IDENTITY_ACCOUNTS_MANAGE)],
      },
      {
        path: 'admin/users/:id',
        title: 'Staff Account Details',
        loadComponent: () =>
          import('./users/user-detail.js').then((m) => m.UserDetail),
        canActivate: [permissionGuard(Permissions.IDENTITY_ACCOUNTS_MANAGE)],
      },
      {
        path: 'admin/master-data',
        title: 'Master Data',
        loadComponent: () =>
          import('./master-data/master-data-list.js').then(
            (m) => m.MasterDataList,
          ),
        canActivate: [permissionGuard(Permissions.MASTER_DATA_MANAGE)],
      },
      {
        // audit.read, not reporting.read — the backend added a dedicated audit.read permission
        // specifically so a role could hold audit access without a reporting mandate (or lose
        // reporting without losing audit); this route never adopted it, silently defeating that
        // decoupling. No live behavior change today (Super Admin/Hospital Admin/Auditor hold both),
        // but a future role granted only one of the two would otherwise be wrongly gated.
        path: 'admin/audit',
        title: 'Audit Trail',
        loadComponent: () =>
          import('./audit/audit-list.js').then((m) => m.AuditList),
        canActivate: [permissionGuard(Permissions.AUDIT_READ)],
      },
      {
        path: 'privacy/data-subject-requests',
        title: 'Data Subject Requests',
        loadComponent: () =>
          import('./privacy/data-subject-requests-list.js').then(
            (m) => m.DataSubjectRequestsList,
          ),
        canActivate: [permissionGuard(Permissions.PRIVACY_READ)],
      },
      {
        path: 'privacy/grievances',
        title: 'Grievances',
        loadComponent: () =>
          import('./privacy/grievances-list.js').then((m) => m.GrievancesList),
        canActivate: [permissionGuard(Permissions.PRIVACY_READ)],
      },
      {
        path: 'privacy/retention-policies',
        title: 'Retention Policies',
        loadComponent: () =>
          import('./privacy/retention-policies.js').then(
            (m) => m.RetentionPolicies,
          ),
        canActivate: [permissionGuard(Permissions.PRIVACY_READ)],
      },
      {
        path: 'privacy/breach-contacts',
        title: 'Breach Contacts',
        loadComponent: () =>
          import('./privacy/breach-contacts.js').then((m) => m.BreachContacts),
        canActivate: [permissionGuard(Permissions.PRIVACY_READ)],
      },
      {
        path: 'clinical/patients',
        title: 'Patients (PMI)',
        loadComponent: () =>
          import('./patients/patient-list.js').then((m) => m.PatientList),
        canActivate: [permissionGuard(Permissions.PATIENTS_READ)],
      },
      {
        path: 'clinical/patients/:id',
        title: 'Patient Details',
        loadComponent: () =>
          import('./patients/patient-detail.js').then((m) => m.PatientDetail),
        canActivate: [permissionGuard(Permissions.PATIENTS_READ)],
      },
      {
        path: 'clinical/triage',
        title: 'Triage / ER',
        loadComponent: () =>
          import('./triage/triage-list.js').then((m) => m.TriageList),
        canActivate: [permissionGuard(Permissions.TRIAGE_READ)],
      },
      {
        path: 'clinical/triage/:id',
        title: 'Triage Details',
        loadComponent: () =>
          import('./triage/triage-detail.js').then((m) => m.TriageDetail),
        canActivate: [permissionGuard(Permissions.TRIAGE_READ)],
      },
      {
        path: 'clinical/vitals',
        title: 'Vitals',
        loadComponent: () =>
          import('./vitals/vital-list.js').then((m) => m.VitalList),
        canActivate: [permissionGuard(Permissions.VITALS_READ)],
      },
      {
        path: 'clinical/encounters',
        title: 'Encounters',
        loadComponent: () =>
          import('./encounters/encounter-list.js').then((m) => m.EncounterList),
        canActivate: [permissionGuard(Permissions.ENCOUNTER_READ)],
      },
      {
        path: 'notifications',
        title: 'Notifications',
        loadComponent: () =>
          import('./notifications/notification-list.js').then(
            (m) => m.NotificationList,
          ),
      },
      {
        path: 'clinical/appointments',
        title: 'Appointments',
        loadComponent: () =>
          import('./appointments/appointment-list.js').then(
            (m) => m.AppointmentList,
          ),
        canActivate: [permissionGuard(Permissions.APPOINTMENTS_READ)],
      },
      {
        path: 'clinical/appointments/:id',
        title: 'Appointment Details',
        loadComponent: () =>
          import('./appointments/appointment-detail.js').then(
            (m) => m.AppointmentDetail,
          ),
        canActivate: [permissionGuard(Permissions.APPOINTMENTS_READ)],
      },
      {
        path: 'clinical/orders',
        title: 'Orders',
        loadComponent: () =>
          import('./orders/order-list.js').then((m) => m.OrderList),
        canActivate: [permissionGuard(Permissions.ORDER_READ)],
      },
      {
        path: 'clinical/orders/:id',
        title: 'Order Details',
        loadComponent: () =>
          import('./orders/order-detail.js').then((m) => m.OrderDetail),
        canActivate: [permissionGuard(Permissions.ORDER_READ)],
      },
      {
        path: 'clinical/lab',
        title: 'Lab / LIS',
        loadComponent: () =>
          import('./lab/lab-requisitions-list/lab-requisitions-list.js').then(
            (m) => m.LabRequisitionsList,
          ),
        canActivate: [permissionGuard(Permissions.LAB_READ)],
      },
      {
        path: 'clinical/lab/catalog',
        title: 'Lab Test Catalog',
        loadComponent: () =>
          import('./lab/lab-tests/lab-tests.js').then((m) => m.LabTests),
        canActivate: [permissionGuard(Permissions.LAB_CATALOG_MANAGE)],
      },
      {
        path: 'clinical/lab/:id',
        title: 'Lab Requisition Details',
        loadComponent: () =>
          import('./lab/lab-requisition-detail/lab-requisition-detail.js').then(
            (m) => m.LabRequisitionDetail,
          ),
        canActivate: [permissionGuard(Permissions.LAB_READ)],
      },
      {
        path: 'clinical/radiology',
        title: 'Radiology',
        loadComponent: () =>
          import('./radiology/radiology-requisitions-list.js').then(
            (m) => m.RadiologyRequisitionsList,
          ),
        canActivate: [permissionGuard(Permissions.RADIOLOGY_READ)],
      },
      {
        path: 'clinical/radiology/catalog',
        title: 'Radiology Catalog',
        loadComponent: () =>
          import('./radiology/radiology-catalog.js').then(
            (m) => m.RadiologyCatalog,
          ),
        canActivate: [permissionGuard(Permissions.RADIOLOGY_CATALOG_MANAGE)],
      },
      {
        path: 'clinical/radiology/:id',
        title: 'Radiology Requisition Details',
        loadComponent: () =>
          import('./radiology/radiology-requisition-detail.js').then(
            (m) => m.RadiologyRequisitionDetail,
          ),
        canActivate: [permissionGuard(Permissions.RADIOLOGY_READ)],
      },
      {
        path: 'clinical/pharmacy',
        title: 'Pharmacy',
        loadComponent: () =>
          import('./pharmacy/pharmacy-dispensing-list.js').then(
            (m) => m.PharmacyDispensingList,
          ),
        canActivate: [permissionGuard(Permissions.PHARMACY_READ)],
      },
      {
        path: 'clinical/pharmacy/:id',
        title: 'Pharmacy Dispensing Details',
        loadComponent: () =>
          import('./pharmacy/pharmacy-dispensing-detail.js').then(
            (m) => m.PharmacyDispensingDetail,
          ),
        canActivate: [permissionGuard(Permissions.PHARMACY_READ)],
      },
      {
        path: 'admissions',
        title: 'Admissions / ADT',
        loadComponent: () =>
          import('./admissions/admission-list.js').then((m) => m.AdmissionList),
        canActivate: [permissionGuard(Permissions.ADMISSION_READ)],
      },
      {
        // Must precede 'admissions/:id' — otherwise the ':id' route swallows this static segment.
        path: 'admissions/ward-board',
        title: 'Ward Board',
        loadComponent: () =>
          import('./admissions/ward-board.js').then((m) => m.WardBoard),
        canActivate: [permissionGuard(Permissions.ADMISSION_READ)],
      },
      {
        path: 'admissions/:id',
        title: 'Admission Details',
        loadComponent: () =>
          import('./admissions/admission-detail.js').then(
            (m) => m.AdmissionDetail,
          ),
        canActivate: [permissionGuard(Permissions.ADMISSION_READ)],
      },
      {
        path: 'inventory',
        title: 'Inventory',
        loadComponent: () =>
          import('./inventory/inventory-item-list/inventory-item-list.js').then(
            (m) => m.InventoryItemList,
          ),
        canActivate: [permissionGuard(Permissions.INVENTORY_READ)],
      },
      {
        path: 'inventory/purchase-orders',
        title: 'Purchase Orders',
        loadComponent: () =>
          import('./inventory/purchase-order-list/purchase-order-list.js').then(
            (m) => m.PurchaseOrderList,
          ),
        canActivate: [permissionGuard(Permissions.INVENTORY_READ)],
      },
      {
        path: 'inventory/purchase-orders/:id',
        title: 'Purchase Order Details',
        loadComponent: () =>
          import('./inventory/purchase-order-detail/purchase-order-detail.js').then(
            (m) => m.PurchaseOrderDetail,
          ),
        canActivate: [permissionGuard(Permissions.INVENTORY_READ)],
      },
      {
        path: 'inventory/requisitions',
        title: 'Stock Requisitions',
        loadComponent: () =>
          import('./inventory/stock-requisition-list/stock-requisition-list.js').then(
            (m) => m.StockRequisitionList,
          ),
        canActivate: [permissionGuard(Permissions.INVENTORY_READ)],
      },
      {
        path: 'inventory/requisitions/:id',
        title: 'Stock Requisition Details',
        loadComponent: () =>
          import('./inventory/stock-requisition-detail/stock-requisition-detail.js').then(
            (m) => m.StockRequisitionDetail,
          ),
        canActivate: [permissionGuard(Permissions.INVENTORY_READ)],
      },
      {
        path: 'employees',
        title: 'Employees',
        loadComponent: () =>
          import('./employees/employee-list.js').then((m) => m.EmployeeList),
        canActivate: [permissionGuard(Permissions.EMPLOYEE_READ)],
      },
      {
        path: 'payroll',
        title: 'Payroll',
        loadComponent: () =>
          import('./payroll/payroll-list.js').then((m) => m.PayrollList),
        canActivate: [permissionGuard(Permissions.PAYROLL_READ)],
      },
      {
        path: 'reporting',
        title: 'Reporting',
        loadComponent: () =>
          import('./reporting/reporting-dashboard/reporting-dashboard.js').then(
            (m) => m.ReportingDashboard,
          ),
        canActivate: [permissionGuard(Permissions.REPORTING_READ)],
      },
      {
        path: 'insurance',
        title: 'Insurance',
        loadComponent: () =>
          import('./insurance/insurance-dashboard/insurance-dashboard.js').then(
            (m) => m.InsuranceDashboard,
          ),
        canActivate: [permissionGuard(Permissions.INSURANCE_READ)],
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
