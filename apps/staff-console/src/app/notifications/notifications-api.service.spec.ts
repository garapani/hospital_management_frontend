import { TestBed } from '@angular/core/testing';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { HttpRequest, provideHttpClient } from '@angular/common/http';
import { API_BASE_URL, TENANT_ID } from '@org/api-client';
import { NotificationsApiService } from './notifications-api.service.js';

describe('NotificationsApiService', () => {
  let service: NotificationsApiService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: 'https://gateway.example/api' },
        { provide: TENANT_ID, useValue: 'demo' },
      ],
    });
    service = TestBed.inject(NotificationsApiService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('fetches notification summary', () => {
    let result: unknown;
    service.getSummary().subscribe((res) => (result = res));
    const req = httpMock.expectOne('https://gateway.example/api/notifications/summary');
    expect(req.request.method).toBe('GET');
    const summary = { unreadCount: 2, recentNotifications: [] };
    req.flush(summary);
    expect(result).toEqual(summary);
  });

  it('marks one or all notifications as read', () => {
    service.markAsRead('n1').subscribe();
    const readReq = httpMock.expectOne('https://gateway.example/api/notifications/n1/read');
    expect(readReq.request.method).toBe('PATCH');
    readReq.flush(null);

    service.markAllAsRead().subscribe();
    const allReq = httpMock.expectOne('https://gateway.example/api/notifications/mark-all-read');
    expect(allReq.request.method).toBe('POST');
    allReq.flush(null);
  });

  it('lists paginated notifications', () => {
    service.getAll({ page: 1, limit: 20 }).subscribe();
    const req = httpMock.expectOne(
      (r: HttpRequest<unknown>) => r.url === 'https://gateway.example/api/notifications',
    );
    expect(req.request.params.get('page')).toBe('1');
    expect(req.request.params.get('limit')).toBe('20');
    req.flush({ data: [], meta: { total: 0 } });
  });

  it('cleans up old notifications', () => {
    let result: unknown;
    const dto = { retentionDays: 60, includeUnread: true };
    service.cleanupOldNotifications(dto).subscribe((res) => (result = res));
    const req = httpMock.expectOne('https://gateway.example/api/notifications/cleanup');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(dto);
    const response = {
      deletedCount: 12,
      retentionDays: 60,
      cutoff: '2026-11-01T00:00:00.000Z',
      includeUnread: true,
    };
    req.flush(response);
    expect(result).toEqual(response);
  });
});
