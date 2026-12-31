import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule, CurrencyPipe, DatePipe, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ChartOptions } from 'chart.js';
import { TableLazyLoadEvent, TableModule } from 'primeng/table';
import { ButtonModule } from 'primeng/button';
import { TagModule } from 'primeng/tag';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { TabsModule } from 'primeng/tabs';
import { ChartModule } from 'primeng/chart';
import { DatePickerModule } from 'primeng/datepicker';
import { MessageService } from 'primeng/api';
import { AuthService } from '@org/auth';

import { ReportingApiService, EventExportFilters, ListEventsParams } from '../reporting-api.service.js';
import {
  REPORTING_EVENT_TYPES,
  ReportingEvent,
  ReportingOverview,
  RevenueSummary,
  eventTypeCount,
  eventTypeSeverity,
  reportingEventSubjectRef,
  toIsoDate,
} from '../reporting.model.js';
import { EntityName } from '../../directory/entity-name.js';
import { openPdfBlobInNewTab } from '../../shared/pdf-blob.util.js';
import { downloadBlob } from '../../shared/download-blob.util.js';

const PAGE_SIZE = 20;
const EMPTY_REVENUE_SUMMARY: RevenueSummary = {
  netAmount: 0,
  paymentsCollected: 0,
  refundsIssued: 0,
  paymentCount: 0,
  returnCount: 0,
};
const EVENT_CHART_COLORS = ['#0f766e', '#2563eb', '#d97706', '#7c3aed', '#dc2626', '#0891b2', '#64748b'];

interface AppliedDateRange {
  from?: string;
  to?: string;
}

@Component({
  selector: 'hms-reporting-dashboard',
  standalone: true,
  imports: [
    CommonModule,
    CurrencyPipe,
    DatePipe,
    DecimalPipe,
    FormsModule,
    TableModule,
    ButtonModule,
    TagModule,
    InputTextModule,
    SelectModule,
    TabsModule,
    ChartModule,
    DatePickerModule,
    EntityName,
  ],
  templateUrl: './reporting-dashboard.html',
})
export class ReportingDashboard {
  private readonly reportingApi = inject(ReportingApiService);
  private readonly messageService = inject(MessageService);
  readonly auth = inject(AuthService);
  readonly subjectRef = reportingEventSubjectRef;

  readonly activeTab = signal('overview');

  readonly overview = signal<ReportingOverview | null>(null);
  readonly overviewLoading = signal(false);
  readonly events = signal<ReportingEvent[]>([]);
  readonly eventsLoading = signal(false);
  readonly totalRecords = signal(0);
  readonly pageSize = signal(PAGE_SIZE);
  readonly firstRecord = signal(0);
  readonly eventTypeFilter = signal('');

  readonly fromDate = signal<Date | null>(null);
  readonly toDate = signal<Date | null>(null);
  readonly appliedRange = signal<AppliedDateRange>({});

  readonly exportingEventsCsv = signal(false);
  readonly exportingEventsPdf = signal(false);
  readonly exportingEventsExcel = signal(false);
  readonly exportingRevenueCsv = signal(false);
  readonly exportingRevenueExcel = signal(false);

  readonly eventTypes = REPORTING_EVENT_TYPES.map((type) => ({ label: type, value: type }));
  readonly eventCountsByType = computed(() => this.overview()?.eventCountsByType ?? []);
  readonly totalEvents = computed(() => this.overview()?.totalEvents ?? 0);
  readonly totalRevenue = computed(() => this.revenueSummary().netAmount);
  readonly revenueSummary = computed<RevenueSummary>(
    () => this.overview()?.revenueSummary ?? EMPTY_REVENUE_SUMMARY,
  );
  readonly revenue = computed(() => this.overview()?.revenueByDay ?? []);
  readonly admissionsCount = computed(() =>
    eventTypeCount(this.overview()?.eventCountsByDay ?? [], 'PatientAdmitted'),
  );
  readonly ordersCount = computed(() =>
    eventTypeCount(this.overview()?.eventCountsByDay ?? [], 'OrderPlaced'),
  );
  readonly hasDateFilter = computed(() => {
    const range = this.appliedRange();
    return Boolean(range.from || range.to);
  });
  readonly dateRangeLabel = computed(() => {
    const range = this.appliedRange();
    if (range.from && range.to) return `${range.from} to ${range.to}`;
    if (range.from) return `From ${range.from}`;
    if (range.to) return `Through ${range.to}`;
    return 'All time';
  });
  readonly severity = eventTypeSeverity;

  readonly revenueChartData = computed(() => ({
    labels: this.revenue().map((row) => row.date),
    datasets: [
      {
        label: 'Net revenue',
        data: this.revenue().map((row) => row.totalAmount),
        borderColor: '#0f766e',
        backgroundColor: 'rgba(15, 118, 110, 0.12)',
        fill: true,
        tension: 0.35,
        pointRadius: 3,
      },
    ],
  }));

  readonly revenueChartOptions: ChartOptions<'line'> = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { display: false } },
    scales: {
      x: { grid: { display: false } },
      y: {
        beginAtZero: true,
        grid: { color: 'rgba(148, 163, 184, 0.15)' },
      },
    },
  };

  readonly eventChartData = computed(() => ({
    labels: this.eventCountsByType().map((row) => row.eventType),
    datasets: [
      {
        label: 'Events',
        data: this.eventCountsByType().map((row) => row.count),
        backgroundColor: this.eventCountsByType().map(
          (_, index) => EVENT_CHART_COLORS[index % EVENT_CHART_COLORS.length],
        ),
        borderRadius: 4,
      },
    ],
  }));

  readonly eventChartOptions: ChartOptions<'bar'> = {
    indexAxis: 'y',
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { display: false } },
    scales: {
      x: {
        beginAtZero: true,
        ticks: { precision: 0 },
        grid: { color: 'rgba(148, 163, 184, 0.15)' },
      },
      y: { grid: { display: false } },
    },
  };

  constructor() {
    this.loadOverview();
    this.loadEvents(0);
  }

  private loadOverview(): void {
    this.overviewLoading.set(true);
    this.reportingApi.getOverview(this.appliedRange()).subscribe({
      next: (overview) => {
        this.overview.set(overview);
        this.overviewLoading.set(false);
      },
      error: () => {
        this.overviewLoading.set(false);
        this.messageService.add({
          severity: 'error',
          summary: 'Could not load reporting overview',
          detail: 'The dashboard totals and charts may be unavailable.',
        });
      },
    });
  }

  private eventListParams(page: number): ListEventsParams {
    const params: ListEventsParams = { page, limit: this.pageSize() };
    if (this.eventTypeFilter()) params.eventType = this.eventTypeFilter();
    const range = this.appliedRange();
    if (range.from) params.from = range.from;
    if (range.to) params.to = range.to;
    return params;
  }

  loadEvents(first: number): void {
    this.eventsLoading.set(true);
    const page = Math.floor(first / this.pageSize()) + 1;
    this.reportingApi.listEvents(this.eventListParams(page)).subscribe({
      next: (res) => {
        this.events.set(res.data);
        this.totalRecords.set(res.meta.total);
        this.eventsLoading.set(false);
      },
      error: () => this.eventsLoading.set(false),
    });
  }

  onLazyLoad(event: TableLazyLoadEvent): void {
    this.firstRecord.set(event.first || 0);
    this.loadEvents(event.first || 0);
  }

  applyEventFilter(): void {
    this.firstRecord.set(0);
    this.loadEvents(0);
  }

  resetEventFilter(): void {
    this.eventTypeFilter.set('');
    this.applyEventFilter();
  }

  private selectedDateRange(): AppliedDateRange {
    const from = toIsoDate(this.fromDate());
    const to = toIsoDate(this.toDate());
    const range: AppliedDateRange = {};
    if (from) range.from = from;
    if (to) range.to = to;
    return range;
  }

  applyDateRange(): void {
    const range = this.selectedDateRange();
    if (range.from && range.to && range.from > range.to) {
      this.messageService.add({
        severity: 'error',
        summary: 'Invalid date range',
        detail: 'The From date must be on or before the To date.',
      });
      return;
    }
    this.appliedRange.set(range);
    this.firstRecord.set(0);
    this.loadOverview();
    this.loadEvents(0);
  }

  clearDateRange(): void {
    this.fromDate.set(null);
    this.toDate.set(null);
    this.appliedRange.set({});
    this.firstRecord.set(0);
    this.loadOverview();
    this.loadEvents(0);
  }

  private eventExportFilters(): EventExportFilters {
    const filters: EventExportFilters = { ...this.appliedRange() };
    if (this.eventTypeFilter()) filters.eventType = this.eventTypeFilter();
    return filters;
  }

  private exportFailed(): void {
    this.messageService.add({ severity: 'error', summary: 'Error', detail: 'Failed to generate the export.' });
  }

  exportEventsCsv(): void {
    this.exportingEventsCsv.set(true);
    this.reportingApi.exportEventsCsv(this.eventExportFilters()).subscribe({
      next: (blob) => {
        this.exportingEventsCsv.set(false);
        downloadBlob(blob, 'reporting-events.csv');
      },
      error: () => {
        this.exportingEventsCsv.set(false);
        this.exportFailed();
      },
    });
  }

  exportEventsPdf(): void {
    this.exportingEventsPdf.set(true);
    this.reportingApi.exportEventsPdf(this.eventExportFilters()).subscribe({
      next: (blob) => {
        this.exportingEventsPdf.set(false);
        openPdfBlobInNewTab(blob);
      },
      error: () => {
        this.exportingEventsPdf.set(false);
        this.exportFailed();
      },
    });
  }

  exportEventsExcel(): void {
    this.exportingEventsExcel.set(true);
    this.reportingApi.exportEventsExcel(this.eventExportFilters()).subscribe({
      next: (blob) => {
        this.exportingEventsExcel.set(false);
        downloadBlob(blob, 'reporting-events.xlsx');
      },
      error: () => {
        this.exportingEventsExcel.set(false);
        this.exportFailed();
      },
    });
  }

  exportRevenueCsv(): void {
    this.exportingRevenueCsv.set(true);
    this.reportingApi.exportRevenueCsv(this.appliedRange()).subscribe({
      next: (blob) => {
        this.exportingRevenueCsv.set(false);
        downloadBlob(blob, 'revenue.csv');
      },
      error: () => {
        this.exportingRevenueCsv.set(false);
        this.exportFailed();
      },
    });
  }

  exportRevenueExcel(): void {
    this.exportingRevenueExcel.set(true);
    this.reportingApi.exportRevenueExcel(this.appliedRange()).subscribe({
      next: (blob) => {
        this.exportingRevenueExcel.set(false);
        downloadBlob(blob, 'revenue.xlsx');
      },
      error: () => {
        this.exportingRevenueExcel.set(false);
        this.exportFailed();
      },
    });
  }
}
