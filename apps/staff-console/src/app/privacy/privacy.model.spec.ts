import {
  BREACH_CONTACT_ROLES,
  DATA_SUBJECT_REQUEST_STATUS_OPTIONS,
  DATA_SUBJECT_REQUEST_TRANSITIONS,
  DATA_SUBJECT_REQUEST_TYPE_OPTIONS,
  GRIEVANCE_STATUS_OPTIONS,
  GRIEVANCE_TRANSITIONS,
  MAX_RETENTION_DAYS,
  RETENTION_CATEGORIES,
  breachContactRoleLabel,
  dataSubjectRequestNextStatuses,
  grievanceNextStatuses,
  prepareBreachContactPayload,
  prepareRetentionPolicyPayload,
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

describe('retention policy helpers', () => {
  it('matches the backend category set and duration bound', () => {
    expect(RETENTION_CATEGORIES).toEqual([
      'Patients',
      'Clinical',
      'Billing',
      'Lab',
      'Radiology',
    ]);
    expect(MAX_RETENTION_DAYS).toBe(36500);
  });

  it('normalizes an enabled policy with trimmed notes', () => {
    expect(
      prepareRetentionPolicyPayload({
        enabled: true,
        retentionDays: 365,
        notes: '  Internal policy basis  ',
      }),
    ).toEqual({
      dto: {
        enabled: true,
        retentionDays: 365,
        notes: 'Internal policy basis',
      },
      error: null,
    });
  });

  it('allows a disabled policy with blank notes and an optional duration', () => {
    expect(
      prepareRetentionPolicyPayload({
        enabled: false,
        retentionDays: null,
        notes: '   ',
      }),
    ).toEqual({
      dto: { enabled: false, retentionDays: null, notes: null },
      error: null,
    });
    expect(
      prepareRetentionPolicyPayload({
        enabled: false,
        retentionDays: 90,
        notes: '',
      }),
    ).toEqual({
      dto: { enabled: false, retentionDays: 90, notes: null },
      error: null,
    });
  });

  it('requires retentionDays when enabling and enforces the 1-36500 integer bound', () => {
    expect(
      prepareRetentionPolicyPayload({
        enabled: true,
        retentionDays: null,
        notes: '',
      }).error,
    ).toContain('Retention days is required');
    expect(
      prepareRetentionPolicyPayload({
        enabled: true,
        retentionDays: 0,
        notes: '',
      }).error,
    ).toContain('between 1 and 36500');
    expect(
      prepareRetentionPolicyPayload({
        enabled: true,
        retentionDays: 36501,
        notes: '',
      }).error,
    ).toContain('between 1 and 36500');
    expect(
      prepareRetentionPolicyPayload({
        enabled: true,
        retentionDays: 1.5,
        notes: '',
      }).error,
    ).toContain('between 1 and 36500');
    expect(
      prepareRetentionPolicyPayload({
        enabled: false,
        retentionDays: 36500,
        notes: '',
      }).dto,
    ).toEqual({ enabled: false, retentionDays: 36500, notes: null });
  });

  it('rejects notes longer than 500 characters', () => {
    expect(
      prepareRetentionPolicyPayload({
        enabled: false,
        retentionDays: null,
        notes: 'x'.repeat(501),
      }).error,
    ).toContain('500');
  });
});

describe('breach contact helpers', () => {
  it('matches the three backend roles and their display labels', () => {
    expect(BREACH_CONTACT_ROLES).toEqual(['IncidentCommander', 'DPO', 'Legal']);
    expect(breachContactRoleLabel('IncidentCommander')).toBe(
      'Incident Commander',
    );
    expect(breachContactRoleLabel('DPO')).toBe('Data Protection Officer (DPO)');
    expect(breachContactRoleLabel('Legal')).toBe('Legal');
  });

  it('trims name/email/phone and sends null for blank channels', () => {
    expect(
      prepareBreachContactPayload({
        name: '  Priya Sharma ',
        email: '  dpo@hospital.example ',
        phone: ' +91 98765 43210 ',
      }),
    ).toEqual({
      dto: {
        name: 'Priya Sharma',
        email: 'dpo@hospital.example',
        phone: '+91 98765 43210',
      },
      error: null,
    });
    expect(
      prepareBreachContactPayload({
        name: 'Ravi Nair',
        email: '   ',
        phone: '+91 98765 43210',
      }),
    ).toEqual({
      dto: { name: 'Ravi Nair', email: null, phone: '+91 98765 43210' },
      error: null,
    });
  });

  it('requires a name and at least one of email or phone', () => {
    expect(
      prepareBreachContactPayload({ name: '   ', email: 'a@b.co', phone: '' })
        .error,
    ).toContain('Contact name is required');
    expect(
      prepareBreachContactPayload({
        name: 'Priya',
        email: '  ',
        phone: '',
      }).error,
    ).toContain('at least one of email or phone');
  });

  it('validates email and phone formats and length limits', () => {
    expect(
      prepareBreachContactPayload({
        name: 'Priya',
        email: 'not-an-email',
        phone: '',
      }).error,
    ).toContain('valid email');
    expect(
      prepareBreachContactPayload({
        name: 'Priya',
        email: '',
        phone: '1234',
      }).error,
    ).toContain('Phone must be');
    expect(
      prepareBreachContactPayload({
        name: 'Priya',
        email: '',
        phone: 'abcde12345',
      }).error,
    ).toContain('Phone must be');
    expect(
      prepareBreachContactPayload({
        name: 'x'.repeat(151),
        email: 'a@b.co',
        phone: '',
      }).error,
    ).toContain('150');
  });
});
