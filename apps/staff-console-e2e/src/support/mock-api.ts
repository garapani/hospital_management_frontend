import { Page, Route } from '@playwright/test';

export interface FakeJwtClaims {
  sub: string;
  hospitalId: string;
  roles: string[];
  permissions: string[];
  displayName?: string;
}

function toBase64Url(value: string): string {
  return Buffer.from(value, 'utf8')
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

/** Builds a syntactically valid, unexpired unsigned JWT for frontend E2E route mocking. */
export function buildFakeJwt(claims: FakeJwtClaims): string {
  const now = Math.floor(Date.now() / 1000);
  const header = toBase64Url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = toBase64Url(
    JSON.stringify({
      ...claims,
      type: 'access',
      iat: now,
      exp: now + 3600,
    }),
  );
  return `${header}.${payload}.e2e-signature`;
}

function json(route: Route, body: unknown, status = 200): Promise<void> {
  return route.fulfill({
    status,
    contentType: 'application/json',
    body: JSON.stringify(body),
  });
}

export const TENANT_ADMIN_CLAIMS: FakeJwtClaims = {
  sub: 'user-tenant-1',
  hospitalId: 'demo',
  roles: ['Hospital Admin'],
  permissions: [
    'patients.read',
    'patients.write',
    'appointments.read',
    'appointments.write',
    'billing.read',
    'billing.manage',
    'reporting.read',
    'fixed-asset.read',
    'fixed-asset.manage',
    'notification.read',
    'identity.accounts.manage',
  ],
  displayName: 'Demo Admin',
};

export const PLATFORM_ADMIN_CLAIMS: FakeJwtClaims = {
  sub: 'user-platform-1',
  hospitalId: 'platform',
  roles: ['Super Admin'],
  permissions: ['system-admin.tenants.manage', 'audit.read'],
  displayName: 'Platform Admin',
};

/** Installs safe, read-only/mocked API routes for tenant critical-path journeys. */
export async function setupTenantApiMocks(page: Page): Promise<void> {
  const accessToken = buildFakeJwt(TENANT_ADMIN_CLAIMS);
  const refreshToken = 'e2e-refresh-token-tenant';

  await page.route('**/api/**', async (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname;
    const method = route.request().method();

    if (path.endsWith('/auth/login') && method === 'POST') {
      return json(route, { accessToken, refreshToken });
    }
    if (path.endsWith('/auth/refresh') && method === 'POST') {
      return json(route, { accessToken, refreshToken });
    }
    if (path.includes('/branding')) {
      return json(route, { displayName: 'Vaidya Demo', logoUrl: null });
    }
    if (path.includes('/notifications/unread-count')) {
      return json(route, { count: 0 });
    }
    if (path.includes('/notifications')) {
      return json(route, { data: [], meta: { total: 0, page: 1, limit: 20, totalPages: 0 } });
    }
    if (path.includes('/directory/resolve')) {
      return json(route, { patients: {}, doctors: {}, departments: {}, accounts: {} });
    }
    if (path.match(/\/patients\/pat-1$/) && method === 'GET') {
      return json(route, {
        id: 'pat-1',
        patientNo: 'PAT-0001',
        firstName: 'Asha',
        lastName: 'Rao',
        dateOfBirth: '1990-05-12',
        gender: 'Female',
        phone: '9876543210',
        email: 'asha.rao@example.com',
        address: '12 MG Road',
        bloodGroup: 'O+',
        createdAt: '2026-08-01T10:00:00.000Z',
        updatedAt: '2026-08-01T10:00:00.000Z',
      });
    }
    if (path.endsWith('/patients') && method === 'GET') {
      return json(route, {
        data: [
          {
            id: 'pat-1',
            patientNo: 'PAT-0001',
            firstName: 'Asha',
            lastName: 'Rao',
            dateOfBirth: '1990-05-12',
            gender: 'Female',
            phone: '9876543210',
            email: 'asha.rao@example.com',
            createdAt: '2026-08-01T10:00:00.000Z',
            updatedAt: '2026-08-01T10:00:00.000Z',
          },
        ],
        meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
      });
    }
    if (path.includes('/appointments/doctors/') && path.endsWith('/schedule')) {
      return json(route, {
        available: true,
        bookedSlots: ['10:00'],
        totalSlots: 12,
      });
    }
    if (path.includes('/appointments/departments/') && path.endsWith('/schedule')) {
      return json(route, {
        maxCapacity: 20,
        currentBookings: 4,
        available: true,
      });
    }
    if (path.endsWith('/appointments') && method === 'GET') {
      return json(route, {
        data: [
          {
            id: 'appt-1',
            patientId: 'pat-1',
            doctorId: 'doc-1',
            departmentId: 'dept-1',
            scheduledAt: '2026-08-10T10:00:00.000Z',
            status: 'Scheduled',
            reason: 'Routine checkup',
            createdAt: '2026-08-01T10:00:00.000Z',
            updatedAt: '2026-08-01T10:00:00.000Z',
          },
        ],
        meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
      });
    }
    if (path.endsWith('/billing/invoices') && method === 'GET') {
      return json(route, {
        data: [
          {
            id: 'inv-1',
            patientId: 'pat-1',
            invoiceNumber: 42,
            financialYear: '2026-27',
            subtotal: 1200,
            discountAmount: 0,
            taxableAmount: 1200,
            taxAmount: 0,
            totalAmount: 1200,
            paidAmount: 400,
            status: 'PartiallyPaid',
            notes: null,
            createdBy: 'user-tenant-1',
            createdAt: '2026-08-05T09:00:00.000Z',
            updatedAt: '2026-08-05T09:30:00.000Z',
          },
        ],
        meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
      });
    }
    if (path.endsWith('/billing/deposits') && method === 'GET') {
      return json(route, {
        data: [
          {
            id: 'dep-1',
            patientId: 'pat-1',
            amount: 2000,
            balance: 1500,
            receivedBy: 'user-tenant-1',
            receivedAt: '2026-08-04T09:00:00.000Z',
            notes: 'OPD advance',
            refundedBy: null,
            refundedAt: null,
          },
        ],
        meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
      });
    }
    if (path.includes('/master-data/departments')) {
      return json(route, [{ id: 'dept-1', name: 'General Medicine' }]);
    }
    if (path.includes('/doctors') || path.includes('/accounts')) {
      return json(route, { data: [], meta: { total: 0, page: 1, limit: 20, totalPages: 0 } });
    }
    if (path.includes('/reporting')) {
      return json(route, {});
    }

    return json(route, { data: [], meta: { total: 0, page: 1, limit: 20, totalPages: 0 } });
  });
}

/** Installs safe, mocked API routes for platform admin tenant/subscription journeys. */
export async function setupPlatformApiMocks(page: Page): Promise<void> {
  const accessToken = buildFakeJwt(PLATFORM_ADMIN_CLAIMS);
  const refreshToken = 'e2e-refresh-token-platform';

  await page.route('**/api/**', async (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname;
    const method = route.request().method();

    if (path.endsWith('/auth/login') && method === 'POST') {
      return json(route, { accessToken, refreshToken });
    }
    if (path.endsWith('/auth/refresh') && method === 'POST') {
      return json(route, { accessToken, refreshToken });
    }
    if (path.includes('/branding')) {
      return json(route, { displayName: 'Vaidya Platform', logoUrl: null });
    }
    if (path.endsWith('/tenants') && method === 'GET') {
      return json(route, {
        data: [
          {
            hospitalId: 'city_hospital',
            hospitalName: 'City Hospital',
            packageCode: 'standard',
            status: 'Active',
            createdAt: '2026-07-01T00:00:00.000Z',
          },
        ],
        meta: { total: 1, page: 1, limit: 100, totalPages: 1 },
      });
    }
    if (path.endsWith('/platform/billing/subscriptions') && method === 'GET') {
      return json(route, {
        data: [
          {
            id: 'sub-1',
            tenantId: 'city_hospital',
            packageCode: 'standard',
            billingCycle: 'monthly',
            pricePerCycle: 15000,
            status: 'active',
            currentPeriodStart: '2026-08-01T00:00:00.000Z',
            currentPeriodEnd: '2026-09-01T00:00:00.000Z',
            createdAt: '2026-08-01T00:00:00.000Z',
          },
        ],
        meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
      });
    }
    if (path.endsWith('/packages') && method === 'GET') {
      return json(route, [
        { code: 'basic', name: 'Basic', description: null, modules: [], createdAt: '' },
        { code: 'standard', name: 'Standard', description: null, modules: [], createdAt: '' },
      ]);
    }

    return json(route, { data: [], meta: { total: 0, page: 1, limit: 20, totalPages: 0 } });
  });
}

export async function loginViaUi(page: Page, username = 'demo.admin', password = 'Password123!'): Promise<void> {
  await page.goto('/login');
  await page.locator('#username').fill(username);
  await page.locator('#password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
}
