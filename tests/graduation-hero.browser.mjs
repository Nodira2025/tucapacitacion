import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';

const base = process.env.GRADUATION_PREVIEW_URL || 'http://127.0.0.1:4323';
const album = 'https://drive.google.com/drive/folders/1PCrBPiSXaFV5Wm9Q2u647rmjchzCE2Gi';
const out = 'artifacts/colacion-2026';
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const checks = [], errors = [];
try {
  for (const width of [1440, 390]) {
    const context = await browser.newContext({ viewport: { width, height: 1000 }, hasTouch: true, isMobile: width === 390, reducedMotion: 'reduce', locale: 'es-AR' });
    await context.route('**/*', async (route) => {
      const url = new URL(route.request().url());
      if (url.origin === new URL(base).origin) return route.continue();
      return route.abort('blockedbyclient');
    });
    const page = await context.newPage();
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto(base + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForFunction(() => document.documentElement.dataset.enhanced === 'true');
    assert.equal(await page.locator('h1').count(), 1);
    assert.equal(await page.locator('.h-hero h1').count(), 1);
    assert.equal(await page.locator('.h-hero .h-primary').getAttribute('href'), '/cursos/');
    const gallery = page.locator('#colacion');
    await gallery.waitFor();
    assert.equal((await gallery.locator('h2').innerText()).replace(/\s+/g, ' ').trim(), 'Acto de colación 2026');
    const opener = gallery.locator('.graduation-cover');
    await opener.scrollIntoViewIfNeeded();
    const cover = opener.locator('img');
    await cover.evaluate((img) => img.decode());
    assert.equal(await cover.getAttribute('src'), '/colacion-2026/cover.webp');
    assert.equal(await cover.evaluate((img) => getComputedStyle(img).objectFit), 'contain');
    assert.equal(await opener.getAttribute('href'), '/colacion-2026/cover.webp');
    await opener.focus();
    await opener.press('Enter');
    const preview = gallery.getByRole('dialog');
    await preview.waitFor();
    assert.equal(await preview.locator('img').getAttribute('src'), new URL('/colacion-2026/cover.webp', base).href);
    await page.keyboard.press('Escape');
    await preview.waitFor({ state: 'hidden' });
    assert.ok(await opener.evaluate((link) => document.activeElement === link));
    assert.equal(await gallery.locator('.graduation-photo').count(), 6);
    assert.equal(await gallery.locator('.graduation-photo img').count(), 6);
    for (let index = 0; index < 6; index++) {
      const photo = gallery.locator('.graduation-photo').nth(index);
      const number = String(index + 1).padStart(2, '0');
      assert.equal(await photo.getAttribute('href'), `/colacion-2026/foto-${number}.webp`);
      assert.equal(await photo.locator('img').getAttribute('src'), `/colacion-2026/foto-${number}-thumb.webp`);
      assert.equal(await photo.locator('img').evaluate((img) => getComputedStyle(img).objectFit), 'contain');
    }
    const link = gallery.getByRole('link', { name: 'Ver álbum completo', exact: true });
    assert.equal(await link.getAttribute('href'), album);
    assert.equal(await link.getAttribute('target'), '_blank');
    assert.match(await link.getAttribute('rel'), /noopener/);
    assert.ok(!(await gallery.innerText()).includes('Fotografía ilustrativa'));
    const track = gallery.locator('[data-photo-track]'), previous = gallery.getByRole('button', { name: 'Ver fotografías anteriores', exact: true }), next = gallery.getByRole('button', { name: 'Ver fotografías siguientes', exact: true });
    await track.scrollIntoViewIfNeeded();
    await page.waitForFunction(() => document.querySelector('[data-photo-status]').value.startsWith('Fotos'));
    assert.equal(await previous.isDisabled(), true);
    for (const button of [previous, next]) {
      const box = await button.boundingBox();
      assert.ok(box.width >= 44 && box.height >= 44);
    }
    const start = await track.evaluate((element) => element.scrollLeft);
    await next.click();
    await page.waitForFunction(() => document.querySelector('[data-photo-track]').scrollLeft > 5);
    assert.ok(await track.evaluate((element) => element.scrollLeft) > start);
    await track.focus();
    await track.press('End');
    await page.waitForFunction(() => document.querySelector('[data-photo-next]').disabled);
    assert.equal(await next.isDisabled(), true);
    assert.ok((await gallery.locator('[data-photo-status]').innerText()).includes('6 de 6'));
    await track.press('Home');
    await page.waitForFunction(() => document.querySelector('[data-photo-track]').scrollLeft < 3);
    await track.press('ArrowRight');
    await page.waitForFunction(() => document.querySelector('[data-photo-track]').scrollLeft > 5);
    await track.press('Home');
    await page.waitForFunction(() => document.querySelector('[data-photo-track]').scrollLeft < 3);
    // Real touch events exercise native horizontal scrolling on the mobile track.
    if (width === 390) {
      const box = await track.boundingBox(), session = await context.newCDPSession(page);
      const y = box.y + box.height / 2, startX = box.x + box.width - 30;
      await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: startX, y }] });
      for (let step = 1; step <= 8; step++) await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: startX - step * 25, y }] });
      await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await page.waitForFunction(() => document.querySelector('[data-photo-track]').scrollLeft > 5);
      await session.detach();
      await track.evaluate((element) => new Promise((resolve) => { let previous = element.scrollLeft, stable = 0, frames = 0; function check() { const current = element.scrollLeft; stable = Math.abs(current - previous) < .1 ? stable + 1 : 0; previous = current; if (stable >= 8 || ++frames > 240) resolve(true); else requestAnimationFrame(check); } requestAnimationFrame(check); }));
    }
    const search = page.getByRole('search', { name: 'Encontrá tu formación', exact: true });
    const galleryBox = await gallery.boundingBox(), searchBox = await search.boundingBox();
    assert.ok(galleryBox.y >= searchBox.y + searchBox.height, 'El buscador debe ir antes de la galería.');
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    await track.evaluate((element) => element.scrollTo({ left: 0, behavior: 'instant' }));
    await page.waitForFunction(() => document.querySelector('[data-photo-track]').scrollLeft < 3);
    await page.evaluate(() => { if (document.activeElement instanceof HTMLElement) document.activeElement.blur(); scrollTo(0, 0); });
    await page.evaluate(async () => { await document.fonts.ready; await Promise.all([...document.images].filter((img) => { const r = img.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth; }).map((img) => img.decode().catch(() => {}))); });
    await page.screenshot({ path: `${out}/home-${width}.png`, fullPage: false });
    await gallery.screenshot({ path: `${out}/gallery-${width}.png` });
    checks.push({ width, title: true, realCover: true, coverPreview: true, photos: 6, containsWholePhotos: true, buttons44px: true, keyboard: true, manualScrolling: true, nativeTouch: width === 390, albumLink: true, searchAbove: true, noOverflow: true });
    await context.close();
  }
  assert.deepEqual(errors, []);
  await writeFile(`${out}/browser-results.json`, JSON.stringify({ checks, pageErrors: errors, externalWrites: 0, autoplay: false }, null, 2));
  console.log('Graduation gallery passed at 1440 and 390 with preview, six whole photos, controls, keyboard, native touch and preserved search.');
} finally {
  await browser.close();
}
