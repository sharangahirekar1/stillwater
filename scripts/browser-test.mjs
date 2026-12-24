// End-to-end exercise without a real camera, a secret or a Presage service call.
// Chrome's test camera provides the frames. The ONLY fixture for SmartSpectra
// replaces native inference inside this test's isolated localhost server.
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { chromium } from 'playwright-core';
import { WebSocket } from 'ws';
import * as api from '@smartspectra/node-sdk';
import { Metrics } from '@smartspectra/node-sdk/messages';
import { buildServer } from '../server.mjs';

const observations = { n: 0, releases: 0, badFrames: 0 };
class TestInference {
  events = {};
  constructor(config) {
    assert.equal(config.apiKey, 'test-only');
    assert.equal(config.enableTelemetry, false);
  }
  on(type, fn) {
    this.events[type] = fn;
  }
  useCustomInput(transform) {
    assert.equal(transform, 0);
  }
  start() {
    this.time = 0;
    this.captureTs = 0;
  }
  sendFrame(buf, w, h, stride, pixel, ts) {
    if (!(
      w === 640 &&
      h === 480 &&
      stride === w * 4 &&
      buf.length === stride * h &&
      pixel === api.PixelFormat.kRGBA &&
      ts > this.captureTs &&
      buf[3] === 255
    ))
      observations.badFrames++;
    this.captureTs = ts;
    observations.n++;
    const upperTrace = [];
    for (let i = 0; i < 6; i++) {
      upperTrace.push({
        timestamp: 1e12 + this.time * 1000,
        value: Math.sin((this.time * Math.PI) / 1550),
      });
      this.time += 50;
    }
    if (observations.n === 7)
      this.events.validationStatus(api.ValidationCode.kChestNotVisible, 1e12 + this.time * 1000);
    if (observations.n === 18) this.events.validationStatus(0, 1e12 + this.time * 1000);
    this.events.metrics(Metrics.encode({ breathing: { upperTrace } }).finish());
    return true;
  }
  async stopAsync() {}
  async destroy() {
    observations.releases++;
  }
}

const server = buildServer({
  key: '',
  loadSDK: async () => ({ ...api, SmartSpectraSDK: TestInference }),
});
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const url = 'http://127.0.0.1:' + server.address().port;
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--use-fake-device-for-media-stream'],
});
const errors = [];
try {
  const context = await browser.newContext({
    permissions: ['camera'],
    viewport: { width: 1366, height: 768 },
  });
  const page = await context.newPage();
  page.setDefaultTimeout(7000);
  page.on('pageerror', (err) => errors.push(err.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.addInitScript(() => {
    const camera = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    window.casts = [];
    navigator.mediaDevices.getUserMedia = async (options) => {
      if (window.deny) throw new DOMException('Permission denied', 'NotAllowedError');
      const stream = await camera(options);
      window.casts.push(stream);
      return stream;
    };
  });
  await page.goto(url);
  await page.evaluate(() => document.fonts.ready);
  const click = (id) =>
    page
      .locator('[data-action="' + id + '"]:visible')
      .last()
      .click();
  const title = async (text) => page.getByRole('heading', { name: text, exact: true }).waitFor();
  const tracks = async () =>
    page.evaluate(() => window.casts.flatMap((s) => s.getTracks().map((t) => t.readyState)));
  const snapshot = async (name) => {
    if (process.env.SCREENSHOTS) {
      await page.waitForTimeout(210);
      await page.screenshot({ path: '/tmp/still-' + name + '.png' });
    }
  };
  const isPlaying = () => page.locator('#play:visible').waitFor();
  await click('audio');
  await page.waitForTimeout(250);
  assert.equal(await page.locator('#audio').getAttribute('aria-label'), 'Turn sound off');
  await click('audio');
  await click('how');
  await title('How to Play');
  await click('start');
  await click('button');
  await isPlaying();
  assert.deepEqual(await tracks(), []);
  await page.keyboard.down('Space');
  await title('Release to lower');
  await page.keyboard.up('Space');
  await page.getByText('1 / 3 waves').waitFor();
  await page.keyboard.press('Escape');
  await title('Fishing paused');
  await click('resume');
  assert.equal(await page.locator('#progress').textContent(), '1 / 3 waves');
  for (const n of [2, 3]) {
    await page.locator('#hold').hover();
    await page.mouse.down();
    await title('Release to lower');
    await page.mouse.up();
    if (n === 2) await page.getByText('2 / 3 waves').waitFor();
  }
  await title('Fish caught!');
  await snapshot('caught');
  await click('collection');
  await title('Fish Journal');
  await snapshot('journal');
  assert.equal(await page.locator('.entry:enabled').count(), 1);
  await page.locator('.entry:enabled').click();
  await page.locator('.catch').waitFor();
  await page.reload();
  await click('journal');
  assert.equal(await page.locator('.entry:enabled').count(), 1);
  await click('clear');
  await click('confirm');
  assert.equal(await page.locator('.entry:enabled').count(), 0);
  await click('close');
  console.log('Passed keyboard and pointer catches, audio, pause, journal persistence and deletion');
  await click('settings');
  await page.locator('[data-setting=toggle]').check();
  await page.locator('[data-setting=reduced]').check();
  await click('close');
  await click('start');
  await click('button');
  await page.locator('#hold').click();
  await title('Tap to lower');
  await page.locator('#hold').click();
  await page.getByText('1 / 3 waves').waitFor();
  await click('pause');
  await click('home');
  assert.deepEqual(await tracks(), []);
  await click('settings');
  await page.locator('[data-setting=reduced]').uncheck();
  await click('close');
  await page.setViewportSize({ width: 390, height: 844 });
  await click('start');
  await click('motion');
  await snapshot('local-consent');
  assert.deepEqual(await tracks(), []);
  await click('agree');
  await page.locator('#self:visible').waitFor();
  await snapshot('motion');
  assert.deepEqual(await tracks(), ['live']);
  await click('stop');
  await title('Fishing paused');
  assert.deepEqual(await tracks(), ['ended']);
  await click('resume');
  await click('agree');
  await page.locator('#self:visible').waitFor();
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange'));
    delete document.hidden;
  });
  await title('Fishing paused');
  assert.deepEqual(await tracks(), ['ended', 'ended']);
  await click('home');
  await page.evaluate(() => {
    window.deny = true;
  });
  await click('start');
  await click('motion');
  await click('agree');
  await title('Camera off');
  await click('button');
  await isPlaying();
  await click('pause');
  await click('home');
  console.log('Passed tap controls, consent, stop, tab hiding and denied camera recovery');
  await page.evaluate(() => {
    window.deny = false;
  });
  await click('start');
  await click('spectra');
  await snapshot('updated-consent');
  await click('agree');
  assert.deepEqual(await tracks(), ['ended', 'ended']);
  await page.locator('#secret').fill('test-only');
  await click('agree');
  assert.deepEqual(await tracks(), ['ended', 'ended']);
  await page.locator('#consent').check();
  assert.equal(await page.locator('#record').isChecked(), false);
  await page.locator('#record').check();
  await page.setViewportSize({ width: 1280, height: 800 });
  await click('agree');
  await page.getByText('Adjust your position').waitFor();
  await snapshot('sdk-fixture');
  await page.getByText('1 / 3 waves').waitFor();
  await snapshot('wave-preview');
  await title('Fish caught!');
  await page.waitForTimeout(150);
  await page.getByText('Download demo video').waitFor();
  const filePromise = page.waitForEvent('download');
  await page.getByText('Download demo video').click();
  const file = await filePromise;
  assert.equal(file.suggestedFilename(), 'Stillwater-SmartSpectra.webm');
  const { stat } = await import('node:fs/promises');
  assert.ok((await stat(await file.path())).size > 8192);
  await file.delete();
  console.log('Passed opt-in capture and local download with test-only frames');
  assert.ok(observations.n >= 50);
  assert.equal(observations.releases, 1);
  assert.equal(observations.badFrames, 0);
  assert.deepEqual(await tracks(), ['ended', 'ended', 'ended']);
  const data = await page.evaluate(() => JSON.stringify(localStorage));
  assert.doesNotMatch(data, /test-only|measurements|signal|waveform|upperTrace|secret/);
  await click('home');
  await page.evaluate(() => {
    // Known image motion only. No software access to a physical camera.
    navigator.mediaDevices.getUserMedia = async () => {
      const c = document.createElement('canvas');
      c.width = 640;
      c.height = 480;
      const ctx = c.getContext('2d');
      const stream = c.captureStream(24);
      const t = performance.now();
      function render() {
        if (!stream.active) return;
        const height = 33 * Math.sin(((performance.now() - t) * 2 * Math.PI) / 2650);
        for (let j = -2; j <= 14; j++) {
          ctx.fillStyle = j % 2 ? '#fcbb5b' : '#372848';
          ctx.fillRect(0, Math.round(j * 40 + height), 640, 40);
        }
        requestAnimationFrame(render);
      }
      render();
      window.casts.push(stream);
      return stream;
    };
  });
  await click('start');
  await click('motion');
  await click('agree');
  await page.getByRole('heading', { name: 'Fish caught!' }).waitFor({ timeout: 19000 });
  assert.equal((await tracks()).at(-1), 'ended');
  assert.equal(observations.releases, 1);
  console.log('Passed local optical flow from moving test video to complete catch with no SDK session');
  assert.deepEqual(errors, []);
  console.log(
    'Passed Chrome test frames → loopback → fixture protobuf → real decoder → validation and catch → camera shutdown'
  );
  for (const file of ['/.env', '/server.mjs', '/package.json', '/lib/presage.mjs', '/.sound/foo.wav']) {
    const res = await fetch(url + file);
    assert.equal(res.status, 404);
  }
  const foreign = new WebSocket(url.replace('http:', 'ws:') + '/sense', {
    origin: 'https://example.org',
  });
  const [err] = await once(foreign, 'error');
  assert.match(err.message, /403/);
  const local = new WebSocket(url.replace('http:', 'ws:') + '/sense', { origin: url });
  await once(local, 'open');
  local.send(JSON.stringify({ type: 'start' }));
  const [msg] = await once(local, 'message');
  assert.match(JSON.parse(msg).message, /key/);
  local.close();
  console.log('Passed private file, cross-origin and missing key checks');
} finally {
  await browser.close();
  server.emit('shutdown');
  server.close();
}
