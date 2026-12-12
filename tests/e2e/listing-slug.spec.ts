import { test, expect } from '@playwright/test';

const LEGACY_LISTING_ID = 'listing-1779549166840';
const EXPECT_MIGRATED_SLUGS = process.env.EXPECT_SLUG_MIGRATED === '1';

test.describe('Listing Friendly Slug URLs & Canonical Redirect', () => {
  test('Home renders listing cards and navigates cleanly to listing detail', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.goto('/', { waitUntil: 'domcontentloaded' });

    const firstCardLink = page.locator('a[href^="/listing/"]').first();
    await expect(firstCardLink).toBeVisible({ timeout: 20000 });

    const href = await firstCardLink.getAttribute('href');
    expect(href).toBeTruthy();
    expect(href).toMatch(/^\/listing\/[a-z0-9-]+$/i);

    if (EXPECT_MIGRATED_SLUGS) {
      expect(href).not.toMatch(/^\/listing\/listing-\d{10,}$/);
    }

    await page.goto(href!, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('h1').first()).toBeVisible({ timeout: 20000 });
    expect(pageErrors).toEqual([]);
  });

  test('Legacy /listing/listing-<id> URL loads detail and redirects canonically preserving query params', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.goto(`/listing/${LEGACY_LISTING_ID}?utm_source=qa_slug_test`, {
      waitUntil: 'domcontentloaded',
    });

    await expect(page.locator('h1').first()).toBeVisible({ timeout: 20000 });

    const finalUrl = new URL(page.url());
    expect(finalUrl.searchParams.get('utm_source')).toBe('qa_slug_test');

    if (EXPECT_MIGRATED_SLUGS) {
      expect(finalUrl.pathname).toMatch(/^\/listing\/[a-z0-9-]+$/);
      expect(finalUrl.pathname).not.toContain(LEGACY_LISTING_ID);
    }

    expect(pageErrors).toEqual([]);
  });
});
