import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TableLazyLoadEvent, TableModule } from 'primeng/table';
import { ButtonModule } from 'primeng/button';
import { TagModule } from 'primeng/tag';
import { DialogModule } from 'primeng/dialog';
import { InputNumberModule } from 'primeng/inputnumber';
import { CheckboxModule } from 'primeng/checkbox';
import { MessageService } from 'primeng/api';
import { AuthService, Permissions } from '@org/auth';
import { ApiError } from '@org/api-client';
import { NotificationsApiService, Notification } from './notifications-api.service.js';

const DEFAULT_RETENTION_DAYS = 90;

function notificationSeverity(type: Notification['type']): 'success' | 'info' | 'warn' | 'danger' | 'secondary' {
  switch (type) {
    case 'success':
      return 'success';
    case 'warning':
      return 'warn';
    case 'error':
      return 'danger';
    default:
      return 'info';
  }
}

@Component({
  selector: 'hms-notification-list',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    TableModule,
    ButtonModule,
    TagModule,
    DialogModule,
    InputNumberModule,
    CheckboxModule,
  ],
  templateUrl: './notification-list.html',
})
export class NotificationList {
  private readonly notificationsApi = inject(NotificationsApiService);
  private readonly messageService = inject(MessageService);
  readonly auth = inject(AuthService);

  readonly notifications = signal<Notification[]>([]);
  readonly loading = signal(false);
  readonly totalRecords = signal(0);
  readonly pageSize = signal(10);
  readonly firstRecord = signal(0);

  readonly canCleanup = this.auth.hasPermission(Permissions.IDENTITY_ACCOUNTS_MANAGE);
  readonly showCleanupModal = signal(false);
  readonly retentionDays = signal(DEFAULT_RETENTION_DAYS);
  readonly includeUnread = signal(false);
  readonly cleanupSaving = signal(false);
  readonly cleanupError = signal<string | null>(null);

  readonly notificationSeverity = notificationSeverity;

  constructor() {
    this.load(0);
  }

  load(first: number): void {
    this.loading.set(true);
    const page = Math.floor(first / this.pageSize()) + 1;
    this.notificationsApi.getAll({ page, limit: this.pageSize() }).subscribe({
      next: (res) => {
        this.notifications.set(res.data);
        this.totalRecords.set(res.meta.total);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  onLazyLoad(event: TableLazyLoadEvent): void {
    this.firstRecord.set(event.first || 0);
    this.load(event.first || 0);
  }

  markRead(notification: Notification): void {
    if (notification.isRead) {
      return;
    }
    this.notificationsApi.markAsRead(notification.id).subscribe({
      next: () => {
        this.notifications.update((all) =>
          all.map((n) => (n.id === notification.id ? { ...n, isRead: true } : n)),
        );
      },
      error: () => undefined,
    });
  }

  markAllRead(): void {
    this.notificationsApi.markAllAsRead().subscribe({
      next: () => {
        this.notifications.update((all) => all.map((n) => ({ ...n, isRead: true })));
      },
      error: () => undefined,
    });
  }

  openCleanupModal(): void {
    this.retentionDays.set(DEFAULT_RETENTION_DAYS);
    this.includeUnread.set(false);
    this.cleanupError.set(null);
    this.showCleanupModal.set(true);
  }

  submitCleanup(): void {
    const days = this.retentionDays();
    if (!Number.isInteger(days) || days < 1) {
      this.cleanupError.set('Retention days must be a whole number of at least 1.');
      return;
    }

    this.cleanupSaving.set(true);
    this.cleanupError.set(null);
    this.notificationsApi
      .cleanupOldNotifications({
        retentionDays: days,
        includeUnread: this.includeUnread(),
      })
      .subscribe({
        next: (result) => {
          this.cleanupSaving.set(false);
          this.showCleanupModal.set(false);
          this.firstRecord.set(0);
          this.load(0);
          this.messageService.add({
            severity: 'success',
            summary: 'Notifications Cleaned Up',
            detail: `Deleted ${result.deletedCount} notification(s) older than ${result.retentionDays} days.`,
          });
        },
        error: (err: ApiError) => {
          this.cleanupSaving.set(false);
          this.cleanupError.set(err.message || 'Could not clean up notifications.');
        },
      });
  }
}
