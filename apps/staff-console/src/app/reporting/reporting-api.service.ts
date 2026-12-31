import { Injectable, inject } from '@angular/core';
import { ApiClientService } from '@org/api-client';
import { Observable } from 'rxjs';
import {
  EventCountRow,
  ReportingOverview,
  ReportingEventsResult,
  RevenueRow,
} from './reporting.model.js';

export interface DateRangeParams {
  from?: string;
  to?: string;
}

export interface ListEventsParams extends DateRangeParams {
  eventType?: string;
  page?: number;
  limit?: number;
}

export interface EventExportFilters extends DateRangeParams {
  eventType?: string;
}

/**
 * Thin wrapper over `ApiClientService` for the reporting endpoints. The client
 * already prefixes `/api` and attaches auth/tenant headers, so paths are
 * module-relative only.
 */
@Injectable({ providedIn: 'root' })
export class ReportingApiService {
  private readonly apiClient = inject(ApiClientService);

  getOverview(params: DateRangeParams = {}): Observable<ReportingOverview> {
    return this.apiClient.get<ReportingOverview>('/reporting/dashboard/overview', {
      params: this.rangeQuery(params),
    });
  }

  getEventCounts(params: DateRangeParams = {}): Observable<EventCountRow[]> {
    return this.apiClient.get<EventCountRow[]>('/reporting/dashboard/event-counts', {
      params: this.rangeQuery(params),
    });
  }

  getRevenue(params: DateRangeParams = {}): Observable<RevenueRow[]> {
    return this.apiClient.get<RevenueRow[]>('/reporting/dashboard/revenue', {
      params: this.rangeQuery(params),
    });
  }

  listEvents(params: ListEventsParams = {}): Observable<ReportingEventsResult> {
    const query: Record<string, string | number> = { ...this.rangeQuery(params) };
    if (params.eventType) {
      query['eventType'] = params.eventType;
    }
    if (params.page !== undefined) {
      query['page'] = params.page;
    }
    if (params.limit !== undefined) {
      query['limit'] = params.limit;
    }
    return this.apiClient.get<ReportingEventsResult>('/reporting/events', {
      params: query,
    });
  }

  private rangeQuery(params: DateRangeParams): Record<string, string> {
    const query: Record<string, string> = {};
    if (params.from) query['from'] = params.from;
    if (params.to) query['to'] = params.to;
    return query;
  }

  private eventExportQuery(filters: EventExportFilters): Record<string, string> {
    const query = this.rangeQuery(filters);
    if (filters.eventType) query['eventType'] = filters.eventType;
    return query;
  }

  exportEventsCsv(filters: EventExportFilters = {}): Observable<Blob> {
    return this.apiClient.getBlob('/reporting/events/export.csv', { params: this.eventExportQuery(filters) });
  }

  exportEventsPdf(filters: EventExportFilters = {}): Observable<Blob> {
    return this.apiClient.getBlob('/reporting/events/export.pdf', { params: this.eventExportQuery(filters) });
  }

  exportEventsExcel(filters: EventExportFilters = {}): Observable<Blob> {
    return this.apiClient.getBlob('/reporting/events/export.xlsx', { params: this.eventExportQuery(filters) });
  }

  exportRevenueCsv(params: DateRangeParams = {}): Observable<Blob> {
    return this.apiClient.getBlob('/reporting/dashboard/revenue/export.csv', {
      params: this.rangeQuery(params),
    });
  }

  exportRevenueExcel(params: DateRangeParams = {}): Observable<Blob> {
    return this.apiClient.getBlob('/reporting/dashboard/revenue/export.xlsx', {
      params: this.rangeQuery(params),
    });
  }
}
