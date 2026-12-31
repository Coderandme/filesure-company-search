import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('searchbox', { name: 'Find a company' })).toBeEnabled();
});

test('loads records, paginates, and keeps the layout within the viewport', async ({ page }) => {
  await expect(page.getByRole('status')).toContainText('Showing 1–8 of 600');
  await expect(page.getByRole('article')).toHaveCount(8);
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Showing 9–16 of 600');
  await expect(page.getByRole('heading', { name: 'Explore companies' })).toBeFocused();
  await page.getByRole('button', { name: 'Previous', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Showing 1–8 of 600');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
});

test('supports keyboard navigation and a narrow viewport', async ({ page }) => {
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to company search' })).toBeFocused();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Tab');
  const search = page.getByRole('searchbox');
  await expect(search).toBeFocused();
  await search.pressSequentially('Chandika');
  await expect(page.getByRole('article').first()).toContainText('Chandika');
  await expect(search).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Clear search', exact: true })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(search).toBeFocused();
  await expect(search).toHaveValue('');
  await page.setViewportSize({ width: 320, height: 800 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
});

test('finds typo matches and applies both filters', async ({ page }) => {
  const search = page.getByRole('searchbox');
  await search.fill('Chandka Textiles');
  await expect(
    page.getByRole('article').filter({ hasText: 'Chandika Textiles Private Limited' }).first(),
  ).toBeVisible();
  await expect(search).toBeFocused();
  await page.getByLabel('State', { exact: true }).selectOption('Karnataka');
  await page.getByLabel('Status', { exact: true }).selectOption('Active');
  await expect(
    page.getByRole('article').filter({ hasText: 'U48131KA2018PTC181652' }),
  ).toBeVisible();
  const cards = await page.getByRole('article').all();
  for (const card of cards) {
    await expect(card).toContainText('Karnataka');
    await expect(card).toContainText('Active');
  }
  await search.fill('Chandika Textiles Private Limited');
  await page.getByLabel('Status', { exact: true }).selectOption('Strike Off');
  await expect(page.getByRole('heading', { name: 'No companies found' })).toBeVisible();
  await page.getByRole('button', { name: 'Clear filters', exact: true }).click();
  await expect(search).toHaveValue('Chandika Textiles Private Limited');
  await expect(
    page.getByRole('article').filter({ hasText: 'U48131KA2018PTC181652' }),
  ).toBeVisible();
});

test('explains former-name and approximate-number matches', async ({ page }) => {
  await page.getByRole('searchbox').fill('Everlne Foods');
  const former = page.getByRole('article').filter({ hasText: 'U91543WB1991PTC100411' });
  await expect(former).toContainText('Quillon Agro India Private Limited');
  await expect(former).toContainText('Formerly Everline Foods Pvt Ltd');
  await page.getByRole('searchbox').fill('U63241UP2023PTC10000X');
  await expect(
    page.getByRole('article').filter({ hasText: 'U63241UP2023PTC100000' }),
  ).toContainText('Possible company number match');
});

test('keeps matching companies visible while typing full or abbreviated legal endings', async ({
  page,
}) => {
  const search = page.getByRole('searchbox');
  for (const ending of ['Private Limited', 'Pvt Ltd']) {
    await search.fill('Chandika Textiles ');
    for (const letter of ending) {
      await search.pressSequentially(letter);
      await expect(
        page.getByRole('article').filter({ hasText: 'U63241UP2023PTC100000' }),
      ).toBeVisible();
      await expect(page.getByRole('heading', { name: 'No companies found' })).toHaveCount(0);
      await expect(search).toBeFocused();
    }
  }
});

test('distinguishes filter exclusions from queries with no matches anywhere', async ({ page }) => {
  const search = page.getByRole('searchbox');
  await search.fill('U63241UP2023PTC100000');
  await page.getByLabel('Status', { exact: true }).selectOption('Active');
  await expect(page.getByRole('status')).toHaveText(
    'No matches with these filters. 1 company matches without them.',
  );
  await expect(page.getByRole('article')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Clear filters', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Clear filters', exact: true }).click();
  await expect(search).toHaveValue('U63241UP2023PTC100000');
  await expect(page.getByRole('article')).toHaveCount(1);

  await search.fill('Chandika Textiles Private Limited');
  const summary = await page.getByRole('status').innerText();
  const total = Number(summary.match(/of (\d+) companies/)![1]);
  await page.getByLabel('State', { exact: true }).selectOption('Karnataka');
  await page.getByLabel('Status', { exact: true }).selectOption('Strike Off');
  await expect(page.getByRole('status')).toHaveText(
    `No matches with these filters. ${total} companies match without them.`,
  );
  await expect(page.getByRole('article')).toHaveCount(0);

  await search.fill('zzzzqqqqxxxx');
  await expect(page.getByRole('status')).toHaveText(
    'No company matches, even without filters. Check the spelling or try the company number.',
  );
  await expect(page.getByRole('button', { name: 'Clear filters', exact: true })).toHaveCount(0);
  await expect(page.getByRole('article')).toHaveCount(0);
});

test('supports the expanded name and number formats in the connected page', async ({ page }) => {
  const search = page.getByRole('searchbox');
  for (const query of [
    'Chandika Textiles Privat Limted',
    'M/s The Chandika Textiles & Co Company P. Ltd.',
    'Chndka Textiles',
    'Chandikatextiles',
    'CIN: U63241-UP2023-PTC100000',
    '100000',
    'PTC100000',
  ]) {
    await search.fill(query);
    await expect(
      page.getByRole('article').filter({ hasText: 'U63241UP2023PTC100000' }),
    ).toBeVisible();
  }
  await search.fill('Aarohan Argo');
  await expect(page.getByRole('article').first()).toContainText('Aarohan Agro');
});

test('keeps the mobile search prominent and visible text at least twelve pixels', async ({
  page,
}, testInfo) => {
  if (testInfo.project.name !== 'mobile') return;
  await expect(page.getByRole('complementary', { name: 'About this directory' })).toBeHidden();
  const searchBox = await page.getByRole('searchbox').boundingBox();
  expect(searchBox!.y).toBeLessThan(400);
  const tooSmall = await page.evaluate(() =>
    [...document.querySelectorAll('body *')]
      .filter((element) => {
        if (
          !(element instanceof HTMLElement) ||
          element.closest('svg') ||
          element.classList.contains('sr-only')
        )
          return false;
        if (!element.getClientRects().length || getComputedStyle(element).visibility === 'hidden')
          return false;
        const visibleText = [...element.childNodes].some(
          (node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim(),
        );
        return visibleText && parseFloat(getComputedStyle(element).fontSize) < 12;
      })
      .map((element) => element.className || element.tagName),
  );
  expect(tooSmall).toEqual([]);
  await page.setViewportSize({ width: 320, height: 800 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('clear search preserves filters, reset clears everything, and Enter does not navigate', async ({
  page,
}) => {
  const search = page.getByRole('searchbox');
  await page.getByLabel('State', { exact: true }).selectOption('Delhi');
  await search.fill('Chandika');
  await search.press('Enter');
  await expect(search).toHaveValue('Chandika');
  await expect(page).toHaveURL('http://127.0.0.1:4173/');
  await page.getByRole('button', { name: 'Clear search', exact: true }).click();
  await expect(page.getByLabel('State', { exact: true })).toHaveValue('Delhi');
  await expect(page.getByRole('status')).toContainText('of 70');
  await page.getByRole('button', { name: 'Reset all', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('of 600');
  await expect(search).toBeFocused();
});

test('handles invalid, overlong and unrelated input without executing HTML', async ({ page }) => {
  const search = page.getByRole('searchbox');
  for (const query of ['c', '?!', 'Pvt Ltd', 'x'.repeat(201)]) {
    await search.fill(query);
    await expect(search).toHaveAttribute('aria-invalid', 'true');
    await expect(page.getByRole('heading', { name: 'Let’s narrow it down' })).toBeVisible();
  }
  await expect(page.getByText('201/200')).toBeVisible();
  await search.fill('<script>window.injected=true</script>');
  await expect(page.getByRole('heading', { name: 'No companies found' })).toBeVisible();
  expect(
    await page.evaluate(() => (window as Window & { injected?: boolean }).injected),
  ).toBeUndefined();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
  await search.fill('zzzzqqqqxxxx');
  await expect(page.getByRole('status')).toHaveText(
    'Check the spelling, try a shorter name or use the company number.',
  );
});

test('passes automated accessibility checks in initial and no-results states', async ({ page }) => {
  await expect(page.getByRole('article')).toHaveCount(8);
  let result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
  expect(
    result.violations.map((v) => ({
      id: v.id,
      nodes: v.nodes.map((n) => ({ target: n.target, summary: n.failureSummary })),
    })),
  ).toEqual([]);
  await page.getByRole('searchbox').fill('zzzzqqqqxxxx');
  result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
  expect(
    result.violations.map((v) => ({
      id: v.id,
      nodes: v.nodes.map((n) => ({ target: n.target, summary: n.failureSummary })),
    })),
  ).toEqual([]);
});

test('has no browser errors or external requests and saves a review screenshot', async ({
  page,
}, testInfo) => {
  const errors: string[] = [];
  const external: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('request', (request) => {
    if (!request.url().startsWith('http://127.0.0.1:4173')) external.push(request.url());
  });
  await page.reload();
  await expect(page.getByRole('article')).toHaveCount(8);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: testInfo.outputPath('directory.png'), fullPage: true });
  expect(errors).toEqual([]);
  expect(external).toEqual([]);
});

test('shows an initialization error and recovers on retry', async ({ page }) => {
  await page.route('**/assets/companies-*.json', (route) => route.abort());
  await page.reload();
  await expect(page.getByRole('heading', { name: 'The directory couldn’t load' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Try again', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'No companies found' })).toHaveCount(0);
  await page.unroute('**/assets/companies-*.json');
  await page.getByRole('button', { name: 'Try again', exact: true }).click();
  await expect(page.getByRole('article')).toHaveCount(8);
});
