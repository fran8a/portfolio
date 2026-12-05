import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { PNG } from 'pngjs';

const portfolio = process.env.PORTFOLIO_URL ?? 'http://127.0.0.1:4190/';
const dev = process.env.PORTFOLIO_DEV_URL ?? 'http://127.0.0.1:5173/';
const captures = new URL('../previews/v1/', import.meta.url);
const atlasUrl = /\/portrait(?!-v1\.webp)(?:-[^/]+)?\.webp$/;
const browser = await chromium.launch({ executablePath: process.env.AVATAR_BROWSER || undefined });
const errors = [];
const watch = (page) => {
  page.setDefaultTimeout(8000);
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  return page;
};
const avatar = (page) => page.locator('.interactive-avatar');
const load = async (page, url = portfolio) => {
  await page.goto(url);
  await avatar(page).locator('img').evaluate((image) => image.decode());
  await page.evaluate(() => document.fonts.ready);
};
const active = (page) => page.waitForSelector('.interactive-avatar[data-animating=true] canvas');
const neutral = (page) => page.waitForSelector('.interactive-avatar:not([data-animating]) img');
const leave = (page) => page.evaluate(() => window.dispatchEvent(new PointerEvent('pointerout')));
const screenshot = async (locator, name) => locator.screenshot({
  animations: 'disabled',
  path: fileURLToPath(new URL(name, captures)),
});
const sample = async (page) => {
  const image = PNG.sync.read(await avatar(page).locator('canvas').screenshot({
    style: '.ambient-background { visibility: hidden !important; }',
  }));
  const read = (x, y, width, height) => {
    const scale = image.width / 1312;
    const startX = Math.round(x * scale);
    const endX = Math.round((x + width) * scale);
    const startY = Math.round(y * scale);
    const endY = Math.round((y + height) * scale);
    let hash = 2166136261;
    for (let row = startY; row < endY; row++) {
      const offset = row * image.width * 4;
      for (let i = offset + startX * 4; i < offset + endX * 4; i++) {
        hash = Math.imul(hash ^ image.data[i], 16777619);
      }
    }
    return hash;
  };
  return { eyes: read(500, 398, 300, 45), shirt: read(420, 1030, 460, 100) };
};

try {
  await mkdir(captures, { recursive: true });
  const desktop = watch(await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 }));
  await load(desktop);
  await neutral(desktop);
  await screenshot(desktop.locator('#hero'), 'hero-escritorio.png');
  console.log('Escritorio neutral');
  const directions = [[1, 100], [1437, 100], [1437, 885], [1, 885], [720, 60], [720, 870]];
  let first;
  for (const [x, y] of directions) {
    await desktop.mouse.move(x, y);
    await active(desktop);
    await desktop.waitForTimeout(650);
    const sampleAtEdge = await sample(desktop);
    if (first) {
      assert.deepEqual(sampleAtEdge.shirt, first.shirt);
      assert.notDeepEqual(sampleAtEdge.eyes, first.eyes);
    } else first = sampleAtEdge;
    console.log('Cursor', x, y);
  }
  assert.equal(await avatar(desktop).locator('canvas').evaluate((canvas) => canvas.width), 900);
  await desktop.mouse.move(1437, 100);
  await desktop.waitForTimeout(850);
  await screenshot(avatar(desktop), 'avatar-movimiento.png');
  for (const [x, y] of directions.concat(directions)) await desktop.mouse.move(x, y);
  await active(desktop);
  await leave(desktop);
  await neutral(desktop);
  assert.equal(await avatar(desktop).locator('canvas').isVisible(), false);

  await desktop.mouse.move(20, 150);
  await active(desktop);
  await desktop.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await neutral(desktop);
  await desktop.evaluate(() => {
    Reflect.deleteProperty(document, 'hidden');
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await desktop.emulateMedia({ reducedMotion: 'reduce' });
  await desktop.mouse.move(1200, 110);
  await neutral(desktop);
  assert.equal(await avatar(desktop).locator('canvas').isVisible(), false);
  await desktop.emulateMedia({ reducedMotion: 'no-preference' });
  console.log('Retorno y preferencias');

  const projects = desktop.locator('#hero a[href="#projects"]');
  await projects.hover();
  await active(desktop);
  const download = desktop.waitForEvent('download');
  await desktop.locator('#hero a[download]').click();
  assert.match((await download).suggestedFilename(), /CV.*\.pdf$/i);
  await projects.click();
  await desktop.waitForURL('**/#projects');
  await neutral(desktop);
  await desktop.locator('header nav a[href="#contact"]').click();
  await desktop.waitForURL('**/#contact');
  await desktop.locator('header nav a[href="#hero"]').click();
  await desktop.waitForURL('**/#hero');
  await desktop.waitForFunction(() => scrollY < 100);
  await desktop.setViewportSize({ width: 900, height: 1050 });
  await desktop.mouse.move(1, 150);
  await active(desktop);
  assert(await avatar(desktop).evaluate((node) => node.getBoundingClientRect().width <= 450));
  assert(await desktop.evaluate(() => document.documentElement.scrollWidth === innerWidth));
  await screenshot(desktop.locator('#hero'), 'hero-tablet.png');
  console.log('Navegación y tablet');

  const mobile = watch(await browser.newPage({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
  }));
  let mobileAtlas = false;
  mobile.on('request', (request) => { if (atlasUrl.test(request.url())) mobileAtlas = true; });
  await load(mobile);
  await mobile.tap('#hero h1');
  await neutral(mobile);
  assert.equal(mobileAtlas, false);
  assert(await mobile.evaluate(() => document.documentElement.scrollWidth === innerWidth));
  await screenshot(mobile.locator('#hero'), 'hero-movil.png');
  console.log('Móvil');

  const failed = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  let aborted = false;
  await failed.route(atlasUrl, (route) => { aborted = true; return route.abort(); });
  const abortedRequest = failed.waitForEvent('requestfailed', { predicate: (request) => atlasUrl.test(request.url()), timeout: 8000 });
  await load(failed);
  await failed.mouse.move(60, 160);
  await abortedRequest;
  await failed.waitForFunction(() => document.querySelector('.interactive-avatar img').naturalWidth > 0);
  await neutral(failed);
  assert(aborted);

  const unsupported = watch(await browser.newPage({ viewport: { width: 1440, height: 900 } }));
  await unsupported.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      if (type === '2d' && this.classList.contains('interactive-avatar__canvas')) return null;
      return getContext.call(this, type, ...args);
    };
  });
  await load(unsupported);
  await unsupported.mouse.move(60, 160);
  await neutral(unsupported);

  const noJs = await browser.newPage({ javaScriptEnabled: false });
  await noJs.goto(portfolio);
  assert(await noJs.locator('.hero-static h1').isVisible());
  assert(await noJs.locator('.hero-static img').evaluate(async (image) => { await image.decode(); return image.naturalWidth === 1312; }));
  assert(await noJs.locator('.hero-static a[download]').isVisible());

  const playground = watch(await browser.newPage({ viewport: { width: 1200, height: 750 }, deviceScaleFactor: 2 }));
  await load(playground, new URL('avatar/playground/v1.html', dev).href);
  for (const field of ['headTiltDeg', 'headTravelX', 'headTravelY']) await playground.locator('#' + field).press('Home');
  const gazeAt = async (x, y) => {
    await playground.mouse.move(x, y);
    await active(playground);
    await playground.waitForTimeout(500);
    return (await sample(playground)).eyes;
  };
  assert.notDeepEqual(await gazeAt(1, 375), await gazeAt(1198, 375));
  assert.notDeepEqual(await gazeAt(400, 1), await gazeAt(400, 748));
  await playground.getByRole('button', { name: 'Restablecer' }).click();
  await playground.getByLabel('Fondo claro').check();
  await leave(playground);
  await neutral(playground);
  await screenshot(avatar(playground), 'playground-neutral.png');
  await playground.mouse.move(1, 700);
  await active(playground);
  await playground.waitForTimeout(850);
  await screenshot(avatar(playground), 'playground-lower-left.png');
  await playground.mouse.move(1198, 1);
  await playground.waitForTimeout(850);
  await screenshot(avatar(playground), 'playground-upper-right.png');

  assert.deepEqual(errors, []);
  console.log('Brave OK: Hero, direcciones oculares, torso inmóvil, retorno, pausa, navegación, descarga, DPR 2, tablet, táctil, reduced motion, fallbacks y playground.');
} finally {
  await browser.close();
}
