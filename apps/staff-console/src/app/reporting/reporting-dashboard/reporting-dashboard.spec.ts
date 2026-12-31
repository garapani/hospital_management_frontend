import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { MessageService } from 'primeng/api';
import { AuthService } from '@org/auth';
import { ReportingDashboard } from './reporting-dashboard.js';
import { ReportingApiService } from '../reporting-api.service.js';
import { ReportingEvent, ReportingOverview } from '../reporting.model.js';
import { DirectoryResolverService } from '../../directory/directory-resolver.service.js';

describe('ReportingDashboard', () => {
  const EMPTY_OVERVIEW: ReportingOverview = {
    totalEvents: 0,
    eventCountsByType: [],
    eventCountsByDay: [],
    revenueSummary: {
      netAmount: 0,
      paymentsCollected: 0,
      refundsIssued: 0,
      paymentCount: 0,
      returnCount: 0,
    },
    revenueByDay: [],
  };
  const DEFAULT_EVENTS = {
    data: [],
    meta: { total: 0, page: 1, limit: 20, totalPages: 0 },
  };

  function setup(overrides: Partial<Record<keyof ReportingApiService, jest.Mock>> = {}) {
    const reportingApi = {
      getOverview: jest.fn().mockReturnValue(of(EMPTY_OVERVIEW)),
      listEvents: jest.fn().mockReturnValue(of(DEFAULT_EVENTS)),
      ...overrides,
    } as unknown as ReportingApiService;
    const auth = { hasPermission: jest.fn().mockReturnValue(true) } as unknown as AuthService;
    const messageService = { add: jest.fn() } as unknown as MessageService;

    TestBed.configureTestingModule({
      imports: [ReportingDashboard],
      providers: [
        { provide: MessageService, useValue: messageService },
        { provide: ReportingApiService, useValue: reportingApi },
        { provide: AuthService, useValue: auth },
        { provide: DirectoryResolverService, useValue: { resolve: jest.fn().mockReturnValue(of(null)) } as unknown as DirectoryResolverService },
      ],
    });

    const fixture = TestBed.createComponent(ReportingDashboard);
    return { fixture, reportingApi, auth, messageService };
  }

  it('loads the overview and events page 1 on init', async () => {
    const { fixture, reportingApi } = setup();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(reportingApi.getOverview).toHaveBeenCalledTimes(1);
    expect(reportingApi.getOverview).toHaveBeenCalledWith({});
    expect(reportingApi.listEvents).toHaveBeenCalledTimes(1);
    expect(reportingApi.listEvents).toHaveBeenCalledWith({ page: 1, limit: 20 });
  });

  it('gates the page content behind the reporting.read permission', async () => {
    const { fixture, auth } = setup();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(auth.hasPermission).toHaveBeenCalledWith('reporting.read');
  });

  it('derives the KPI cards and chart series from the overview response', async () => {
    const overview: ReportingOverview = {
      totalEvents: 6,
      eventCountsByType: [
        { eventType: 'PaymentRecorded', count: 3 },
        { eventType: 'PatientAdmitted', count: 2 },
        { eventType: 'OrderPlaced', count: 1 },
      ],
      eventCountsByDay: [
        { date: '2026-08-01', eventType: 'PaymentRecorded', count: 2 },
        { date: '2026-08-01', eventType: 'PatientAdmitted', count: 1 },
        { date: '2026-08-02', eventType: 'PaymentRecorded', count: 1 },
        { date: '2026-08-02', eventType: 'PatientAdmitted', count: 1 },
        { date: '2026-08-02', eventType: 'OrderPlaced', count: 1 },
      ],
      revenueSummary: {
        netAmount: 3500,
        paymentsCollected: 3700,
        refundsIssued: 200,
        paymentCount: 3,
        returnCount: 1,
      },
      revenueByDay: [
        { date: '2026-08-01', totalAmount: 1000 },
        { date: '2026-08-02', totalAmount: 2500 },
      ],
    };
    const { fixture } = setup({
      getOverview: jest.fn().mockReturnValue(of(overview)),
    });

    expect(fixture.componentInstance.totalEvents()).toBe(6);
    expect(fixture.componentInstance.totalRevenue()).toBe(3500);
    expect(fixture.componentInstance.admissionsCount()).toBe(2);
    expect(fixture.componentInstance.ordersCount()).toBe(1);
    expect(fixture.componentInstance.eventCountsByType()).toEqual(overview.eventCountsByType);
    expect(fixture.componentInstance.revenueChartData().labels).toEqual(['2026-08-01', '2026-08-02']);
    expect(fixture.componentInstance.revenueChartData().datasets[0].data).toEqual([1000, 2500]);
    expect(fixture.componentInstance.eventChartData().labels).toEqual([
      'PaymentRecorded',
      'PatientAdmitted',
      'OrderPlaced',
    ]);
    expect(fixture.componentInstance.eventChartData().datasets[0].data).toEqual([3, 2, 1]);
  });

  it('requests the correct page when the events table lazy-loads a later page', async () => {
    const { fixture, reportingApi } = setup();
    fixture.detectChanges();
    await fixture.whenStable();

    fixture.componentInstance.onLazyLoad({ first: 20 });

    const call = (reportingApi.listEvents as jest.Mock).mock.calls[1][0];
    expect(call).toEqual({ page: 2, limit: 20 });
    expect(fixture.componentInstance.firstRecord()).toBe(20);
  });

  it('reloads the events table at page 1 when an event type filter is applied', async () => {
    const { fixture, reportingApi } = setup();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.componentInstance.onLazyLoad({ first: 20 });

    fixture.componentInstance.eventTypeFilter.set('PaymentRecorded');
    fixture.componentInstance.applyEventFilter();

    expect(fixture.componentInstance.firstRecord()).toBe(0);
    const call = (reportingApi.listEvents as jest.Mock).mock.calls[2][0];
    expect(call).toEqual({ eventType: 'PaymentRecorded', page: 1, limit: 20 });
  });

  it('resets event filter via resetEventFilter()', async () => {
    const { fixture, reportingApi } = setup();
    fixture.detectChanges();
    await fixture.whenStable();

    fixture.componentInstance.eventTypeFilter.set('PaymentRecorded');
    fixture.componentInstance.applyEventFilter();
    expect(fixture.componentInstance.eventTypeFilter()).toBe('PaymentRecorded');

    fixture.componentInstance.resetEventFilter();
    expect(fixture.componentInstance.eventTypeFilter()).toBe('');
    expect(fixture.componentInstance.firstRecord()).toBe(0);
    const call = (reportingApi.listEvents as jest.Mock).mock.calls[2][0];
    expect(call).toEqual({ page: 1, limit: 20 });
  });

  it('applies a date range to the overview, event list, and reset paging', async () => {
    const { fixture, reportingApi } = setup();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.componentInstance.onLazyLoad({ first: 20 });

    fixture.componentInstance.fromDate.set(new Date(2026, 0, 1));
    fixture.componentInstance.toDate.set(new Date(2026, 0, 31));
    fixture.componentInstance.applyDateRange();
    await fixture.whenStable();

    expect(reportingApi.getOverview).toHaveBeenLastCalledWith({ from: '2026-01-01', to: '2026-01-31' });
    expect(fixture.componentInstance.firstRecord()).toBe(0);
    expect(reportingApi.listEvents).toHaveBeenLastCalledWith({
      from: '2026-01-01',
      to: '2026-01-31',
      page: 1,
      limit: 20,
    });
    expect(fixture.componentInstance.hasDateFilter()).toBe(true);
  });

  it('rejects a date range whose start is after its end', async () => {
    const { fixture, reportingApi, messageService } = setup();
    fixture.detectChanges();
    await fixture.whenStable();

    fixture.componentInstance.fromDate.set(new Date(2026, 1, 1));
    fixture.componentInstance.toDate.set(new Date(2026, 0, 31));
    fixture.componentInstance.applyDateRange();
    await fixture.whenStable();

    expect(reportingApi.getOverview).toHaveBeenCalledTimes(1);
    expect(reportingApi.listEvents).toHaveBeenCalledTimes(1);
    expect(messageService.add).toHaveBeenCalledWith(
      expect.objectContaining({ severity: 'error' }),
    );
  });

  it('clears the applied date range and reloads the unfiltered dashboard', async () => {
    const { fixture, reportingApi } = setup();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.componentInstance.fromDate.set(new Date(2026, 0, 1));
    fixture.componentInstance.toDate.set(new Date(2026, 0, 31));
    fixture.componentInstance.applyDateRange();
    await fixture.whenStable();

    fixture.componentInstance.clearDateRange();
    await fixture.whenStable();

    expect(fixture.componentInstance.fromDate()).toBeNull();
    expect(fixture.componentInstance.toDate()).toBeNull();
    expect(fixture.componentInstance.hasDateFilter()).toBe(false);
    expect(reportingApi.getOverview).toHaveBeenLastCalledWith({});
    expect(reportingApi.listEvents).toHaveBeenLastCalledWith({ page: 1, limit: 20 });
  });

  it('populates events and totalRecords from the paginated list response', async () => {
    const event: ReportingEvent = {
      id: 'evt-1',
      eventType: 'PaymentRecorded',
      entityId: 'entity-1',
      payload: { amount: 500 },
      occurredAt: '2026-08-01T10:00:00.000Z',
      correlationId: null,
      createdAt: '2026-08-01T10:00:00.000Z',
    };
    const { fixture } = setup({
      listEvents: jest.fn().mockReturnValue(of({
        data: [event],
        meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
      })),
    });
    fixture.detectChanges();
    await fixture.whenStable();

    expect(fixture.componentInstance.events()).toEqual([event]);
    expect(fixture.componentInstance.totalRecords()).toBe(1);
  });

  it('clears the overview loading flag and shows an error toast when the overview request fails', async () => {
    const { fixture, messageService } = setup({
      getOverview: jest.fn().mockReturnValue(throwError(() => new Error('boom'))),
    });
    fixture.detectChanges();
    await fixture.whenStable();

    expect(fixture.componentInstance.overviewLoading()).toBe(false);
    expect(messageService.add).toHaveBeenCalledWith(
      expect.objectContaining({ severity: 'error' }),
    );
  });

  it('clears the events loading flag when the events request errors', async () => {
    const { fixture } = setup({
      listEvents: jest.fn().mockReturnValue(throwError(() => new Error('boom'))),
    });
    fixture.detectChanges();
    await fixture.whenStable();

    expect(fixture.componentInstance.eventsLoading()).toBe(false);
  });

  describe('exports', () => {
    let openSpy: jest.SpyInstance;
    let clickSpy: jest.Mock;
    let downloadedHref: string;
    let downloadedFilename: string;

    beforeEach(() => {
      URL.createObjectURL = jest.fn().mockReturnValue('blob:fake-url');
      URL.revokeObjectURL = jest.fn();
      openSpy = jest.spyOn(window, 'open').mockReturnValue(null);
      clickSpy = jest.fn();
      downloadedHref = '';
      downloadedFilename = '';
      const realCreateElement = document.createElement.bind(document);
      jest.spyOn(document, 'createElement').mockImplementation((tagName: string, options?: ElementCreationOptions) => {
        if (tagName === 'a') {
          return {
            set href(value: string) {
              downloadedHref = value;
            },
            set download(value: string) {
              downloadedFilename = value;
            },
            click: clickSpy,
          } as unknown as HTMLAnchorElement;
        }
        return realCreateElement(tagName, options);
      });
    });

    afterEach(() => {
      openSpy.mockRestore();
      jest.restoreAllMocks();
    });

    const csvBlob = new Blob(['a,b'], { type: 'text/csv' });
    const pdfBlob = new Blob(['%PDF-fake'], { type: 'application/pdf' });
    const xlsxBlob = new Blob(['PK'], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });

    it('exports filtered events as CSV using the current event type and dates', async () => {
      const { fixture, reportingApi } = setup({
        exportEventsCsv: jest.fn().mockReturnValue(of(csvBlob)),
      });
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.componentInstance.eventTypeFilter.set('OrderPlaced');
      fixture.componentInstance.fromDate.set(new Date(2026, 0, 1));
      fixture.componentInstance.toDate.set(new Date(2026, 0, 31));
      fixture.componentInstance.applyDateRange();

      fixture.componentInstance.exportEventsCsv();
      await fixture.whenStable();

      expect(reportingApi.exportEventsCsv).toHaveBeenCalledWith({
        eventType: 'OrderPlaced',
        from: '2026-01-01',
        to: '2026-01-31',
      });
      expect(clickSpy).toHaveBeenCalled();
      expect(downloadedHref).toBe('blob:fake-url');
      expect(downloadedFilename).toBe('reporting-events.csv');
      expect(fixture.componentInstance.exportingEventsCsv()).toBe(false);
    });

    it('exports events as PDF and opens it in a new tab', async () => {
      const { fixture, reportingApi } = setup({
        exportEventsPdf: jest.fn().mockReturnValue(of(pdfBlob)),
      });
      fixture.detectChanges();
      await fixture.whenStable();

      fixture.componentInstance.exportEventsPdf();
      await fixture.whenStable();

      expect(reportingApi.exportEventsPdf).toHaveBeenCalledWith({});
      expect(openSpy).toHaveBeenCalledWith('blob:fake-url', '_blank');
      expect(fixture.componentInstance.exportingEventsPdf()).toBe(false);
    });

    it('exports events as Excel, then downloads it', async () => {
      const { fixture, reportingApi } = setup({
        exportEventsExcel: jest.fn().mockReturnValue(of(xlsxBlob)),
      });
      fixture.detectChanges();
      await fixture.whenStable();

      fixture.componentInstance.exportEventsExcel();
      await fixture.whenStable();

      expect(reportingApi.exportEventsExcel).toHaveBeenCalledWith({});
      expect(clickSpy).toHaveBeenCalled();
      expect(downloadedFilename).toBe('reporting-events.xlsx');
      expect(fixture.componentInstance.exportingEventsExcel()).toBe(false);
    });

    it('exports revenue as CSV using the applied date range, then downloads it', async () => {
      const { fixture, reportingApi } = setup({
        exportRevenueCsv: jest.fn().mockReturnValue(of(csvBlob)),
      });
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.componentInstance.fromDate.set(new Date(2026, 0, 1));
      fixture.componentInstance.toDate.set(new Date(2026, 0, 31));
      fixture.componentInstance.applyDateRange();

      fixture.componentInstance.exportRevenueCsv();
      await fixture.whenStable();

      expect(reportingApi.exportRevenueCsv).toHaveBeenCalledWith({
        from: '2026-01-01',
        to: '2026-01-31',
      });
      expect(clickSpy).toHaveBeenCalled();
      expect(fixture.componentInstance.exportingRevenueCsv()).toBe(false);
    });

    it('exports revenue as Excel, then downloads it', async () => {
      const { fixture, reportingApi } = setup({
        exportRevenueExcel: jest.fn().mockReturnValue(of(xlsxBlob)),
      });
      fixture.detectChanges();
      await fixture.whenStable();

      fixture.componentInstance.exportRevenueExcel();
      await fixture.whenStable();

      expect(reportingApi.exportRevenueExcel).toHaveBeenCalledWith({});
      expect(clickSpy).toHaveBeenCalled();
      expect(downloadedFilename).toBe('revenue.xlsx');
      expect(fixture.componentInstance.exportingRevenueExcel()).toBe(false);
    });

    it('toasts an error and clears loading when an export fails', async () => {
      const { fixture, messageService } = setup({
        exportEventsCsv: jest.fn().mockReturnValue(throwError(() => new Error('boom'))),
      });
      fixture.detectChanges();
      await fixture.whenStable();

      fixture.componentInstance.exportEventsCsv();
      await fixture.whenStable();

      expect(fixture.componentInstance.exportingEventsCsv()).toBe(false);
      expect(clickSpy).not.toHaveBeenCalled();
      expect(messageService.add).toHaveBeenCalledWith(
        expect.objectContaining({ severity: 'error' }),
      );
    });
  });
});
