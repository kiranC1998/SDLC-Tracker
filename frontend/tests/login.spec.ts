import { test, expect } from '@playwright/test';

// Uses the accounts created by `npm run seed` in the backend (see prisma/seed.ts).
// Run `docker compose up -d`, seed the DB, and have both backend + frontend
// dev servers running before executing this suite (see README).

test.describe('Login flow', () => {
  test('rejects an unapproved/incorrect login with a clear error', async ({ page }) => {
    await page.goto('/login');
    await page.getByTestId('login-email').fill('nobody@local.test');
    await page.getByTestId('login-password').fill('wrong-password');
    await page.getByTestId('login-submit').click();

    await expect(page.getByTestId('login-error')).toBeVisible();
  });

  test('logs in a seeded developer and reaches the dashboard', async ({ page }) => {
    await page.goto('/login');
    await page.getByTestId('login-email').fill('dev@local.test');
    await page.getByTestId('login-password').fill('Dev@12345');
    await page.getByTestId('login-submit').click();

    await expect(page).toHaveURL(/.*dashboard/);
    await expect(page.getByTestId('dashboard-page')).toBeVisible();
    await expect(page.getByTestId('stat-open')).toBeVisible();
  });
});
