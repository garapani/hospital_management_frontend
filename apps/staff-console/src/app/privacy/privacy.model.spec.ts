import {
  DATA_SUBJECT_REQUEST_STATUS_OPTIONS,
  DATA_SUBJECT_REQUEST_TRANSITIONS,
  DATA_SUBJECT_REQUEST_TYPE_OPTIONS,
  GRIEVANCE_STATUS_OPTIONS,
  GRIEVANCE_TRANSITIONS,
  dataSubjectRequestNextStatuses,
  grievanceNextStatuses,
  privacyStatusLabel,
  privacyStatusSeverity,
  statusRequiresResolution,
} from './privacy.model.js';

describe('privacy lifecycle helpers', () => {
  it('mirrors the backend data-subject-request lifecycle and terminal immutability', () => {
    expect(DATA_SUBJECT_REQUEST_TRANSITIONS.Open).toEqual([
      'InProgress',
      'Completed',
      'Rejected',
    ]);
    expect(DATA_SUBJECT_REQUEST_TRANSITIONS.InProgress).toEqual([
      'Completed',
      'Rejected',
    ]);
    expect(DATA_SUBJECT_REQUEST_TRANSITIONS.Completed).toEqual([]);
    expect(DATA_SUBJECT_REQUEST_TRANSITIONS.Rejected).toEqual([]);
    expect(dataSubjectRequestNextStatuses('Open')).toEqual([
      'InProgress',
      'Completed',
      'Rejected',
    ]);
    expect(dataSubjectRequestNextStatuses('Completed')).toEqual([]);
  });

  it('mirrors the backend grievance lifecycle and terminal immutability', () => {
    expect(GRIEVANCE_TRANSITIONS.Open).toEqual([
      'InProgress',
      'Resolved',
      'Rejected',
    ]);
    expect(GRIEVANCE_TRANSITIONS.InProgress).toEqual(['Resolved', 'Rejected']);
    expect(GRIEVANCE_TRANSITIONS.Resolved).toEqual([]);
    expect(GRIEVANCE_TRANSITIONS.Rejected).toEqual([]);
    expect(grievanceNextStatuses('InProgress')).toEqual([
      'Resolved',
      'Rejected',
    ]);
    expect(grievanceNextStatuses('Rejected')).toEqual([]);
  });

  it('requires a resolution only for terminal statuses', () => {
    expect(statusRequiresResolution('Open')).toBe(false);
    expect(statusRequiresResolution('InProgress')).toBe(false);
    expect(statusRequiresResolution('Completed')).toBe(true);
    expect(statusRequiresResolution('Resolved')).toBe(true);
    expect(statusRequiresResolution('Rejected')).toBe(true);
  });

  it('maps statuses to display labels and severities', () => {
    expect(privacyStatusLabel('InProgress')).toBe('In Progress');
    expect(privacyStatusLabel('Open')).toBe('Open');
    expect(privacyStatusSeverity('Open')).toBe('warn');
    expect(privacyStatusSeverity('InProgress')).toBe('info');
    expect(privacyStatusSeverity('Completed')).toBe('success');
    expect(privacyStatusSeverity('Resolved')).toBe('success');
    expect(privacyStatusSeverity('Rejected')).toBe('danger');
    expect(privacyStatusSeverity('Unknown')).toBe('secondary');
  });

  it('exposes status and type filter options', () => {
    expect(DATA_SUBJECT_REQUEST_TYPE_OPTIONS.map((o) => o.value)).toEqual([
      'Access',
      'Correction',
    ]);
    expect(DATA_SUBJECT_REQUEST_STATUS_OPTIONS.map((o) => o.label)).toEqual([
      'Open',
      'In Progress',
      'Completed',
      'Rejected',
    ]);
    expect(GRIEVANCE_STATUS_OPTIONS.map((o) => o.label)).toEqual([
      'Open',
      'In Progress',
      'Resolved',
      'Rejected',
    ]);
  });
});
