export type ReferralSourceType =
  | 'Doctor'
  | 'Walk-in'
  | 'Advertising'
  | 'Social Media'
  | 'Other';

export const REFERRAL_SOURCE_TYPES: ReferralSourceType[] = [
  'Doctor',
  'Walk-in',
  'Advertising',
  'Social Media',
  'Other',
];

export interface ReferralSource {
  id: string;
  name: string;
  sourceType: ReferralSourceType;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
  deletedAt?: string | null;
}

export interface PatientReferral {
  id: string;
  patientId: string;
  sourceId: string;
  referredByDoctorId: string | null;
  referredAt: string;
  notes: string | null;
  recordedBy: string;
  createdAt: string;
}

export interface CreateSourceDto {
  name: string;
  sourceType?: ReferralSourceType;
}

export interface RecordReferralDto {
  patientId: string;
  sourceId: string;
  referredByDoctorId?: string;
  referredAt?: string;
  notes?: string;
}

export interface ReferralListResult {
  data: PatientReferral[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export function sourceActiveSeverity(isActive: boolean): 'success' | 'secondary' {
  return isActive ? 'success' : 'secondary';
}
