import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { of } from 'rxjs';
import { MessageService, ConfirmationService } from 'primeng/api';
import { API_BASE_URL, TENANT_ID } from '@org/api-client';
import { AuthService } from '@org/auth';
import { NotificationsApiService } from '../notifications/notifications-api.service.js';
import { BrandingService } from '../branding/branding.service.js';
import { PatientsApiService } from '../patients/patients-api.service.js';
import { PlatformShell } from './platform-shell.js';

describe('PlatformShell', () => {
  async function createShell(permissions: string[]) {
    const authMock = {
      hasPermission: jest.fn((perm: string) => permissions.includes(perm)),
      hasRole: jest.fn(() => false),
      isPlatformAdmin: jest.fn(() => true),
      isAuthenticated: jest.fn(() => true),
      currentUser: jest.fn(() => ({
        sub: 'u1',
        roles: ['Super Admin'],
        permissions,
      })),
      logout: jest.fn().mockReturnValue(of(undefined)),
    };
    const notificationsApi = {
      getSummary: jest
        .fn()
        .mockReturnValue(of({ unreadCount: 0, recentNotifications: [] })),
      markAllAsRead: jest.fn(),
    };
    const brandingService = {
      displayName: () => null,
      logoUrl: () => null,
      primaryColor: () => null,
    };
    const patientsApi = {
      search: jest.fn().mockReturnValue(
        of({
          data: [],
          meta: { total: 0, page: 1, limit: 8, totalPages: 0 },
        }),
      ),
    };

    await TestBed.configureTestingModule({
      imports: [PlatformShell],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        MessageService,
        ConfirmationService,
        { provide: API_BASE_URL, useValue: 'https://gateway.example/api' },
        { provide: TENANT_ID, useValue: 'platform' },
        { provide: AuthService, useValue: authMock },
        { provide: NotificationsApiService, useValue: notificationsApi },
        { provide: BrandingService, useValue: brandingService },
        { provide: PatientsApiService, useValue: patientsApi },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(PlatformShell);
    await fixture.whenStable();
    return { fixture, compiled: fixture.nativeElement as HTMLElement };
  }

  it('shows the HSN/SAC Template Library menu entry for a user holding billing.gst-catalog.manage', async () => {
    const { compiled } = await createShell(['billing.gst-catalog.manage']);

    const navText = compiled.querySelector('aside')?.textContent ?? '';
    expect(navText).toContain('HSN/SAC Template Library');
  });

  it('hides the HSN/SAC Template Library menu entry without billing.gst-catalog.manage', async () => {
    const { compiled } = await createShell(['billing.read']);

    const navText = compiled.querySelector('aside')?.textContent ?? '';
    expect(navText).not.toContain('HSN/SAC Template Library');
  });
});
