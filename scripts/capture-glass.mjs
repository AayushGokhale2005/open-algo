import { chromium, expect } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
await mkdir('.impeccable/review/glass', { recursive: true });
const browser = await chromium.launch({ headless: true });
const errors = [];
try {
  for (const [name, width, height] of [
    ['desktop', 1440, 960],
    ['tablet', 820, 1100],
    ['mobile', 390, 844],
  ]) {
    const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' });
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto('http://localhost:3000');
    await page.locator('.video-card').first().waitFor();
    await page.evaluate(async () => {
      document.querySelectorAll('img').forEach((i) => (i.loading = 'eager'));
      await Promise.all([...document.images].map((i) => i.decode().catch(() => {})));
      await document.fonts.ready;
    });
    const check = async () =>
      expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(
        false,
      );
    await check();
    await page.screenshot({ path: `.impeccable/review/glass/${name}.png` });
    await page.evaluate(() => scrollTo(0, 470));
    await page.screenshot({ path: `.impeccable/review/glass/${name}-scrolled.png` });
    const glass = await page
      .locator('.topbar')
      .evaluate((e) => ({
        background: getComputedStyle(e).backgroundColor,
        blur: getComputedStyle(e).backdropFilter,
      }));
    expect(glass.blur).toContain('blur');
    if (name === 'mobile') {
      await page.getByRole('button', { name: 'Open navigation', exact: true }).click();
      await expect(page.locator('.sidebar-open')).toBeVisible();
      await page.screenshot({ path: '.impeccable/review/glass/mobile-navigation.png' });
      await page.locator('.nav-backdrop').click({ position: { x: 350, y: 200 } });
    }
    if (name === 'desktop') {
      await page.getByRole('button', { name: 'Algorithm controls', exact: true }).click();
      await expect(page.getByRole('dialog')).toBeVisible();
      await page.screenshot({ path: '.impeccable/review/glass/panel.png' });
      await page.keyboard.press('Escape');
      await page.getByRole('button', { name: 'Switch to light theme', exact: true }).click();
      await page.screenshot({ path: '.impeccable/review/glass/light.png' });
      await page.emulateMedia({ reducedMotion: 'reduce', forcedColors: 'active' });
      await check();
    }
    console.log({ name, overflow: false, glass });
    await page.close();
  }
  if (errors.length) throw new Error(errors.join('\n'));
} finally {
  await browser.close();
}
