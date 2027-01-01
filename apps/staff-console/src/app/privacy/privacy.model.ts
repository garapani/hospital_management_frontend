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

// --- DPDP retention policy configuration and dry-run evaluation (Phase 8.6) ---

export const RETENTION_CATEGORIES = [
  'Patients',
  'Clinical',
  'Billing',
  'Lab',
  'Radiology',
] as const;
export type RetentionCategory = (typeof RETENTION_CATEGORIES)[number];

export const MAX_RETENTION_DAYS = 36500;
export const MAX_RETENTION_NOTES_LENGTH = 500;

export interface RetentionPolicy {
  id: string | null;
  category: RetentionCategory;
  configured: boolean;
  enabled: boolean;
  retentionDays: number | null;
  notes: string | null;
  updatedBy: string | null;
  updatedAt: string | null;
}

export interface RetentionPolicyListResponse {
  categories: RetentionPolicy[];
}

export interface UpsertRetentionPolicyDto {
  enabled: boolean;
  retentionDays?: number | null;
  notes?: string | null;
}

export interface RetentionCandidateTable {
  table: string;
  candidateCount: number;
}

export interface FlaggedRetentionCandidate {
  table: string;
  id: string;
}

export interface RetentionPolicyEvaluationItem {
  category: RetentionCategory;
  configured: boolean;
  enabled: boolean;
  retentionDays: number | null;
  cutoff: string | null;
  evaluated: boolean;
  candidateCount: number;
  tables: RetentionCandidateTable[];
  flaggedCandidates: FlaggedRetentionCandidate[];
  candidatesTruncated: boolean;
  auditRecordId: string | null;
}

export interface RetentionEvaluationResponse {
  dryRun: boolean;
  deletionsPerformed: number;
  evaluatedAt: string;
  policies: RetentionPolicyEvaluationItem[];
}

export interface RetentionPolicyDraft {
  enabled: boolean;
  retentionDays: number | null;
  notes: string;
}

/**
 * Validates and normalizes a retention-policy edit before PUT. Durations are admin settings only
 * (1-36500 integer days); enabling a category requires one, and blank notes become null.
 */
export function prepareRetentionPolicyPayload(draft: RetentionPolicyDraft): {
  dto: UpsertRetentionPolicyDto | null;
  error: string | null;
} {
  const retentionDays = draft.retentionDays;
  if (retentionDays !== null && retentionDays !== undefined) {
    if (
      !Number.isInteger(retentionDays) ||
      retentionDays < 1 ||
      retentionDays > MAX_RETENTION_DAYS
    ) {
      return {
        dto: null,
        error: `Retention days must be a whole number between 1 and ${MAX_RETENTION_DAYS}.`,
      };
    }
  }
  const normalizedDays = retentionDays ?? null;
  if (draft.enabled && normalizedDays === null) {
    return {
      dto: null,
      error: 'Retention days is required when the policy is enabled.',
    };
  }

  const notes = (draft.notes ?? '').trim();
  if (notes.length > MAX_RETENTION_NOTES_LENGTH) {
    return {
      dto: null,
      error: `Notes must be at most ${MAX_RETENTION_NOTES_LENGTH} characters.`,
    };
  }

  return {
    dto: {
      enabled: draft.enabled,
      retentionDays: normalizedDays,
      notes: notes.length > 0 ? notes : null,
    },
    error: null,
  };
}

// --- Named DPDP breach contacts (Phase 8.6) ---

export const BREACH_CONTACT_ROLES = [
  'IncidentCommander',
  'DPO',
  'Legal',
] as const;
export type BreachContactRole = (typeof BREACH_CONTACT_ROLES)[number];

export const MAX_BREACH_CONTACT_NAME_LENGTH = 150;
export const MAX_BREACH_CONTACT_EMAIL_LENGTH = 254;
export const MAX_BREACH_CONTACT_PHONE_LENGTH = 40;
export const MIN_BREACH_CONTACT_PHONE_DIGITS = 5;

const BREACH_CONTACT_EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const BREACH_CONTACT_PHONE_PATTERN = /^[0-9+()\-.\s]{5,40}$/;

export interface BreachContact {
  id: string | null;
  role: BreachContactRole;
  configured: boolean;
  name: string | null;
  email: string | null;
  phone: string | null;
  updatedBy: string | null;
  updatedAt: string | null;
}

export interface BreachContactListResponse {
  contacts: BreachContact[];
}

export interface UpsertBreachContactDto {
  name: string;
  email?: string | null;
  phone?: string | null;
}

export interface BreachContactDraft {
  name: string;
  email: string;
  phone: string;
}

export function breachContactRoleLabel(role: string): string {
  switch (role) {
    case 'IncidentCommander':
      return 'Incident Commander';
    case 'DPO':
      return 'Data Protection Officer (DPO)';
    case 'Legal':
      return 'Legal';
    default:
      return role;
  }
}

/**
 * Validates and normalizes a breach-contact edit before PUT: trims name/email/phone, turns blank
 * email/phone into null (PUT is a full replacement), and requires name plus at least one reachable
 * contact channel. Mirrors the backend's phone/email rules so typos surface before submit.
 */
export function prepareBreachContactPayload(draft: BreachContactDraft): {
  dto: UpsertBreachContactDto | null;
  error: string | null;
} {
  const name = (draft.name ?? '').trim();
  const email = (draft.email ?? '').trim();
  const phone = (draft.phone ?? '').trim();

  if (!name) {
    return { dto: null, error: 'Contact name is required.' };
  }
  if (name.length > MAX_BREACH_CONTACT_NAME_LENGTH) {
    return {
      dto: null,
      error: `Contact name must be at most ${MAX_BREACH_CONTACT_NAME_LENGTH} characters.`,
    };
  }
  if (email.length > MAX_BREACH_CONTACT_EMAIL_LENGTH) {
    return {
      dto: null,
      error: `Email must be at most ${MAX_BREACH_CONTACT_EMAIL_LENGTH} characters.`,
    };
  }
  if (email && !BREACH_CONTACT_EMAIL_PATTERN.test(email)) {
    return { dto: null, error: 'Enter a valid email address.' };
  }
  if (phone.length > MAX_BREACH_CONTACT_PHONE_LENGTH) {
    return {
      dto: null,
      error: `Phone must be at most ${MAX_BREACH_CONTACT_PHONE_LENGTH} characters.`,
    };
  }
  if (phone) {
    const digits = (phone.match(/\d/g) ?? []).length;
    if (
      !BREACH_CONTACT_PHONE_PATTERN.test(phone) ||
      digits < MIN_BREACH_CONTACT_PHONE_DIGITS
    ) {
      return {
        dto: null,
        error: `Phone must be 5-${MAX_BREACH_CONTACT_PHONE_LENGTH} characters of digits, spaces, +, -, (, ), . with at least ${MIN_BREACH_CONTACT_PHONE_DIGITS} digits.`,
      };
    }
  }
  if (!email && !phone) {
    return {
      dto: null,
      error: 'Provide at least one of email or phone.',
    };
  }

  return {
    dto: {
      name,
      email: email.length > 0 ? email : null,
      phone: phone.length > 0 ? phone : null,
    },
    error: null,
  };
}
