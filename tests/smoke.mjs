import { chromium } from 'playwright';

const browser = await chromium.launch({
  headless: true,
  args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-webgl']
});

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('http://127.0.0.1:8000', { waitUntil: 'networkidle', timeout: 60000 });
  await page.waitForSelector('canvas', { timeout: 30000 });
  await page.waitForFunction(() => document.querySelector('#loading')?.classList.contains('hidden'), { timeout: 30000 });
  await page.waitForTimeout(1200);
  const title = await page.title();
  const canvasSize = await page.locator('canvas').evaluate(canvas => ({
    width: canvas.width,
    height: canvas.height
  }));
  if (!title.includes('TIA CITY')) throw new Error('Unexpected page title');
  if (canvasSize.width < 640 || canvasSize.height < 400) throw new Error('3D canvas has an invalid size');
  if (errors.length) throw new Error(errors.join('\n'));
  console.log('Browser smoke test passed:', title, canvasSize);
} finally {
  await browser.close();
}
