import { Injectable, inject } from '@angular/core';
import { ApiClientService } from '@org/api-client';

export interface Appointment {
  id: string;
  patientId: string | null;
  firstName: string;
  lastName: string;
  contactNumber: string;
  appointmentDate: string;
  appointmentTime: string;
  doctorId: string | null;
  departmentId: string | null;
  appointmentType: string;
  status: string;
  reason: string | null;
  cancelledRemarks: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateAppointmentDto {
  patientId?: string;
  firstName: string;
  lastName: string;
  contactNumber: string;
  appointmentDate: string;
  appointmentTime: string;
  doctorId?: string;
  departmentId?: string;
  appointmentType: string;
  reason?: string;
}

export interface UpdateAppointmentDto {
  patientId?: string;
  firstName?: string;
  lastName?: string;
  contactNumber?: string;
  appointmentDate?: string;
  appointmentTime?: string;
  doctorId?: string;
  departmentId?: string;
  appointmentType?: string;
  reason?: string;
}

export interface AppointmentFilters {
  date?: string;
  doctorId?: string;
  departmentId?: string;
  patientId?: string;
  status?: string;
  page?: number;
  limit?: number;
}

export interface DoctorSchedule {
  available: boolean;
  bookedSlots: string[];
  totalSlots: number;
  availableSlots?: string[];
  onLeave?: boolean;
}

export interface DoctorWorkingHours {
  id: string;
  doctorId: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  slotDurationMinutes: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface UpsertDoctorWorkingHoursDto {
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  slotDurationMinutes?: number;
  isActive?: boolean;
}

export interface DoctorLeave {
  id: string;
  doctorId: string;
  leaveDate: string;
  startTime: string | null;
  endTime: string | null;
  reason: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateDoctorLeaveDto {
  leaveDate: string;
  startTime?: string;
  endTime?: string;
  reason?: string;
}

export interface DepartmentSchedule {
  maxCapacity: number | null;
  currentBookings: number;
  available: boolean;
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
export class AppointmentsApiService {
  private apiClient = inject(ApiClientService);

  create(data: CreateAppointmentDto) {
    return this.apiClient.post<Appointment>('/appointments', data);
  }

  list(filters: AppointmentFilters) {
    return this.apiClient.get<PaginatedResponse<Appointment>>('/appointments', {
      params: {
        ...(filters.date ? { date: filters.date } : {}),
        ...(filters.doctorId ? { doctorId: filters.doctorId } : {}),
        ...(filters.departmentId ? { departmentId: filters.departmentId } : {}),
        ...(filters.patientId ? { patientId: filters.patientId } : {}),
        ...(filters.status ? { status: filters.status } : {}),
        ...(filters.page !== undefined ? { page: filters.page } : {}),
        ...(filters.limit !== undefined ? { limit: filters.limit } : {}),
      },
    });
  }

  getById(id: string) {
    return this.apiClient.get<Appointment>(`/appointments/${id}`);
  }

  update(id: string, data: UpdateAppointmentDto) {
    return this.apiClient.put<Appointment>(`/appointments/${id}`, data);
  }

  cancel(id: string, cancelledRemarks: string) {
    return this.apiClient.post<Appointment>(`/appointments/${id}/cancel`, {
      cancelledRemarks,
    });
  }

  checkIn(id: string) {
    return this.apiClient.post<Appointment>(`/appointments/${id}/check-in`, {});
  }

  complete(id: string) {
    return this.apiClient.post<Appointment>(`/appointments/${id}/complete`, {});
  }

  markNoShow(id: string) {
    return this.apiClient.post<Appointment>(`/appointments/${id}/no-show`, {});
  }

  getDoctorSchedule(doctorId: string, date: string) {
    return this.apiClient.get<DoctorSchedule>(
      `/appointments/doctors/${doctorId}/schedule`,
      {
        params: { date },
      },
    );
  }

  getDepartmentSchedule(departmentId: string, date: string) {
    return this.apiClient.get<DepartmentSchedule>(
      `/appointments/departments/${departmentId}/schedule`,
      {
        params: { date },
      },
    );
  }

  getDoctorWorkingHours(doctorId: string) {
    return this.apiClient.get<DoctorWorkingHours[]>(
      `/appointments/doctors/${doctorId}/working-hours`,
    );
  }

  upsertDoctorWorkingHours(doctorId: string, dto: UpsertDoctorWorkingHoursDto) {
    return this.apiClient.post<DoctorWorkingHours>(
      `/appointments/doctors/${doctorId}/working-hours`,
      dto,
    );
  }

  deleteDoctorWorkingHours(doctorId: string, scheduleId: string) {
    return this.apiClient.delete<{ success: boolean }>(
      `/appointments/doctors/${doctorId}/working-hours/${scheduleId}`,
    );
  }

  getDoctorLeaves(doctorId: string) {
    return this.apiClient.get<DoctorLeave[]>(
      `/appointments/doctors/${doctorId}/leaves`,
    );
  }

  createDoctorLeave(doctorId: string, dto: CreateDoctorLeaveDto) {
    return this.apiClient.post<DoctorLeave>(
      `/appointments/doctors/${doctorId}/leaves`,
      dto,
    );
  }

  deleteDoctorLeave(doctorId: string, leaveId: string) {
    return this.apiClient.delete<{ success: boolean }>(
      `/appointments/doctors/${doctorId}/leaves/${leaveId}`,
    );
  }
}
