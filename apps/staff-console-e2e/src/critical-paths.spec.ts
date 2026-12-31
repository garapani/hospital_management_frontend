import { expect, test } from '@playwright/test';
import {
  loginViaUi,
  setupPlatformApiMocks,
  setupTenantApiMocks,
} from './support/mock-api';

test.describe('Critical-path staff console journeys', () => {
  test('renders login form and disables submit until credentials are entered', async ({ page }) => {
    await setupTenantApiMocks(page);
    await page.goto('/login');

    await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
    const submit = page.getByRole('button', { name: 'Sign in' });
    await expect(submit).toBeDisabled();

    await page.locator('#username').fill('demo.admin');
    await page.locator('#password').fill('Password123!');
    await expect(submit).toBeEnabled();
  });

  test('logs in and loads the tenant dashboard', async ({ page }) => {
    await setupTenantApiMocks(page);
    await loginViaUi(page);

    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.locator('header, h1').first()).toBeVisible();
  });

  test('navigates patients list and opens a patient detail page', async ({ page }) => {
    await setupTenantApiMocks(page);
    await loginViaUi(page);
    await expect(page).toHaveURL(/\/dashboard$/);

    await page.goto('/clinical/patients');
    await expect(page.getByText('PAT-0001')).toBeVisible();
    await expect(page.getByText('Asha Rao')).toBeVisible();

    await page.goto('/clinical/patients/pat-1');
    await expect(page).toHaveURL(/\/clinical\/patients\/pat-1$/);
    await expect(page.getByText('PAT-0001')).toBeVisible();
  });

  test('loads appointments list and opens the schedule availability modal', async ({ page }) => {
    await setupTenantApiMocks(page);
    await loginViaUi(page);
    await expect(page).toHaveURL(/\/dashboard$/);

    await page.goto('/clinical/appointments');
    await expect(page.getByText('Scheduled')).toBeVisible();

    await page.getByRole('button', { name: /Schedule/i }).click();
    await expect(page.getByText('Schedule Availability')).toBeVisible();
  });

  test('loads billing invoices list and switches to the deposits tab', async ({ page }) => {
    await setupTenantApiMocks(page);
    await loginViaUi(page);
    await expect(page).toHaveURL(/\/dashboard$/);

    await page.goto('/billing/invoices');
    await expect(page.getByText(/INV-.*-00042/)).toBeVisible();
    await expect(page.getByText('PartiallyPaid')).toBeVisible();

    await page.getByRole('tab', { name: 'Deposits' }).click();
    await expect(page.getByText('OPD advance')).toBeVisible();
  });

  test('logs in as platform admin and views tenants and cross-tenant subscriptions', async ({ page }) => {
    await setupPlatformApiMocks(page);
    await loginViaUi(page, 'platform.admin', 'Password123!');

    await page.goto('/platform/tenants');
    await expect(page.getByText('City Hospital')).toBeVisible();
    await expect(page.getByText('city_hospital')).toBeVisible();

    await page.getByRole('tab', { name: 'Subscriptions' }).click();
    await expect(page.getByText('monthly')).toBeVisible();
    await expect(page.getByText('active')).toBeVisible();
  });
});
