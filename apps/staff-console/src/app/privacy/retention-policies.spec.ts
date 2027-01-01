import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { MessageService } from 'primeng/api';
import { ApiError } from '@org/api-client';
import { AuthService } from '@org/auth';
import { RetentionPolicies } from './retention-policies.js';
import { PrivacyApiService } from './privacy-api.service.js';
import {
  RetentionCategory,
  RetentionEvaluationResponse,
  RetentionPolicy,
} from './privacy.model.js';

function unconfigured(category: RetentionCategory): RetentionPolicy {
  return {
    id: null,
    category,
    configured: false,
    enabled: false,
    retentionDays: null,
    notes: null,
    updatedBy: null,
    updatedAt: null,
  };
}

const clinicalPolicy: RetentionPolicy = {
  id: 'policy-clinical',
  category: 'Clinical',
  configured: true,
  enabled: true,
  retentionDays: 365,
  notes: 'Internal retention basis',
  updatedBy: 'account-1',
  updatedAt: '2027-01-01T10:00:00.000Z',
};

const basePolicies: RetentionPolicy[] = [
  unconfigured('Patients'),
  clinicalPolicy,
  unconfigured('Billing'),
  unconfigured('Lab'),
  unconfigured('Radiology'),
];

const evaluationResult: RetentionEvaluationResponse = {
  dryRun: true,
  deletionsPerformed: 0,
  evaluatedAt: '2027-01-02T10:00:00.000Z',
  policies: [
    {
      category: 'Patients',
      configured: false,
      enabled: false,
      retentionDays: null,
      cutoff: null,
      evaluated: false,
      candidateCount: 0,
      tables: [],
      flaggedCandidates: [],
      candidatesTruncated: false,
      auditRecordId: null,
    },
    {
      category: 'Clinical',
      configured: true,
      enabled: true,
      retentionDays: 365,
      cutoff: '2026-01-02T10:00:00.000Z',
      evaluated: true,
      candidateCount: 3,
      tables: [
        { table: 'clinical_notes', candidateCount: 2 },
        { table: 'vitals', candidateCount: 1 },
      ],
      flaggedCandidates: [
        { table: 'clinical_notes', id: 'note-1' },
        { table: 'vitals', id: 'vital-1' },
      ],
      candidatesTruncated: true,
      auditRecordId: 'audit-1',
    },
  ],
};

describe('RetentionPolicies', () => {
  function setup(
    options: {
      canManage?: boolean;
      policies?: RetentionPolicy[];
      apiOverrides?: Partial<PrivacyApiService>;
    } = {},
  ) {
    const canManage = options.canManage ?? true;
    const api = {
      listRetentionPolicies: jest
        .fn()
        .mockReturnValue(of({ categories: options.policies ?? basePolicies })),
      upsertRetentionPolicy: jest.fn().mockReturnValue(of(basePolicies[0])),
      evaluateRetentionPolicies: jest
        .fn()
        .mockReturnValue(of(evaluationResult)),
      ...options.apiOverrides,
    } as unknown as PrivacyApiService;
    const messageService = { add: jest.fn() } as unknown as MessageService;
    const auth = {
      hasPermission: (permission: string) =>
        permission === 'privacy.manage' ? canManage : false,
    } as unknown as AuthService;

    TestBed.configureTestingModule({
      imports: [RetentionPolicies],
      providers: [
        { provide: PrivacyApiService, useValue: api },
        { provide: MessageService, useValue: messageService },
        { provide: AuthService, useValue: auth },
      ],
    });

    const fixture = TestBed.createComponent(RetentionPolicies);
    return { fixture, api, messageService };
  }

  it('loads all retention categories on init and maps policy status display', async () => {
    const { fixture, api } = setup();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(api.listRetentionPolicies).toHaveBeenCalled();
    expect(fixture.componentInstance.policies()).toEqual(basePolicies);
    expect(fixture.componentInstance.canManage).toBe(true);
    expect(fixture.componentInstance.policyStatusLabel(basePolicies[0])).toBe(
      'Not configured',
    );
    expect(fixture.componentInstance.policyStatusLabel(clinicalPolicy)).toBe(
      'Enabled',
    );
    expect(
      fixture.componentInstance.policyStatusLabel({
        ...clinicalPolicy,
        enabled: false,
      }),
    ).toBe('Disabled');
    expect(fixture.componentInstance.policyStatusSeverity(clinicalPolicy)).toBe(
      'success',
    );
    expect(
      fixture.componentInstance.policyStatusSeverity({
        ...clinicalPolicy,
        configured: false,
      }),
    ).toBe('info');
  });

  it('is read-only for privacy.read users: no edit or evaluation controls', async () => {
    const { fixture } = setup({ canManage: false });
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(fixture.componentInstance.canManage).toBe(false);
    expect(text).toContain('Retention Policies');
    expect(text).toContain('Not configured');
    expect(text).not.toContain('Run Dry-Run Evaluation');
    expect(text).not.toContain('Edit');
  });

  it('opens the edit modal prefilled and saves a normalized enabled policy', async () => {
    const updated: RetentionPolicy = {
      ...unconfigured('Patients'),
      id: 'policy-patients',
      configured: true,
      enabled: true,
      retentionDays: 730,
      notes: 'Tenant legal basis',
      updatedBy: 'account-2',
      updatedAt: '2027-01-03T10:00:00.000Z',
    };
    const { fixture, api, messageService } = setup({
      apiOverrides: {
        upsertRetentionPolicy: jest.fn().mockReturnValue(of(updated)),
      },
    });
    fixture.detectChanges();
    await fixture.whenStable();

    fixture.componentInstance.openEdit(basePolicies[0]);
    expect(fixture.componentInstance.showEditModal()).toBe(true);
    expect(fixture.componentInstance.editingCategory()).toBe('Patients');
    expect(fixture.componentInstance.editForm()).toEqual({
      enabled: false,
      retentionDays: null,
      notes: '',
    });

    fixture.componentInstance.editForm.set({
      enabled: true,
      retentionDays: 730,
      notes: '  Tenant legal basis  ',
    });
    fixture.componentInstance.submitEdit();
    await fixture.whenStable();

    expect(api.upsertRetentionPolicy).toHaveBeenCalledWith('Patients', {
      enabled: true,
      retentionDays: 730,
      notes: 'Tenant legal basis',
    });
    expect(
      fixture.componentInstance
        .policies()
        .find((policy) => policy.category === 'Patients'),
    ).toEqual(updated);
    expect(fixture.componentInstance.showEditModal()).toBe(false);
    expect(messageService.add).toHaveBeenCalledWith(
      expect.objectContaining({
        severity: 'success',
        summary: 'Retention policy saved',
      }),
    );
  });

  it('validates required duration when enabling and the 1-36500 bound before PUT', async () => {
    const { fixture, api } = setup();
    fixture.detectChanges();
    await fixture.whenStable();

    fixture.componentInstance.openEdit(basePolicies[0]);
    fixture.componentInstance.editForm.set({
      enabled: true,
      retentionDays: null,
      notes: '',
    });
    fixture.componentInstance.submitEdit();
    expect(fixture.componentInstance.editError()).toContain(
      'Retention days is required',
    );
    expect(api.upsertRetentionPolicy).not.toHaveBeenCalled();

    fixture.componentInstance.editForm.set({
      enabled: true,
      retentionDays: 36501,
      notes: '',
    });
    fixture.componentInstance.submitEdit();
    expect(fixture.componentInstance.editError()).toContain(
      'between 1 and 36500',
    );
    expect(api.upsertRetentionPolicy).not.toHaveBeenCalled();
    expect(fixture.componentInstance.showEditModal()).toBe(true);
  });

  it('normalizes a disabled policy with blank notes to null values', async () => {
    const updated: RetentionPolicy = {
      ...unconfigured('Patients'),
      id: 'policy-patients',
      configured: true,
    };
    const { fixture, api } = setup({
      apiOverrides: {
        upsertRetentionPolicy: jest.fn().mockReturnValue(of(updated)),
      },
    });
    fixture.detectChanges();
    await fixture.whenStable();

    fixture.componentInstance.openEdit(unconfigured('Patients'));
    fixture.componentInstance.editForm.set({
      enabled: false,
      retentionDays: null,
      notes: '   ',
    });
    fixture.componentInstance.submitEdit();
    await fixture.whenStable();

    expect(api.upsertRetentionPolicy).toHaveBeenCalledWith('Patients', {
      enabled: false,
      retentionDays: null,
      notes: null,
    });
  });

  it('sends the complete current row when toggling an existing policy off', async () => {
    const updated: RetentionPolicy = { ...clinicalPolicy, enabled: false };
    const { fixture, api } = setup({
      apiOverrides: {
        upsertRetentionPolicy: jest.fn().mockReturnValue(of(updated)),
      },
    });
    fixture.detectChanges();
    await fixture.whenStable();

    fixture.componentInstance.openEdit(clinicalPolicy);
    expect(fixture.componentInstance.editForm()).toEqual({
      enabled: true,
      retentionDays: 365,
      notes: 'Internal retention basis',
    });
    fixture.componentInstance.editForm.set({
      ...fixture.componentInstance.editForm(),
      enabled: false,
    });
    fixture.componentInstance.submitEdit();
    await fixture.whenStable();

    expect(api.upsertRetentionPolicy).toHaveBeenCalledWith('Clinical', {
      enabled: false,
      retentionDays: 365,
      notes: 'Internal retention basis',
    });
  });

  it('shows the backend error and keeps the modal open when saving fails', async () => {
    const { fixture } = setup({
      apiOverrides: {
        upsertRetentionPolicy: jest.fn().mockReturnValue(
          throwError(
            () =>
              ({
                status: 400,
                message: 'retentionDays must be an integer between 1 and 36500',
              }) as ApiError,
          ),
        ),
      },
    });
    fixture.detectChanges();
    await fixture.whenStable();

    fixture.componentInstance.openEdit(clinicalPolicy);
    fixture.componentInstance.submitEdit();
    await fixture.whenStable();

    expect(fixture.componentInstance.editSaving()).toBe(false);
    expect(fixture.componentInstance.editError()).toBe(
      'retentionDays must be an integer between 1 and 36500',
    );
    expect(fixture.componentInstance.showEditModal()).toBe(true);
  });

  it('runs the dry-run evaluation and renders counts, cutoff, and flagged sample', async () => {
    const { fixture, api, messageService } = setup();
    fixture.detectChanges();
    await fixture.whenStable();

    fixture.componentInstance.evaluate();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(api.evaluateRetentionPolicies).toHaveBeenCalled();
    expect(fixture.componentInstance.evaluation()).toEqual(evaluationResult);
    expect(fixture.componentInstance.evaluationError()).toBeNull();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Dry run — no records deleted');
    expect(text).toContain('Deletions performed: 0');
    expect(text).toContain('clinical_notes: 2');
    expect(text).toContain('clinical_notes · note-1');
    expect(text).toContain('Showing 2 of 3 candidates.');
    expect(text).toContain('audit-1');
    expect(messageService.add).toHaveBeenCalledWith(
      expect.objectContaining({
        severity: 'success',
        summary: 'Dry-run evaluation complete',
      }),
    );
  });

  it('surfaces an evaluation error without producing results', async () => {
    const { fixture } = setup({
      apiOverrides: {
        evaluateRetentionPolicies: jest
          .fn()
          .mockReturnValue(
            throwError(
              () => ({ status: 500, message: 'Evaluation failed' }) as ApiError,
            ),
          ),
      },
    });
    fixture.detectChanges();
    await fixture.whenStable();

    fixture.componentInstance.evaluate();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.componentInstance.evaluating()).toBe(false);
    expect(fixture.componentInstance.evaluation()).toBeNull();
    expect(fixture.componentInstance.evaluationError()).toBe(
      'Evaluation failed',
    );
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Evaluation failed');
  });

  it('resets loading and toasts when loading policies fails', async () => {
    const { fixture, messageService } = setup({
      apiOverrides: {
        listRetentionPolicies: jest
          .fn()
          .mockReturnValue(throwError(() => new Error('network'))),
      },
    });
    fixture.detectChanges();
    await fixture.whenStable();

    expect(fixture.componentInstance.loading()).toBe(false);
    expect(messageService.add).toHaveBeenCalledWith(
      expect.objectContaining({ severity: 'error' }),
    );
  });
});
