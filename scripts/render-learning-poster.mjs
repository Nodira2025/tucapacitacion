// With the local Astro dev server running, render the initial WebGL pose once
// for browsers with reduced motion, disabled JS, data saver, or no WebGL 2.
import { chromium } from '@playwright/test';
import { writeFile } from 'node:fs/promises';

const browser = await chromium.launch({ channel: 'chrome', headless: true });
try {
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  await page.route('http://127.0.0.1:4321/preview-model', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><title>Render</title>',
    }),
  );
  await page.goto('http://127.0.0.1:4321/preview-model');
  const frame = await page.evaluate(async () => {
    const { createScene } = await import('/src/scripts/learning-scene.ts');
    const canvas = document.createElement('canvas');
    const scene = createScene(canvas);
    scene.resize(1440);
    scene.draw(0);
    return canvas.toDataURL('image/webp', 0.93);
  });
  if (!frame.startsWith('data:image/webp;base64,')) throw new Error('Expected WebP');
  await writeFile('public/aprendizaje-3d.webp', Buffer.from(frame.split(',')[1], 'base64'));
} finally {
  await browser.close();
}
