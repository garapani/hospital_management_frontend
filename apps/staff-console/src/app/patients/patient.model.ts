const PHONE_PATTERN = /^[0-9]{10}$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const PATIENT_CONSENT_TYPES = [
  'Registration',
  'Treatment',
  'Marketing',
  'DataSharing',
] as const;
export type PatientConsentType = (typeof PATIENT_CONSENT_TYPES)[number];

export interface PatientConsentDecision {
  consentType: PatientConsentType;
  granted: boolean;
}

export interface PatientConsent {
  id: string;
  patientId: string;
  consentType: PatientConsentType;
  granted: boolean;
  grantedAt: string | null;
  withdrawnAt: string | null;
  noticeVersion?: string | null;
  noticeContentHash?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export type PatientConsentDecisions = Record<PatientConsentType, boolean>;

export interface PatientConsentOption {
  consentType: PatientConsentType;
  label: string;
  description: string;
}

/** Current versioned DPDP consent notice (GET /patients/consent-notice). The backend records
 *  this version + SHA-256 content hash automatically on every consent decision. */
export interface ConsentNotice {
  version: string;
  title: string;
  body: string;
  contentHash: string;
  effectiveFrom: string;
}

/** Plain-language capture copy. It describes each processing purpose without pretending to be the
 *  hospital's full DPDP privacy notice; the UI keeps every checkbox opted out by default. */
export const PATIENT_CONSENT_OPTIONS: readonly PatientConsentOption[] = [
  {
    consentType: 'Registration',
    label: 'Registration and hospital records',
    description:
      'Consent to collect and use personal data to register the patient and maintain hospital records.',
  },
  {
    consentType: 'Treatment',
    label: 'Treatment and care',
    description:
      'Consent to collect and share personal data as needed for diagnosis, treatment, and follow-up care.',
  },
  {
    consentType: 'Marketing',
    label: 'Marketing communications (optional)',
    description:
      'Optional consent to receive promotional communications. Refusing does not affect care.',
  },
  {
    consentType: 'DataSharing',
    label: 'Data sharing with third parties (optional)',
    description:
      'Optional consent to share personal data with third parties such as insurers, external laboratories, or service providers. Refusing does not affect care.',
  },
];

export function emptyConsentDecisions(): PatientConsentDecisions {
  return {
    Registration: false,
    Treatment: false,
    Marketing: false,
    DataSharing: false,
  };
}

export function consentDecisionMap(
  rows: readonly Pick<PatientConsent, 'consentType' | 'granted'>[],
): PatientConsentDecisions {
  const decisions = emptyConsentDecisions();
  for (const row of rows) {
    decisions[row.consentType] = row.granted;
  }
  return decisions;
}

export function consentDecisionPayload(
  decisions: PatientConsentDecisions,
): PatientConsentDecision[] {
  return PATIENT_CONSENT_TYPES.map((consentType) => ({
    consentType,
    granted: decisions[consentType],
  }));
}

/** Display-friendly abbreviation of the 64-character SHA-256 notice content hash. The full
 *  hash is still shown for the current notice; per-purpose rows use this compact form. */
export function shortNoticeHash(hash: string | null | undefined): string {
  if (!hash) return '';
  return hash.length > 12 ? `${hash.slice(0, 12)}…` : hash;
}

/** Matches the backend's `@Matches(/^[0-9]{10}$/)` on CreatePatientDto/UpdatePatientDto.phoneNumber. */
export function isValidPhoneNumber(
  phoneNumber: string | undefined | null,
): boolean {
  return !phoneNumber || PHONE_PATTERN.test(phoneNumber);
}

/** Matches the backend's `@IsEmail()` on CreatePatientDto/UpdatePatientDto.email closely enough to catch typos before submit. */
export function isValidEmail(email: string | undefined | null): boolean {
  return !email || EMAIL_PATTERN.test(email);
}

export function calculateAge(
  dateOfBirth: string | undefined | null,
): number | null {
  if (!dateOfBirth) return null;
  const dob = new Date(dateOfBirth);
  if (isNaN(dob.getTime())) return null;

  const today = new Date();
  let age = today.getFullYear() - dob.getFullYear();
  const hasHadBirthdayThisYear =
    today.getMonth() > dob.getMonth() ||
    (today.getMonth() === dob.getMonth() && today.getDate() >= dob.getDate());
  if (!hasHadBirthdayThisYear) age--;

  return age >= 0 ? age : null;
}
