export type PrivacyStatusSeverity =
  'success' | 'warn' | 'danger' | 'info' | 'secondary';

export const DATA_SUBJECT_REQUEST_TYPES = ['Access', 'Correction'] as const;
export type DataSubjectRequestType =
  (typeof DATA_SUBJECT_REQUEST_TYPES)[number];

export const DATA_SUBJECT_REQUEST_STATUSES = [
  'Open',
  'InProgress',
  'Completed',
  'Rejected',
] as const;
export type DataSubjectRequestStatus =
  (typeof DATA_SUBJECT_REQUEST_STATUSES)[number];

export const GRIEVANCE_STATUSES = [
  'Open',
  'InProgress',
  'Resolved',
  'Rejected',
] as const;
export type GrievanceStatus = (typeof GRIEVANCE_STATUSES)[number];

/** Mirrors the backend lifecycle in privacy.service.ts: terminal states are immutable. */
export const DATA_SUBJECT_REQUEST_TRANSITIONS: Record<
  DataSubjectRequestStatus,
  readonly DataSubjectRequestStatus[]
> = {
  Open: ['InProgress', 'Completed', 'Rejected'],
  InProgress: ['Completed', 'Rejected'],
  Completed: [],
  Rejected: [],
};

export const GRIEVANCE_TRANSITIONS: Record<
  GrievanceStatus,
  readonly GrievanceStatus[]
> = {
  Open: ['InProgress', 'Resolved', 'Rejected'],
  InProgress: ['Resolved', 'Rejected'],
  Resolved: [],
  Rejected: [],
};

export interface PrivacyPaginationMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface PrivacyListResult<T> {
  data: T[];
  meta: PrivacyPaginationMeta;
}

export interface DataSubjectRequest {
  id: string;
  patientId: string;
  requestType: DataSubjectRequestType;
  status: DataSubjectRequestStatus;
  requesterName: string;
  requesterRelationship: string | null;
  requesterContact: string | null;
  description: string;
  resolution: string | null;
  resolvedBy: string | null;
  resolvedAt: string | null;
  createdBy: string | null;
  updatedBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Grievance {
  id: string;
  patientId: string;
  subject: string;
  description: string;
  status: GrievanceStatus;
  requesterName: string;
  requesterRelationship: string | null;
  requesterContact: string | null;
  resolution: string | null;
  resolvedBy: string | null;
  resolvedAt: string | null;
  createdBy: string | null;
  updatedBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateDataSubjectRequestDto {
  patientId: string;
  requestType: DataSubjectRequestType;
  requesterName: string;
  requesterRelationship?: string;
  requesterContact?: string;
  description: string;
}

export interface UpdateDataSubjectRequestDto {
  status?: DataSubjectRequestStatus;
  resolution?: string;
}

export interface CreateGrievanceDto {
  patientId: string;
  subject: string;
  description: string;
  requesterName: string;
  requesterRelationship?: string;
  requesterContact?: string;
}

export interface UpdateGrievanceDto {
  status?: GrievanceStatus;
  resolution?: string;
}

export interface ListDataSubjectRequestsParams {
  page?: number;
  limit?: number;
  patientId?: string;
  requestType?: DataSubjectRequestType;
  status?: DataSubjectRequestStatus;
}

export interface ListGrievancesParams {
  page?: number;
  limit?: number;
  patientId?: string;
  status?: GrievanceStatus;
}

export function dataSubjectRequestNextStatuses(
  status: DataSubjectRequestStatus,
): readonly DataSubjectRequestStatus[] {
  return DATA_SUBJECT_REQUEST_TRANSITIONS[status] ?? [];
}

export function grievanceNextStatuses(
  status: GrievanceStatus,
): readonly GrievanceStatus[] {
  return GRIEVANCE_TRANSITIONS[status] ?? [];
}

/** The backend requires a non-blank resolution when moving into a terminal state. */
export function statusRequiresResolution(status: string): boolean {
  return (
    status === 'Completed' || status === 'Resolved' || status === 'Rejected'
  );
}

export function privacyStatusSeverity(
  status: string | null,
): PrivacyStatusSeverity {
  switch (status) {
    case 'Open':
      return 'warn';
    case 'InProgress':
      return 'info';
    case 'Completed':
    case 'Resolved':
      return 'success';
    case 'Rejected':
      return 'danger';
    default:
      return 'secondary';
  }
}

export function privacyStatusLabel(status: string): string {
  if (status === 'InProgress') return 'In Progress';
  return status;
}

export const DATA_SUBJECT_REQUEST_STATUS_OPTIONS: {
  label: string;
  value: DataSubjectRequestStatus;
}[] = DATA_SUBJECT_REQUEST_STATUSES.map((status) => ({
  label: privacyStatusLabel(status),
  value: status,
}));

export const GRIEVANCE_STATUS_OPTIONS: {
  label: string;
  value: GrievanceStatus;
}[] = GRIEVANCE_STATUSES.map((status) => ({
  label: privacyStatusLabel(status),
  value: status,
}));

export const DATA_SUBJECT_REQUEST_TYPE_OPTIONS: {
  label: string;
  value: DataSubjectRequestType;
}[] = [
  { label: 'Access (copy / summary)', value: 'Access' },
  { label: 'Correction (fix patient data)', value: 'Correction' },
];
