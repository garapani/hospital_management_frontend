import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { MessageService } from 'primeng/api';
import { AuthService } from '@org/auth';
import { ApiError } from '@org/api-client';
import { NotificationList } from './notification-list.js';
import { NotificationsApiService, Notification } from './notifications-api.service.js';

describe('NotificationList', () => {
  jest.setTimeout(20000);

  function setup(notifications: Notification[] = [], permissions: string[] = []) {
    const notificationsApi = {
      getAll: jest.fn().mockReturnValue(
        of({ data: notifications, meta: { total: notifications.length } }),
      ),
      markAsRead: jest.fn().mockReturnValue(of(undefined)),
      markAllAsRead: jest.fn().mockReturnValue(of(undefined)),
      cleanupOldNotifications: jest.fn().mockReturnValue(
        of({
          deletedCount: 7,
          retentionDays: 90,
          cutoff: '2026-10-02T00:00:00.000Z',
          includeUnread: false,
        }),
      ),
    } as unknown as NotificationsApiService;

    const messageService = { add: jest.fn() } as unknown as MessageService;

    const auth = {
      hasPermission: jest.fn((p: string) => permissions.includes(p)),
    } as unknown as AuthService;

    TestBed.configureTestingModule({
      imports: [NotificationList],
      providers: [
        { provide: NotificationsApiService, useValue: notificationsApi },
        { provide: MessageService, useValue: messageService },
        { provide: AuthService, useValue: auth },
      ],
    });

    const fixture = TestBed.createComponent(NotificationList);
    return { fixture, notificationsApi, messageService, auth };
  }

  it('loads notifications on init', async () => {
    const { fixture, notificationsApi } = setup();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(notificationsApi.getAll).toHaveBeenCalledWith({ page: 1, limit: 10 });
  });

  it('marks a single notification read and updates state locally', async () => {
    const unread: Notification = {
      id: 'n1',
      title: 'New admission',
      message: 'Patient admitted to Ward A',
      type: 'info',
      isRead: false,
      createdAt: '2025-01-01T10:00:00.000Z',
    };
    const { fixture, notificationsApi } = setup([unread]);
    fixture.detectChanges();
    await fixture.whenStable();

    fixture.componentInstance.markRead(unread);
    await fixture.whenStable();

    expect(notificationsApi.markAsRead).toHaveBeenCalledWith('n1');
    expect(fixture.componentInstance.notifications()[0].isRead).toBe(true);
  });

  it('marks all notifications read', async () => {
    const { fixture, notificationsApi } = setup([
      { id: 'n1', title: 'a', message: 'm', type: 'info', isRead: false, createdAt: '' },
      { id: 'n2', title: 'b', message: 'm', type: 'warning', isRead: false, createdAt: '' },
    ]);
    fixture.detectChanges();
    await fixture.whenStable();

    fixture.componentInstance.markAllRead();
    await fixture.whenStable();

    expect(notificationsApi.markAllAsRead).toHaveBeenCalledTimes(1);
    expect(fixture.componentInstance.notifications().every((n) => n.isRead)).toBe(true);
  });

  it('maps notification types to correct severity', () => {
    const { fixture } = setup();

    expect(fixture.componentInstance.notificationSeverity('success')).toBe('success');
    expect(fixture.componentInstance.notificationSeverity('warning')).toBe('warn');
    expect(fixture.componentInstance.notificationSeverity('error')).toBe('danger');
    expect(fixture.componentInstance.notificationSeverity('info')).toBe('info');
  });

  it('gates cleanup button flag on identity.accounts.manage permission', () => {
    const nonAdmin = setup([], ['notification.read']);
    expect(nonAdmin.fixture.componentInstance.canCleanup).toBe(false);

    TestBed.resetTestingModule();
    const admin = setup([], ['identity.accounts.manage']);
    expect(admin.fixture.componentInstance.canCleanup).toBe(true);
  });

  it('runs cleanup with defaults, toasts deleted count, and reloads page 1', async () => {
    const { fixture, notificationsApi, messageService } = setup([], ['identity.accounts.manage']);
    fixture.detectChanges();
    await fixture.whenStable();

    fixture.componentInstance.openCleanupModal();
    expect(fixture.componentInstance.showCleanupModal()).toBe(true);
    expect(fixture.componentInstance.retentionDays()).toBe(90);
    expect(fixture.componentInstance.includeUnread()).toBe(false);

    fixture.componentInstance.submitCleanup();
    await fixture.whenStable();

    expect(notificationsApi.cleanupOldNotifications).toHaveBeenCalledWith({
      retentionDays: 90,
      includeUnread: false,
    });
    expect(fixture.componentInstance.showCleanupModal()).toBe(false);
    expect(messageService.add).toHaveBeenCalledWith(
      expect.objectContaining({
        severity: 'success',
        summary: 'Notifications Cleaned Up',
        detail: 'Deleted 7 notification(s) older than 90 days.',
      }),
    );
    expect(notificationsApi.getAll).toHaveBeenCalledTimes(2);
  });

  it('validates retentionDays >= 1 and handles cleanup errors', async () => {
    const { fixture, notificationsApi } = setup([], ['identity.accounts.manage']);
    (notificationsApi.cleanupOldNotifications as jest.Mock).mockReturnValue(
      throwError(() => ({ message: 'Forbidden' } as ApiError)),
    );
    fixture.detectChanges();
    await fixture.whenStable();

    fixture.componentInstance.openCleanupModal();
    fixture.componentInstance.retentionDays.set(0);
    fixture.componentInstance.submitCleanup();
    expect(fixture.componentInstance.cleanupError()).toBe(
      'Retention days must be a whole number of at least 1.',
    );
    expect(notificationsApi.cleanupOldNotifications).not.toHaveBeenCalled();

    fixture.componentInstance.retentionDays.set(30);
    fixture.componentInstance.includeUnread.set(true);
    fixture.componentInstance.submitCleanup();
    await fixture.whenStable();

    expect(fixture.componentInstance.cleanupSaving()).toBe(false);
    expect(fixture.componentInstance.showCleanupModal()).toBe(true);
    expect(fixture.componentInstance.cleanupError()).toBe('Forbidden');
  });
});
