import assert from "node:assert/strict";
import { once } from "node:events";
import { existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright";
import { PNG } from "pngjs";
import { createPlaygroundServer } from "./server.mjs";

const server = createPlaygroundServer().listen(0, "127.0.0.1");
await once(server, "listening");
const url = `http://127.0.0.1:${server.address().port}`;
const brave = "C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe";
let browser;

try {
  browser = await chromium.launch({
    executablePath: process.env.AVATAR_CHROMIUM || (existsSync(brave) ? brave : undefined),
    args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
  });
  const page = await browser.newPage({ viewport: {width: 1280, height: 1010}, deviceScaleFactor: 2 });
  const problems = [];
  page.on("pageerror", e => problems.push(e.message));
  page.on("console", message => {
    if (message.type() === "error") problems.push(message.text());
  });
  page.on("response", response => {
    if (new URL(response.url()).origin !== url || response.status() >= 400) {
      problems.push(`${response.status()} ${response.url()}`);
    }
  });
  await page.goto(url);
  await page.locator("#stage[data-ready=true]").waitFor({ timeout: 25000 });
  const stage = page.locator("#stage");
  const capture = async () => PNG.sync.read(await stage.screenshot({ animations: "disabled", scale: "css" }));
  const wait = ms => page.waitForTimeout(ms);
  function diff(a, b, clip) {
    assert.equal(a.width, b.width);
    assert.equal(a.height, b.height);
    const [left, top, right, bottom] = clip || [0, 0, a.width, a.height];
    let sum = 0;
    for (let y = top; y < bottom; y++) {
      for (let x = left; x < right; x++) {
        const offset = (y * a.width + x) * 4;
        for (let i = 0; i < 3; i++) sum += Math.abs(a.data[offset + i] - b.data[offset + i]);
      }
    }
    return sum / ((right - left) * (bottom - top) * 3);
  }
  async function returnsTo(expected, message) {
    const deadline = Date.now() + 3500;
    let difference;
    do {
      difference = diff(await capture(), expected);
      if (difference < .025) return;
      await wait(110);
    } while (Date.now() < deadline);
    assert.fail(`${message} (RGB MAE: ${difference.toFixed(3)})`);
  }
  async function neutralFrame() {
    const deadline = Date.now() + 8000;
    let previous;
    do {
      const frame = await capture();
      const cheek = (Math.round(frame.height * .46) * frame.width + Math.round(frame.width * .49)) * 4;
      if (frame.data[cheek] > 120 && frame.data[cheek] > frame.data[cheek + 2] + 24) {
        if (previous && diff(frame, previous) < .015) return frame;
        previous = frame;
      }
      await wait(120);
    } while (Date.now() < deadline);
    assert.fail("WebGL2 did not render a stable neutral portrait");
  }
  async function slide(id, value) {
    await page.locator(`#${id}`).evaluate((input, value) => {
      input.value = String(value);
      input.dispatchEvent(new Event("input", { bubbles: true }));
    }, value);
  }

  await page.locator("#autoBlink").uncheck();
  await page.locator("#breathing").uncheck();
  await page.locator("#track").uncheck();
  await wait(430);
  const ref = await neutralFrame();
  const bounds = await stage.boundingBox();
  assert.equal(bounds.width, 452);
  assert.ok(await page.locator("canvas").evaluate(canvas => canvas.width > canvas.clientWidth * 1.9));
  const eyes = [164, 145, 291, 180];

  for (const [x,y] of [[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[-1,1],[1,-1],[1,1]]) {
    await slide("lookX", x);
    await slide("lookY", y);
    await wait(230);
    assert.ok(diff(await capture(), ref, eyes) > .2, `gaze ${x}, ${y} must affect eye pixels`);
  }
  await page.locator("#reset").click();
  await returnsTo(ref, "reset should reproduce the neutral stage");
  await page.locator("#track").check();
  await page.mouse.move(bounds.x + bounds.width * .81, bounds.y + bounds.height * .27);
  await wait(720);
  assert.ok(diff(await capture(), ref) > .06, "hover tracking should move the portrait");
  await page.mouse.move(10, 10);
  await returnsTo(ref, "leaving the avatar restores neutral");

  await slide("headX", -.9);
  await slide("headY", .7);
  await slide("headTilt", .55);
  await slide("lookX", .8);
  await slide("lookY", -.65);
  await slide("limit", .72);
  await slide("easing", 1.35);
  await wait(1300);
  const combo = await capture();
  assert.ok(diff(combo, ref) > .12, "combined controls should affect the stage");
  await page.locator("#blink").click();
  await wait(220);
  await returnsTo(combo, "blink must return to the combined pose");
  await page.locator("canvas").click({position:{x:225,y:240}});
  await wait(165);
  assert.ok(diff(await capture(), combo) > .08, "click must animate over the current pose");
  await returnsTo(combo, "reaction must return to the combined pose");

  await page.locator("#reset").click();
  await wait(950);
  await page.locator("#breathing").check();
  await wait(1520);
  assert.ok(diff(await capture(), ref) > .025, "rest cycle must move the portrait");
  await page.locator("#breathing").uncheck();
  await wait(370);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.waitForFunction(() => document.querySelector("#reducedMotion").checked);
  assert.ok(await page.locator("#blink").isDisabled());
  assert.ok(await page.locator("#react").isDisabled());
  await slide("headX", 1);
  await slide("lookY", 1);
  await wait(300);
  await returnsTo(ref, "reduced motion should keep the neutral portrait");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.waitForFunction(() => !document.querySelector("#reducedMotion").checked);
  await page.locator("#reset").click();
  await wait(750);

  if (process.env.AVATAR_CAPTURE_DIR) {
    const target = process.env.AVATAR_CAPTURE_DIR;
    mkdirSync(target, { recursive: true });
    await page.screenshot({ path: join(target, "rive-playground-450.png"), scale: "css" });
  }
  await page.locator("#tone").selectOption("light");
  assert.equal(await stage.getAttribute("data-tone"), "light");
  await page.locator("#zoom").click();
  assert.ok((await stage.boundingBox()).width > bounds.width);
  await slide("headX", .65);
  await slide("headTilt", -.45);
  await slide("lookX", -.85);
  await slide("lookY", -.7);
  await wait(950);
  if (process.env.AVATAR_CAPTURE_DIR) {
    await page.screenshot({ path: join(process.env.AVATAR_CAPTURE_DIR, "rive-playground-zoom.png"), scale: "css" });
  }

  await page.setViewportSize({width:380,height:844});
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
  assert.deepEqual(problems, []);
  console.log("WebGL2: 8 miradas, giro combinado, clic, parpadeo, reposo, retorno al neutral, DPR 2, dos fondos, zoom y movimiento reducido.");
} finally {
  await browser?.close();
  server.close();
}
