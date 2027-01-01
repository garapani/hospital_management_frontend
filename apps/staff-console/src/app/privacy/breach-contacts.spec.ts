import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { MessageService } from 'primeng/api';
import { ApiError } from '@org/api-client';
import { AuthService } from '@org/auth';
import { BreachContacts } from './breach-contacts.js';
import { PrivacyApiService } from './privacy-api.service.js';
import { BreachContact, BreachContactRole } from './privacy.model.js';

function unconfigured(role: BreachContactRole): BreachContact {
  return {
    id: null,
    role,
    configured: false,
    name: null,
    email: null,
    phone: null,
    updatedBy: null,
    updatedAt: null,
  };
}

const dpoContact: BreachContact = {
  id: 'contact-dpo',
  role: 'DPO',
  configured: true,
  name: 'Priya Sharma',
  email: 'dpo@hospital.example',
  phone: '+91 98765 43210',
  updatedBy: 'account-1',
  updatedAt: '2027-01-01T10:00:00.000Z',
};

const baseContacts: BreachContact[] = [
  unconfigured('IncidentCommander'),
  dpoContact,
  unconfigured('Legal'),
];

describe('BreachContacts', () => {
  function setup(
    options: {
      canManage?: boolean;
      contacts?: BreachContact[];
      apiOverrides?: Partial<PrivacyApiService>;
    } = {},
  ) {
    const canManage = options.canManage ?? true;
    const api = {
      listBreachContacts: jest
        .fn()
        .mockReturnValue(of({ contacts: options.contacts ?? baseContacts })),
      upsertBreachContact: jest.fn().mockReturnValue(of(baseContacts[0])),
      ...options.apiOverrides,
    } as unknown as PrivacyApiService;
    const messageService = { add: jest.fn() } as unknown as MessageService;
    const auth = {
      hasPermission: (permission: string) =>
        permission === 'privacy.manage' ? canManage : false,
    } as unknown as AuthService;

    TestBed.configureTestingModule({
      imports: [BreachContacts],
      providers: [
        { provide: PrivacyApiService, useValue: api },
        { provide: MessageService, useValue: messageService },
        { provide: AuthService, useValue: auth },
      ],
    });

    const fixture = TestBed.createComponent(BreachContacts);
    return { fixture, api, messageService };
  }

  it('loads the three fixed breach contact roles on init', async () => {
    const { fixture, api } = setup();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(api.listBreachContacts).toHaveBeenCalled();
    expect(fixture.componentInstance.contacts()).toEqual(baseContacts);
    expect(fixture.componentInstance.canManage).toBe(true);
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Incident Commander');
    expect(text).toContain('Data Protection Officer (DPO)');
    expect(text).toContain('Legal');
    expect(text).toContain('Configured');
    expect(text).toContain('Not configured');
  });

  it('is read-only for privacy.read users: no edit controls', async () => {
    const { fixture } = setup({ canManage: false });
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(fixture.componentInstance.canManage).toBe(false);
    expect(text).toContain('Breach Contacts');
    expect(text).toContain('Priya Sharma');
    expect(text).not.toContain('Edit');
  });

  it('opens prefilled for a configured role and sends trimmed values with blank channels as null', async () => {
    const updated: BreachContact = {
      ...unconfigured('DPO'),
      id: 'contact-dpo',
      configured: true,
      name: 'Ravi Nair',
      email: 'ravi@hospital.example',
      phone: null,
      updatedBy: 'account-2',
      updatedAt: '2027-01-03T10:00:00.000Z',
    };
    const { fixture, api, messageService } = setup({
      apiOverrides: {
        upsertBreachContact: jest.fn().mockReturnValue(of(updated)),
      },
    });
    fixture.detectChanges();
    await fixture.whenStable();

    fixture.componentInstance.openEdit(dpoContact);
    expect(fixture.componentInstance.showEditModal()).toBe(true);
    expect(fixture.componentInstance.editingRole()).toBe('DPO');
    expect(fixture.componentInstance.editForm()).toEqual({
      name: 'Priya Sharma',
      email: 'dpo@hospital.example',
      phone: '+91 98765 43210',
    });

    fixture.componentInstance.editForm.set({
      name: '  Ravi Nair ',
      email: '  ravi@hospital.example ',
      phone: '   ',
    });
    fixture.componentInstance.submitEdit();
    await fixture.whenStable();

    expect(api.upsertBreachContact).toHaveBeenCalledWith('DPO', {
      name: 'Ravi Nair',
      email: 'ravi@hospital.example',
      phone: null,
    });
    expect(
      fixture.componentInstance
        .contacts()
        .find((contact) => contact.role === 'DPO'),
    ).toEqual(updated);
    expect(fixture.componentInstance.showEditModal()).toBe(false);
    expect(messageService.add).toHaveBeenCalledWith(
      expect.objectContaining({
        severity: 'success',
        summary: 'Breach contact saved',
      }),
    );
  });

  it('prefills an unconfigured role with empty fields', async () => {
    const { fixture } = setup();
    fixture.detectChanges();
    await fixture.whenStable();

    fixture.componentInstance.openEdit(baseContacts[0]);

    expect(fixture.componentInstance.editingRole()).toBe('IncidentCommander');
    expect(fixture.componentInstance.editForm()).toEqual({
      name: '',
      email: '',
      phone: '',
    });
  });

  it('keeps the previous phone when updating only the email and sends trimmed input', async () => {
    const updated: BreachContact = {
      ...dpoContact,
      email: 'new-dpo@hospital.example',
    };
    const { fixture, api } = setup({
      apiOverrides: {
        upsertBreachContact: jest.fn().mockReturnValue(of(updated)),
      },
    });
    fixture.detectChanges();
    await fixture.whenStable();

    fixture.componentInstance.openEdit(dpoContact);
    fixture.componentInstance.editForm.set({
      ...fixture.componentInstance.editForm(),
      email: '  new-dpo@hospital.example  ',
    });
    fixture.componentInstance.submitEdit();
    await fixture.whenStable();

    expect(api.upsertBreachContact).toHaveBeenCalledWith('DPO', {
      name: 'Priya Sharma',
      email: 'new-dpo@hospital.example',
      phone: '+91 98765 43210',
    });
  });

  it('validates name, at least one channel, email, and phone before PUT', async () => {
    const { fixture, api } = setup();
    fixture.detectChanges();
    await fixture.whenStable();

    fixture.componentInstance.openEdit(baseContacts[0]);

    fixture.componentInstance.editForm.set({
      name: '   ',
      email: 'a@b.co',
      phone: '',
    });
    fixture.componentInstance.submitEdit();
    expect(fixture.componentInstance.editError()).toContain(
      'Contact name is required',
    );

    fixture.componentInstance.editForm.set({
      name: 'Priya',
      email: '  ',
      phone: '',
    });
    fixture.componentInstance.submitEdit();
    expect(fixture.componentInstance.editError()).toContain(
      'at least one of email or phone',
    );

    fixture.componentInstance.editForm.set({
      name: 'Priya',
      email: 'not-an-email',
      phone: '',
    });
    fixture.componentInstance.submitEdit();
    expect(fixture.componentInstance.editError()).toContain('valid email');

    fixture.componentInstance.editForm.set({
      name: 'Priya',
      email: '',
      phone: '1234',
    });
    fixture.componentInstance.submitEdit();
    expect(fixture.componentInstance.editError()).toContain('Phone must be');

    expect(api.upsertBreachContact).not.toHaveBeenCalled();
    expect(fixture.componentInstance.showEditModal()).toBe(true);
  });

  it('shows the backend error and keeps the modal open when saving fails', async () => {
    const { fixture } = setup({
      apiOverrides: {
        upsertBreachContact: jest.fn().mockReturnValue(
          throwError(
            () =>
              ({
                status: 400,
                message: 'At least one of email or phone is required',
              }) as ApiError,
          ),
        ),
      },
    });
    fixture.detectChanges();
    await fixture.whenStable();

    fixture.componentInstance.openEdit(baseContacts[0]);
    fixture.componentInstance.editForm.set({
      name: 'Ravi Nair',
      email: 'ravi@hospital.example',
      phone: '',
    });
    fixture.componentInstance.submitEdit();
    await fixture.whenStable();

    expect(fixture.componentInstance.editSaving()).toBe(false);
    expect(fixture.componentInstance.editError()).toBe(
      'At least one of email or phone is required',
    );
    expect(fixture.componentInstance.showEditModal()).toBe(true);
  });

  it('resets loading and toasts when loading contacts fails', async () => {
    const { fixture, messageService } = setup({
      apiOverrides: {
        listBreachContacts: jest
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
