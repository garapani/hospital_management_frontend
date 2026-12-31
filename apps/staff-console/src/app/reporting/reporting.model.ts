/**
 * Models mirroring the backend reporting module
 * (`backend/code/apps/api/src/reporting`). Field names are copied exactly from the
 * `ReportingEvent` entity and the `ReportingQueryService` result rows.
 */

export interface ReportingEvent {
  id: string;
  eventType: string;
  entityId: string;
  payload: Record<string, unknown>;
  occurredAt: string;
  correlationId: string | null;
  createdAt: string;
}

export interface EventCountRow {
  date: string;
  eventType: string;
  count: number;
}

export interface RevenueRow {
  date: string;
  totalAmount: number;
}

export interface RevenueSummary {
  netAmount: number;
  paymentsCollected: number;
  refundsIssued: number;
  paymentCount: number;
  returnCount: number;
}

export interface ReportingOverview {
  totalEvents: number;
  eventCountsByType: EventTypeCount[];
  eventCountsByDay: EventCountRow[];
  revenueSummary: RevenueSummary;
  revenueByDay: RevenueRow[];
}

/** Shape of `GET /reporting/events` — the shared paginated `{ data, meta }` envelope. */
export interface ReportingEventsResult {
  data: ReportingEvent[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface EventTypeCount {
  eventType: string;
  count: number;
}

/** Event types published by the backend `ReportingSubscriber`. */
export const REPORTING_EVENT_TYPES = [
  'OrderPlaced',
  'InvoiceCreated',
  'PaymentRecorded',
  'DepositReceived',
  'InvoiceReturned',
  'PatientAdmitted',
  'BedTransferred',
];

/**
 * `entityId` is a raw table PK (an Order, Payment, Deposit, BedTransfer row — none of which have
 * a human-readable "name" of their own), so it isn't worth resolving directly. Every event's
 * `payload` already carries a patient/invoice/bed reference though (built by
 * `ReportingSubscriber.buildPayload` per event type) — that's the thing worth showing resolved.
 * Returns null for an event type this doesn't recognize, so the caller can fall back to entityId.
 */
export function reportingEventSubjectRef(
  event: Pick<ReportingEvent, 'eventType' | 'payload'>,
): { type: 'patient' | 'invoice' | 'bed'; id: string } | null {
  switch (event.eventType) {
    case 'OrderPlaced':
    case 'InvoiceCreated':
    case 'DepositReceived':
    case 'PatientAdmitted': {
      const patientId = event.payload['patientId'];
      return typeof patientId === 'string' ? { type: 'patient', id: patientId } : null;
    }
    case 'PaymentRecorded':
    case 'InvoiceReturned': {
      const invoiceId = event.payload['invoiceId'];
      return typeof invoiceId === 'string' ? { type: 'invoice', id: invoiceId } : null;
    }
    case 'BedTransferred': {
      // The arrival bed — "where the patient is now" is more useful at a glance than where
      // they came from.
      const toBedId = event.payload['toBedId'];
      return typeof toBedId === 'string' ? { type: 'bed', id: toBedId } : null;
    }
    default:
      return null;
  }
}

const EVENT_TYPE_SEVERITY: Record<string, 'success' | 'warn' | 'danger' | 'info' | 'secondary'> = {
  OrderPlaced: 'info',
  InvoiceCreated: 'warn',
  PaymentRecorded: 'success',
  DepositReceived: 'success',
  InvoiceReturned: 'danger',
  PatientAdmitted: 'info',
  BedTransferred: 'warn',
};

export function eventTypeSeverity(
  eventType: string,
): 'success' | 'warn' | 'danger' | 'info' | 'secondary' {
  return EVENT_TYPE_SEVERITY[eventType] ?? 'secondary';
}

/** Sums per-day, per-type counts into a single total per event type, largest first. */
export function aggregateEventCounts(rows: EventCountRow[]): EventTypeCount[] {
  const totals = new Map<string, number>();
  for (const row of rows) {
    totals.set(row.eventType, (totals.get(row.eventType) ?? 0) + row.count);
  }
  return [...totals.entries()]
    .map(([eventType, count]) => ({ eventType, count }))
    .sort((a, b) => b.count - a.count);
}

export function totalEventCount(rows: EventCountRow[]): number {
  return rows.reduce((total, row) => total + row.count, 0);
}

/** Sums the per-day revenue rows into a single aggregate. */
export function sumRevenue(rows: RevenueRow[]): number {
  return rows.reduce((total, row) => total + row.totalAmount, 0);
}

export function eventTypeCount(rows: EventCountRow[], eventType: string): number {
  return rows
    .filter((row) => row.eventType === eventType)
    .reduce((total, row) => total + row.count, 0);
}

/**
 * Formats a date-picker value using its local calendar parts. `toISOString()` converts to UTC
 * first, which books every date one day early for users east of UTC (for example IST).
 */
export function toIsoDate(value: Date | string | null): string | undefined {
  if (!value) return undefined;
  if (typeof value === 'string') return value;
  const year = value.getFullYear();
  const month = String(value.getMonth() + 1).padStart(2, '0');
  const day = String(value.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
