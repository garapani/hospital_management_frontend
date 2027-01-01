import { Injectable, inject } from '@angular/core';
import { ApiClientService } from '@org/api-client';
import {
  ConsentNotice,
  PatientConsent,
  PatientConsentDecision,
} from './patient.model.js';

export interface PatientAddress {
  addressType?: string;
  streetAddress?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  country?: string;
}

export interface PatientKin {
  kinName: string;
  relationship: string;
  phoneNumber: string;
  email?: string;
  address?: string;
}

export interface Patient {
  id: string;
  patientNo: string;
  firstName: string;
  middleName?: string;
  lastName: string;
  gender: string;
  dateOfBirth?: string;
  age?: string;
  phoneNumber?: string;
  email?: string;
  bloodGroup?: string;
  allergies?: string;
  governmentIdType?: string;
  governmentIdNumber?: string;
  /** Free-text, captured by Receptionist at intake — not a formal PatientPolicy (that's set up
   *  separately via the Insurance module, out of Receptionist's PRD-scoped permissions). */
  insuranceProvider?: string;
  insurancePolicyNumber?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  addresses?: PatientAddress[];
  kins?: PatientKin[];
}

export interface CreatePatientDto {
  firstName: string;
  middleName?: string;
  lastName: string;
  gender: string;
  dateOfBirth?: string;
  age?: string;
  phoneNumber?: string;
  email?: string;
  bloodGroup?: string;
  allergies?: string;
  governmentIdType?: string;
  governmentIdNumber?: string;
  insuranceProvider?: string;
  insurancePolicyNumber?: string;
  addresses?: PatientAddress[];
  kins?: PatientKin[];
  allowDuplicate?: boolean;
  consents?: PatientConsentDecision[];
}

/** Consents are changed through PUT /patients/:id/consents, never via the profile update. */
export type UpdatePatientDto = Partial<Omit<CreatePatientDto, 'consents'>>;

export interface CreatePortalInviteDto {
  username: string;
  email?: string;
}

export interface PortalInviteResult {
  id: string;
  accountType: 'patient';
  username: string | null;
  email: string | null;
  displayName: string;
  isActive: boolean;
  needsPasswordUpdate: boolean;
  patientId: string | null;
  initialPassword: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

@Injectable({ providedIn: 'root' })
export class PatientsApiService {
  private apiClient = inject(ApiClientService);

  search(params: {
    page: number;
    limit: number;
    q?: string;
    phoneNumber?: string;
    patientNo?: string;
  }) {
    return this.apiClient.get<PaginatedResponse<Patient>>('/patients', {
      params: {
        page: params.page,
        limit: params.limit,
        ...(params.q ? { q: params.q } : {}),
        ...(params.phoneNumber ? { phoneNumber: params.phoneNumber } : {}),
        ...(params.patientNo ? { patientNo: params.patientNo } : {}),
      },
    });
  }

  getById(id: string) {
    return this.apiClient.get<Patient>(`/patients/${id}`);
  }

  create(data: CreatePatientDto) {
    return this.apiClient.post<Patient>('/patients', data);
  }

  update(id: string, data: UpdatePatientDto) {
    return this.apiClient.patch<Patient>(`/patients/${id}`, data);
  }

  checkDuplicates(data: {
    phoneNumber?: string;
    firstName?: string;
    lastName?: string;
    dateOfBirth?: string;
  }) {
    return this.apiClient.post<Patient[]>('/patients/check-duplicates', data);
  }

  getIdLabelPdf(id: string) {
    return this.apiClient.getBlob(`/patients/${id}/id-label.pdf`);
  }

  inviteToPortal(id: string, data: CreatePortalInviteDto) {
    return this.apiClient.post<PortalInviteResult>(
      `/patients/${id}/portal-invite`,
      data,
    );
  }

  getConsents(id: string) {
    return this.apiClient.get<PatientConsent[]>(`/patients/${id}/consents`);
  }

  updateConsents(id: string, data: { consents: PatientConsentDecision[] }) {
    return this.apiClient.put<PatientConsent[]>(
      `/patients/${id}/consents`,
      data,
    );
  }

  /** Current versioned DPDP consent notice (GET /patients/consent-notice). Backend consent
   *  capture is fail-closed, so a missing notice (404) blocks recording decisions there. */
  getConsentNotice() {
    return this.apiClient.get<ConsentNotice>('/patients/consent-notice');
  }
}
