import { Component, computed, inject } from '@angular/core';
import { RouterModule } from '@angular/router';
import { AuthService } from '@org/auth';
import { ShellChrome } from './shell-chrome.js';
import { NavMenu } from './nav-menu/nav-menu.js';
import { NavItem, NavSection } from './nav-menu/nav-menu.model.js';

/** Tenant console shell: hospital staff navigation over the shared chrome. */
@Component({
  imports: [RouterModule, ShellChrome, NavMenu],
  selector: 'hms-app-shell',
  templateUrl: './app-shell.html',
})
export class AppShell {
  readonly auth = inject(AuthService);

  readonly isDoctor = computed(
    () =>
      this.auth.hasRole('Doctor') &&
      !this.auth.hasRole('Hospital Admin') &&
      !this.auth.hasRole('Super Admin'),
  );

  private hasAny(...permissions: string[]): boolean {
    return permissions.some((permission) =>
      this.auth.hasPermission(permission),
    );
  }

  /**
   * Permission-gated navigation model. Keeping the links as data (rather than 400 lines of
   * template) lets `hms-nav-menu` search across screens and compute one unambiguous active item.
   */
  readonly navSections = computed<NavSection[]>(() => {
    const sections: NavSection[] = [];

    const overview: NavItem[] = [];
    if (this.hasAny('appointment.read', 'nursing.read')) {
      overview.push({
        label: 'Dashboard',
        icon: 'pi-home',
        route: '/dashboard',
        exact: true,
        keywords: ['home', 'overview'],
      });
    }
    if (overview.length) {
      sections.push({ label: 'Overview', items: overview });
    }

    const finance: NavItem[] = [];
    if (this.hasAny('billing.read')) {
      finance.push({
        label: 'Invoices',
        icon: 'pi-receipt',
        route: '/billing/invoices',
        keywords: ['billing', 'payments', 'receipts', 'deposits'],
      });
    }
    if (this.hasAny('billing.manage')) {
      finance.push({
        label: 'Cashier Shift',
        icon: 'pi-wallet',
        route: '/billing/cashier-shifts',
        keywords: ['cash', 'counter', 'billing'],
      });
    }
    if (this.hasAny('insurance.read')) {
      finance.push({
        label: 'Insurance',
        icon: 'pi-verified',
        route: '/insurance',
        keywords: ['claims', 'payers', 'tpa'],
      });
    }
    if (this.hasAny('accounting.read')) {
      finance.push({
        label: 'Accounting',
        icon: 'pi-book',
        route: '/accounting',
        keywords: ['ledger', 'journal', 'finance'],
      });
    }
    if (finance.length) {
      sections.push({ label: 'Finance', items: finance });
    }

    const clinical: NavItem[] = [];
    if (this.hasAny('patients.read')) {
      clinical.push({
        label: 'Patients (PMI)',
        icon: 'pi-user',
        route: '/clinical/patients',
        keywords: ['patient', 'pmi', 'demographics', 'registration'],
      });
    }
    if (this.hasAny('appointment.read')) {
      clinical.push({
        label: 'Appointments',
        icon: 'pi-calendar',
        route: '/clinical/appointments',
        keywords: ['schedule', 'booking', 'calendar'],
      });
    }
    if (this.hasAny('triage.read')) {
      clinical.push({
        label: 'Triage / ER',
        icon: 'pi-heart',
        route: '/clinical/triage',
        keywords: ['emergency', 'er', 'casualty'],
      });
    }
    if (this.hasAny('vitals.manage') && !this.isDoctor()) {
      clinical.push({
        label: 'Vitals',
        icon: 'pi-heart-fill',
        route: '/clinical/vitals',
        keywords: ['bp', 'pulse', 'temperature'],
      });
    }
    if (this.hasAny('encounter.read') && !this.isDoctor()) {
      clinical.push({
        label: 'Encounters',
        icon: 'pi-file-edit',
        route: '/clinical/encounters',
        keywords: ['visits', 'consultations'],
      });
    }
    if (this.hasAny('nursing.read')) {
      clinical.push({
        label: 'Nursing',
        icon: 'pi-shield',
        route: '/clinical/nursing',
        keywords: ['nurse', 'tasks', 'ward'],
      });
    }
    if (this.hasAny('ot.read')) {
      clinical.push({
        label: 'Operation Theatre',
        icon: 'pi-briefcase',
        route: '/clinical/ot',
        keywords: ['ot', 'surgery', 'theatre'],
      });
    }
    if (this.hasAny('maternity.read')) {
      clinical.push({
        label: 'Maternity',
        icon: 'pi-heart-fill',
        route: '/clinical/maternity',
        keywords: ['obstetrics', 'delivery', 'antenatal'],
      });
    }
    if (this.hasAny('vaccination.read')) {
      clinical.push({
        label: 'Vaccination',
        icon: 'pi-shield',
        route: '/clinical/vaccination',
        keywords: ['immunisation', 'immunization', 'vaccine'],
      });
    }
    if (this.hasAny('order.read')) {
      clinical.push({
        label: 'Orders',
        icon: 'pi-clipboard',
        route: '/clinical/orders',
        keywords: ['prescriptions', 'investigations', 'cpoe'],
      });
    }
    if (this.hasAny('lab.read')) {
      clinical.push({
        label: 'Lab / LIS',
        icon: 'pi-microscope',
        route: '/clinical/lab',
        keywords: ['laboratory', 'lis', 'tests', 'samples'],
      });
    }
    if (this.hasAny('radiology.read')) {
      clinical.push({
        label: 'Radiology',
        icon: 'pi-image',
        route: '/clinical/radiology',
        keywords: ['imaging', 'scans', 'x-ray', 'ultrasound'],
      });
    }
    if (this.hasAny('pharmacy.read')) {
      clinical.push({
        label: 'Pharmacy',
        icon: 'pi-shield',
        route: '/clinical/pharmacy',
        keywords: ['medicines', 'dispensing', 'drugs'],
      });
    }
    if (clinical.length) {
      sections.push({ label: 'Clinical', items: clinical });
    }

    const operations: NavItem[] = [];
    if (this.hasAny('admission.read')) {
      operations.push(
        {
          label: 'Admissions / ADT',
          icon: 'pi-bed',
          route: '/admissions',
          excludePaths: ['/admissions/ward-board'],
          keywords: ['adt', 'admission', 'discharge', 'transfer', 'ipd'],
        },
        {
          label: 'Ward Board',
          icon: 'pi-th-large',
          route: '/admissions/ward-board',
          exact: true,
          keywords: ['beds', 'occupancy', 'ward'],
        },
      );
    }
    if (this.hasAny('inventory.read')) {
      operations.push({
        label: 'Inventory',
        icon: 'pi-box',
        route: '/inventory',
        keywords: ['stock', 'stores', 'purchase orders', 'requisitions'],
      });
    }
    if (this.hasAny('cssd.read')) {
      operations.push({
        label: 'CSSD',
        icon: 'pi-sync',
        route: '/cssd',
        keywords: ['sterilisation', 'sterilization', 'instruments'],
      });
    }
    if (this.hasAny('ward-supply.read')) {
      operations.push({
        label: 'Ward Supply',
        icon: 'pi-truck',
        route: '/ward-supply',
        keywords: ['sub-store', 'department stock'],
      });
    }
    if (this.hasAny('fixed-asset.read')) {
      operations.push({
        label: 'Fixed Assets',
        icon: 'pi-desktop',
        route: '/fixed-assets',
        keywords: ['equipment', 'depreciation', 'asset register'],
      });
    }
    if (operations.length) {
      sections.push({ label: 'Operations', items: operations });
    }

    const backOffice: NavItem[] = [];
    if (this.hasAny('fraction.read')) {
      backOffice.push({
        label: 'Doctor Revenue Share',
        icon: 'pi-percentage',
        route: '/fraction',
        keywords: ['fraction', 'revenue', 'doctor share'],
      });
    }
    if (this.hasAny('helpdesk.read', 'helpdesk.create')) {
      backOffice.push({
        label: 'Helpdesk',
        icon: 'pi-ticket',
        route: '/helpdesk',
        keywords: ['tickets', 'support', 'complaints'],
      });
    }
    if (this.hasAny('ssu.read')) {
      backOffice.push({
        label: 'Social Service (SSU)',
        icon: 'pi-heart',
        route: '/ssu',
        keywords: ['ssu', 'social work', 'welfare'],
      });
    }
    if (this.hasAny('marketing.read', 'marketing.create')) {
      backOffice.push({
        label: 'Marketing',
        icon: 'pi-megaphone',
        route: '/marketing',
        keywords: ['campaigns', 'outreach', 'referrals'],
      });
    }
    if (backOffice.length) {
      sections.push({ label: 'Back Office', items: backOffice });
    }

    const hr: NavItem[] = [];
    if (this.hasAny('employee.read')) {
      hr.push({
        label: 'Employees',
        icon: 'pi-id-card',
        route: '/employees',
        keywords: ['staff', 'hr', 'records'],
      });
    }
    if (this.hasAny('payroll.read')) {
      hr.push({
        label: 'Payroll',
        icon: 'pi-wallet',
        route: '/payroll',
        keywords: ['salary', 'payslips', 'wages'],
      });
    }
    if (hr.length) {
      sections.push({ label: 'HR & Payroll', items: hr });
    }

    const admin: NavItem[] = [];
    if (this.hasAny('reporting.read')) {
      admin.push({
        label: 'Reporting',
        icon: 'pi-chart-bar',
        route: '/reporting',
        keywords: ['reports', 'analytics', 'exports'],
      });
    }
    if (this.hasAny('identity.accounts.manage')) {
      admin.push({
        label: 'Staff Accounts',
        icon: 'pi-users',
        route: '/admin/users',
        keywords: ['users', 'accounts', 'roles', 'access'],
      });
    }
    if (this.hasAny('master-data.manage')) {
      admin.push({
        label: 'Master Data',
        icon: 'pi-database',
        route: '/admin/master-data',
        keywords: ['catalog', 'departments', 'lookup'],
      });
    }
    if (this.hasAny('master-data.manage', 'billing.read')) {
      admin.push({
        label: 'Billing Settings',
        icon: 'pi-cog',
        route: '/admin/billing-settings',
        keywords: ['gst', 'hsn', 'sac', 'tax', 'rates'],
      });
    }
    if (this.hasAny('audit.read')) {
      admin.push({
        label: 'Audit Trail',
        icon: 'pi-history',
        route: '/admin/audit',
        keywords: ['logs', 'history', 'compliance'],
      });
    }
    if (this.hasAny('privacy.read')) {
      admin.push(
        {
          label: 'Data Subject Requests',
          icon: 'pi-file-edit',
          route: '/privacy/data-subject-requests',
          keywords: ['dsr', 'dpdp', 'privacy', 'access request'],
        },
        {
          label: 'Grievances',
          icon: 'pi-exclamation-circle',
          route: '/privacy/grievances',
          keywords: ['complaints', 'dpdp', 'privacy'],
        },
        {
          label: 'Retention Policies',
          icon: 'pi-clock',
          route: '/privacy/retention-policies',
          keywords: ['retention', 'records', 'dpdp', 'privacy'],
        },
        {
          label: 'Breach Contacts',
          icon: 'pi-phone',
          route: '/privacy/breach-contacts',
          keywords: ['incident', 'dpo', 'privacy'],
        },
      );
    }
    if (admin.length) {
      sections.push({ label: 'Administration', items: admin });
    }

    return sections;
  });
}
