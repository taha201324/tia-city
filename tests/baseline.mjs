// Graphics baseline: draw calls, triangles and FPS for each quality preset, plus five fixed-angle screenshots.
// Run: node tests/baseline.mjs (server on BASE_URL, default http://127.0.0.1:8000)
import fs from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import { chromium } from 'playwright';

const root = process.cwd();
const out = process.env.BASELINE_OUT ? path.resolve(process.env.BASELINE_OUT) : path.join(root, 'artifacts', 'baseline');
await fs.mkdir(out, { recursive: true });
const baseUrl = process.env.BASE_URL || 'http://127.0.0.1:8000';
const views = [
  { name: '01-avenue', x: 1.2, z: 0, yaw: 2.0, pitch: 0.02 },
  { name: '02-spawn-trees', x: 9, z: 20.5, yaw: Math.PI, pitch: 0.01 },
  { name: '03-storefronts', x: -1.2, z: 26, yaw: Math.PI / 2, pitch: 0.04 },
  { name: '04-park-edge', x: -1.0, z: 42, yaw: -Math.PI / 2, pitch: 0.03 },
  { name: '05-facades', x: -1.2, z: 32, yaw: Math.PI / 2, pitch: 0.06 }
];
const browser = await chromium.launch({
  headless: true,
  args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-webgl', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage']
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.setDefaultTimeout(120000);
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

async function setPose(view) {
  await page.evaluate(({ x, z, yaw, pitch }) => {
    const game = window.TIA_CITY_TEST;
    const p = game.player;
    game.keys.clear();
    p.position.set(x, 0, z);
    p.velocity.set(0, 0, 0);
    p.yaw = yaw;
    p.pitch = pitch;
    p.jumpHeight = 0;
    p.verticalVelocity = 0;
    p.onGround = true;
    p.eyeHeight = p.standingEyeHeight;
    p.update(1 / 60, game.keys, true);
  }, view);
}

try {
  await page.goto(baseUrl, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForFunction(() => Boolean(window.TIA_CITY_TEST), null, { timeout: 150000, polling: 250 });
  await page.waitForFunction(() => document.querySelector('#loading')?.classList.contains('hidden'), null, { timeout: 90000, polling: 250 });
  await page.evaluate(async () => {
    const game = window.TIA_CITY_TEST;
    await Promise.all([game.life.peopleReady, game.city.treeReady, game.life.kenneyVehiclesReady]);
    game.setWeather('clear');
    game.setTime(12.5);
    game.locked = true;
  });

  const rendererName = await page.evaluate(() => {
    const gl = window.TIA_CITY_TEST.renderer.getContext();
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    return info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL) || 'unknown') : 'unknown';
  });
  const softwareRenderer = /swiftshader|llvmpipe|software render|basic render/i.test(rendererName);
  const presets = await page.evaluate(async () => {
    const game = window.TIA_CITY_TEST;
    const rendered = [];
    const renderer = game.renderer;
    const measureFrame = () => {
      renderer.info.autoReset = false;
      renderer.info.reset();
      const start = performance.now();
      game.renderOnce();
      const gl = renderer.getContext();
      gl.finish();
      const ms = performance.now() - start;
      const result = {
        drawCalls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles,
        ms
      };
      renderer.info.autoReset = true;
      return result;
    };
    for (let q = 0; q < 4; q++) {
      game.setQuality(q);
      await new Promise(resolve => setTimeout(resolve, 500));
      window.__TIA_CAPTURE_MODE = true;
      measureFrame(); // warm up shaders and shadow maps
      const frames = [];
      for (let i = 0; i < 5; i++) frames.push(measureFrame());
      window.__TIA_CAPTURE_MODE = false;
      const fpsStart = performance.now();
      let rafFrames = 0;
      await new Promise(resolve => {
        const tick = now => {
          rafFrames++;
          if (now - fpsStart >= 1500) resolve();
          else requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });
      const fps = rafFrames / ((performance.now() - fpsStart) / 1000);
      rendered.push({
        quality: q,
        label: document.querySelector('#qualityButton')?.textContent?.replace('گرافیک: ', '').trim(),
        pixelRatio: renderer.getPixelRatio(),
        canvas: [renderer.domElement.width, renderer.domElement.height],
        shadows: renderer.shadowMap.enabled,
        post: Boolean(game.renderMode === 'postprocessed'),
        drawCalls: frames[frames.length - 1].drawCalls,
        triangles: frames[frames.length - 1].triangles,
        renderOnceMs: Number((frames.reduce((sum, f) => sum + f.ms, 0) / frames.length).toFixed(2)),
        fps: Number(fps.toFixed(1))
      });
    }
    window.__TIA_CAPTURE_MODE = false;
    game.setQuality(0);
    return rendered;
  });

  const screenshots = [];
  await setPose(views[0]);
  for (const view of views) {
    await setPose(view);
    await sleep(120);
    const file = view.name + '.png';
    await page.evaluate(() => {
      window.__TIA_CAPTURE_MODE = true;
      window.TIA_CITY_TEST.renderOnce();
    });
    try {
      await page.screenshot({ path: path.join(out, file), fullPage: false, animations: 'disabled', timeout: 60000 });
    } finally {
      await page.evaluate(() => { window.__TIA_CAPTURE_MODE = false; });
    }
    screenshots.push({ name: view.name, file, pose: view });
  }

  const summary = {
    generatedAt: new Date().toISOString(),
    commit: process.env.GITHUB_SHA || 'local',
    rendererName,
    softwareRenderer,
    viewport: [1280, 720],
    weather: 'clear',
    timeHours: 12.5,
    screenshotQuality: 0,
    presets,
    screenshots
  };
  await fs.writeFile(path.join(out, 'baseline.json'), JSON.stringify(summary, null, 2));
  console.log(JSON.stringify(summary, null, 2));
} finally {
  await browser.close();
}
