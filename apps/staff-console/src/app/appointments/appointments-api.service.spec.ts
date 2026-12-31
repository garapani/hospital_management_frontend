import { TestBed } from '@angular/core/testing';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { HttpRequest, provideHttpClient } from '@angular/common/http';
import { API_BASE_URL, TENANT_ID } from '@org/api-client';
import { AppointmentsApiService } from './appointments-api.service.js';

describe('AppointmentsApiService', () => {
  let service: AppointmentsApiService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: 'https://gateway.example/api' },
        { provide: TENANT_ID, useValue: 'demo' },
      ],
    });
    service = TestBed.inject(AppointmentsApiService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('lists appointments with only the provided filters as query params', () => {
    let result: unknown;
    service.list({ date: '2026-08-12' }).subscribe((res) => (result = res));

    const req = httpMock.expectOne(
      (r: HttpRequest<unknown>) =>
        r.url === 'https://gateway.example/api/appointments',
    );
    expect(req.request.params.get('date')).toBe('2026-08-12');
    expect(req.request.params.has('doctorId')).toBe(false);
    expect(req.request.params.has('status')).toBe(false);
    const body = {
      data: [],
      meta: { total: 0, page: 1, limit: 20, totalPages: 0 },
    };
    req.flush(body);
    expect(result).toEqual(body);
  });

  it('updates an appointment via PUT (matching the backend route)', () => {
    let result: unknown;
    service
      .update('appt-1', { reason: 'Follow-up' })
      .subscribe((res) => (result = res));

    const req = httpMock.expectOne(
      'https://gateway.example/api/appointments/appt-1',
    );
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({ reason: 'Follow-up' });
    const updated = { id: 'appt-1', reason: 'Follow-up' };
    req.flush(updated);
    expect(result).toEqual(updated);
  });

  it('cancels an appointment with remarks', () => {
    service.cancel('appt-1', 'Patient rescheduled').subscribe();

    const req = httpMock.expectOne(
      'https://gateway.example/api/appointments/appt-1/cancel',
    );
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      cancelledRemarks: 'Patient rescheduled',
    });
    req.flush({ id: 'appt-1', status: 'Cancelled' });
  });

  it('checks in an appointment', () => {
    let result: unknown;
    service.checkIn('appt-1').subscribe((res) => (result = res));

    const req = httpMock.expectOne(
      'https://gateway.example/api/appointments/appt-1/check-in',
    );
    expect(req.request.method).toBe('POST');
    const checkedIn = { id: 'appt-1', status: 'CheckedIn' };
    req.flush(checkedIn);
    expect(result).toEqual(checkedIn);
  });

  it('completes an appointment', () => {
    let result: unknown;
    service.complete('appt-1').subscribe((res) => (result = res));

    const req = httpMock.expectOne(
      'https://gateway.example/api/appointments/appt-1/complete',
    );
    expect(req.request.method).toBe('POST');
    const completed = { id: 'appt-1', status: 'Completed' };
    req.flush(completed);
    expect(result).toEqual(completed);
  });

  it('marks an appointment as a no-show', () => {
    let result: unknown;
    service.markNoShow('appt-1').subscribe((res) => (result = res));

    const req = httpMock.expectOne(
      'https://gateway.example/api/appointments/appt-1/no-show',
    );
    expect(req.request.method).toBe('POST');
    const noShow = { id: 'appt-1', status: 'NoShow' };
    req.flush(noShow);
    expect(result).toEqual(noShow);
  });

  it('fetches doctor schedule for a given date', () => {
    let result: unknown;
    service
      .getDoctorSchedule('doc-1', '2026-08-12')
      .subscribe((res) => (result = res));

    const req = httpMock.expectOne(
      (r: HttpRequest<unknown>) =>
        r.url ===
        'https://gateway.example/api/appointments/doctors/doc-1/schedule',
    );
    expect(req.request.method).toBe('GET');
    expect(req.request.params.get('date')).toBe('2026-08-12');
    const schedule = {
      available: true,
      bookedSlots: ['09:00', '10:30'],
      totalSlots: 16,
    };
    req.flush(schedule);
    expect(result).toEqual(schedule);
  });

  it('fetches department schedule for a given date', () => {
    let result: unknown;
    service
      .getDepartmentSchedule('dept-1', '2026-08-12')
      .subscribe((res) => (result = res));

    const req = httpMock.expectOne(
      (r: HttpRequest<unknown>) =>
        r.url ===
        'https://gateway.example/api/appointments/departments/dept-1/schedule',
    );
    expect(req.request.method).toBe('GET');
    expect(req.request.params.get('date')).toBe('2026-08-12');
    const schedule = { maxCapacity: 20, currentBookings: 5, available: true };
    req.flush(schedule);
    expect(result).toEqual(schedule);
  });

  it('lists, upserts, and deletes doctor working hours', () => {
    service.getDoctorWorkingHours('doc-1').subscribe();
    const listReq = httpMock.expectOne(
      'https://gateway.example/api/appointments/doctors/doc-1/working-hours',
    );
    expect(listReq.request.method).toBe('GET');
    listReq.flush([]);

    const dto = {
      dayOfWeek: 1,
      startTime: '09:00',
      endTime: '17:00',
      slotDurationMinutes: 30,
    };
    service.upsertDoctorWorkingHours('doc-1', dto).subscribe();
    const postReq = httpMock.expectOne(
      'https://gateway.example/api/appointments/doctors/doc-1/working-hours',
    );
    expect(postReq.request.method).toBe('POST');
    expect(postReq.request.body).toEqual(dto);
    postReq.flush({ id: 'sched-1', doctorId: 'doc-1', ...dto, isActive: true });

    service.deleteDoctorWorkingHours('doc-1', 'sched-1').subscribe();
    const delReq = httpMock.expectOne(
      'https://gateway.example/api/appointments/doctors/doc-1/working-hours/sched-1',
    );
    expect(delReq.request.method).toBe('DELETE');
    delReq.flush({ success: true });
  });

  it('lists, creates, and deletes doctor leaves', () => {
    service.getDoctorLeaves('doc-1').subscribe();
    const listReq = httpMock.expectOne(
      'https://gateway.example/api/appointments/doctors/doc-1/leaves',
    );
    expect(listReq.request.method).toBe('GET');
    listReq.flush([]);

    const dto = { leaveDate: '2026-08-20', reason: 'Conference' };
    service.createDoctorLeave('doc-1', dto).subscribe();
    const postReq = httpMock.expectOne(
      'https://gateway.example/api/appointments/doctors/doc-1/leaves',
    );
    expect(postReq.request.method).toBe('POST');
    expect(postReq.request.body).toEqual(dto);
    postReq.flush({
      id: 'leave-1',
      doctorId: 'doc-1',
      ...dto,
      startTime: null,
      endTime: null,
    });

    service.deleteDoctorLeave('doc-1', 'leave-1').subscribe();
    const delReq = httpMock.expectOne(
      'https://gateway.example/api/appointments/doctors/doc-1/leaves/leave-1',
    );
    expect(delReq.request.method).toBe('DELETE');
    delReq.flush({ success: true });
  });
});
