import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { of, throwError, Subject } from 'rxjs';
import { MessageService, ConfirmationService } from 'primeng/api';
import { ApiError } from '@org/api-client';
import { AuthService } from '@org/auth';
import { NotificationsApiService } from '../notifications/notifications-api.service.js';
import { BrandingService } from '../branding/branding.service.js';
import { PatientsApiService } from '../patients/patients-api.service.js';
import { ShellChrome, resolvePageTitle } from './shell-chrome.js';

@Component({ template: '' })
class DummyRouteComponent {}

describe('ShellChrome user menu', () => {
  function setup(
    options: {
      changePassword?: unknown;
      displayName?: string;
      roles?: string[];
      isPlatformAdmin?: boolean;
      hasPermission?: (p: string) => boolean;
    } = {},
  ) {
    const authService = {
      isPlatformAdmin: () => options.isPlatformAdmin ?? false,
      hasPermission: options.hasPermission ?? (() => false),
      currentUser: () => ({
        roles: options.roles ?? ['Hospital Admin'],
        hospitalId: options.isPlatformAdmin ? 'platform' : 'demo',
        displayName: options.displayName,
      }),
      logout: jest.fn().mockReturnValue(of(undefined)),
      changeOwnPassword:
        options.changePassword === undefined
          ? jest.fn().mockReturnValue(of({ success: true }))
          : jest.fn().mockReturnValue(options.changePassword),
    } as unknown as AuthService;
    const notificationsApi = {
      getSummary: jest
        .fn()
        .mockReturnValue(of({ unreadCount: 0, recentNotifications: [] })),
      markAllAsRead: jest.fn(),
    } as unknown as NotificationsApiService;
    // The <p-toast> subscribes to messageObserver/clearObserver on init, so the mock needs both.
    const messageService = {
      add: jest.fn(),
      messageObserver: new Subject(),
      clearObserver: new Subject(),
    } as unknown as MessageService;
    const brandingService = {
      displayName: () => null,
      logoUrl: () => null,
      primaryColor: () => null,
    } as unknown as BrandingService;

    TestBed.configureTestingModule({
      imports: [ShellChrome],
      providers: [
        provideRouter([
          {
            path: 'custom-titled',
            title: 'Custom Route Title',
            component: DummyRouteComponent,
          },
          { path: 'untitled', component: DummyRouteComponent },
        ]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: authService },
        { provide: NotificationsApiService, useValue: notificationsApi },
        { provide: MessageService, useValue: messageService },
        ConfirmationService,
        { provide: BrandingService, useValue: brandingService },
        // ShellChrome mounts <hms-global-search> (Ctrl+K patient search) unconditionally — needs
        // a mock here so its constructor injection succeeds, same as every other API service
        // this spec already fakes rather than wiring real HttpClient/API_BASE_URL/TENANT_ID.
        {
          provide: PatientsApiService,
          useValue: {
            search: jest.fn().mockReturnValue(
              of({
                data: [],
                meta: { total: 0, page: 1, limit: 8, totalPages: 0 },
              }),
            ),
          },
        },
      ],
    });

    const fixture = TestBed.createComponent(ShellChrome);
    fixture.detectChanges();
    return { fixture, authService, messageService };
  }

  function openUserMenu(fixture: ReturnType<typeof setup>['fixture']): void {
    const initials = (fixture.nativeElement as HTMLElement).querySelector(
      'div.accent-bg',
    ) as HTMLElement;
    (initials.closest('button') as HTMLButtonElement).click();
    fixture.detectChanges();
  }

  it('shows the account header, Change Password, and Logout — no dead links', () => {
    const { fixture } = setup();
    openUserMenu(fixture);

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Hospital Admin');
    expect(text).toContain('Change Password');
    expect(text).toContain('Logout');
    expect(text).not.toContain('My Profile');
    expect(text).not.toContain('Settings');
  });

  it("shows the account's real name and its initials, not the role, once the JWT carries displayName", () => {
    const { fixture } = setup({ displayName: 'Priya Sharma' });
    openUserMenu(fixture);

    expect(fixture.componentInstance.userInitials()).toBe('PS');
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Priya Sharma');
    // The role moves to the subtitle line alongside the tenant id, not lost.
    expect(text).toContain('Hospital Admin');
    expect(text).toContain('demo');
  });

  it('falls back to role-derived initials when displayName is absent (a still-live pre-existing token)', () => {
    const { fixture } = setup();

    expect(fixture.componentInstance.userInitials()).toBe('HA');
  });

  it('shows every assigned role in the header, not just the first, for a multi-role account', () => {
    const { fixture } = setup({
      roles: ['Receptionist / Front Desk', 'Nurse'],
    });
    openUserMenu(fixture);

    expect(fixture.componentInstance.roleLabel()).toBe(
      'Receptionist / Front Desk, Nurse',
    );
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Receptionist / Front Desk, Nurse');
  });

  it('changes the password via the signed-in endpoint and toasts success', () => {
    const { fixture, authService, messageService } = setup();
    openUserMenu(fixture);

    fixture.componentInstance.openPasswordModal();
    fixture.componentInstance.passwordForm.set({
      currentPassword: 'old-pass',
      newPassword: 'new-pass-123',
      confirmPassword: 'new-pass-123',
    });
    fixture.componentInstance.submitPasswordChange();

    expect(authService.changeOwnPassword).toHaveBeenCalledWith(
      'old-pass',
      'new-pass-123',
    );
    expect(fixture.componentInstance.showPasswordModal()).toBe(false);
    expect(messageService.add).toHaveBeenCalledWith(
      expect.objectContaining({
        severity: 'success',
        summary: 'Password changed',
      }),
    );
  });

  it('shows an inline error on a 400 (wrong current password)', () => {
    const { fixture, authService } = setup({
      changePassword: throwError(
        () =>
          ({
            status: 400,
            message: 'Current password is incorrect',
          }) as ApiError,
      ),
    });
    openUserMenu(fixture);

    fixture.componentInstance.openPasswordModal();
    fixture.componentInstance.passwordForm.set({
      currentPassword: 'wrong',
      newPassword: 'new-pass-123',
      confirmPassword: 'new-pass-123',
    });
    fixture.componentInstance.submitPasswordChange();

    expect(fixture.componentInstance.passwordError()).toBe(
      'Current password is incorrect',
    );
    expect(fixture.componentInstance.showPasswordModal()).toBe(true);
    expect(authService.changeOwnPassword).toHaveBeenCalled();
  });

  it('rejects a mismatched confirmation without calling the API', () => {
    const { fixture, authService } = setup();
    openUserMenu(fixture);

    fixture.componentInstance.openPasswordModal();
    fixture.componentInstance.passwordForm.set({
      currentPassword: 'old-pass',
      newPassword: 'new-pass-123',
      confirmPassword: 'different',
    });
    fixture.componentInstance.submitPasswordChange();

    expect(fixture.componentInstance.passwordError()).toBe(
      'New password and confirmation do not match.',
    );
    expect(authService.changeOwnPassword).not.toHaveBeenCalled();
  });

  it('refetches notifications on opening the panel, not on closing it', () => {
    const { fixture } = setup();
    const notificationsApi = TestBed.inject(NotificationsApiService);
    (notificationsApi.getSummary as jest.Mock).mockClear();

    fixture.componentInstance.toggleNotifications();
    expect(fixture.componentInstance.notificationsOpen()).toBe(true);
    expect(notificationsApi.getSummary).toHaveBeenCalledTimes(1);

    fixture.componentInstance.toggleNotifications();
    expect(fixture.componentInstance.notificationsOpen()).toBe(false);
    expect(notificationsApi.getSummary).toHaveBeenCalledTimes(1);
  });

  it('closes the user menu on an outside click, but not a click inside it', () => {
    const { fixture } = setup();
    openUserMenu(fixture);
    expect(fixture.componentInstance.userMenuOpen()).toBe(true);

    // A neutral, non-interactive spot inside the open dropdown panel — not the toggle button or
    // one of the menu's own action buttons, both of which have click handlers that would close (or
    // navigate away from) the menu themselves, making this assertion pass for the wrong reason.
    const insideElement = (fixture.nativeElement as HTMLElement).querySelector(
      'div.w-56.surface-panel',
    ) as HTMLElement;
    insideElement.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    fixture.detectChanges();
    expect(fixture.componentInstance.userMenuOpen()).toBe(true);

    document.body.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    fixture.detectChanges();
    expect(fixture.componentInstance.userMenuOpen()).toBe(false);
  });

  it('closes the user menu on Escape', () => {
    const { fixture } = setup();
    openUserMenu(fixture);
    expect(fixture.componentInstance.userMenuOpen()).toBe(true);

    document.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
    );
    fixture.detectChanges();

    expect(fixture.componentInstance.userMenuOpen()).toBe(false);
  });

  it('closes the notifications panel on an outside click', () => {
    const { fixture } = setup();
    fixture.componentInstance.toggleNotifications();
    fixture.detectChanges();
    expect(fixture.componentInstance.notificationsOpen()).toBe(true);

    document.body.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    fixture.detectChanges();

    expect(fixture.componentInstance.notificationsOpen()).toBe(false);
  });

  it('maps each notification type to a distinct icon/colour', () => {
    const { fixture } = setup();

    expect(fixture.componentInstance.notificationIconClass('info')).toContain(
      'pi-info-circle',
    );
    expect(
      fixture.componentInstance.notificationIconClass('warning'),
    ).toContain('pi-exclamation-triangle');
    expect(fixture.componentInstance.notificationIconClass('error')).toContain(
      'pi-times-circle',
    );
    expect(
      fixture.componentInstance.notificationIconClass('success'),
    ).toContain('pi-check-circle');
  });

  describe('resolvePageTitle', () => {
    it('resolves feature list routes to clean page titles', () => {
      expect(resolvePageTitle('/dashboard')).toBe('Dashboard');
      expect(resolvePageTitle('/clinical/patients')).toBe('Patients (PMI)');
      expect(resolvePageTitle('/clinical/appointments')).toBe('Appointments');
      expect(resolvePageTitle('/billing/invoices')).toBe('Invoices');
      expect(resolvePageTitle('/marketing')).toBe('Marketing');
      expect(resolvePageTitle('/accounting')).toBe('Accounting');
      expect(resolvePageTitle('/admissions/ward-board')).toBe('Ward Board');
      expect(resolvePageTitle('/platform/tenants')).toBe('Tenants');
      expect(resolvePageTitle('/platform/gst-catalog')).toBe(
        'HSN/SAC Template Library',
      );
      expect(resolvePageTitle('/privacy/data-subject-requests')).toBe(
        'Data Subject Requests',
      );
      expect(resolvePageTitle('/privacy/grievances')).toBe('Grievances');
      expect(resolvePageTitle('/privacy/retention-policies')).toBe(
        'Retention Policies',
      );
      expect(resolvePageTitle('/privacy/breach-contacts')).toBe(
        'Breach Contacts',
      );
    });

    it('updates pageTitle from the deepest active route snapshot.title on NavigationEnd and falls back to Dashboard', async () => {
      const { fixture } = setup();
      const router = TestBed.inject(Router);

      await router.navigateByUrl('/custom-titled');
      fixture.detectChanges();
      expect(fixture.componentInstance.pageTitle()).toBe('Custom Route Title');

      await router.navigateByUrl('/untitled');
      fixture.detectChanges();
      expect(fixture.componentInstance.pageTitle()).toBe('Dashboard');
    });

    it('resolves parameterized detail routes correctly', () => {
      expect(resolvePageTitle('/clinical/patients/pat-123')).toBe(
        'Patient Details',
      );
      expect(resolvePageTitle('/clinical/appointments/appt-456')).toBe(
        'Appointment Details',
      );
      expect(resolvePageTitle('/billing/invoices/inv-789')).toBe(
        'Invoice Details',
      );
      expect(resolvePageTitle('/platform/tenants/demo')).toBe('Tenant Details');
    });

    it('ignores query parameters and trailing slashes', () => {
      expect(resolvePageTitle('/clinical/patients?q=John')).toBe(
        'Patients (PMI)',
      );
      expect(
        resolvePageTitle('/clinical/appointments/?date=2026-09-03#section'),
      ).toBe('Appointments');
    });
  });

  describe('patient search (Ctrl+K) visibility', () => {
    it('shows search button when user has patients.read and is NOT platform admin', () => {
      const { fixture } = setup({
        isPlatformAdmin: false,
        hasPermission: (perm) => perm === 'patients.read',
      });
      const searchBtn = (fixture.nativeElement as HTMLElement).querySelector(
        'button[aria-label="Search patients"]',
      );
      expect(searchBtn).toBeTruthy();
    });

    it('hides search button for platform admin even if patients.read is present', () => {
      const { fixture } = setup({
        isPlatformAdmin: true,
        hasPermission: (perm) => perm === 'patients.read',
      });
      const searchBtn = (fixture.nativeElement as HTMLElement).querySelector(
        'button[aria-label="Search patients"]',
      );
      expect(searchBtn).toBeNull();
    });
  });
});
