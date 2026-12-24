import test from 'node:test';
import assert from 'node:assert/strict';
import { WaveControl, MotionControl } from '../public/signal.mjs';
import { PresageInput, PACKET_BYTES } from '../lib/presage.mjs';
import * as api from '@smartspectra/node-sdk';
import { Metrics } from '@smartspectra/node-sdk/messages';

test('real SDK loads and accepts custom input configuration without starting a session', async () => {
  const native = new PresageInput(
    api,
    '',
    () => {},
    () => {}
  );
  native.sdk.useCustomInput(api.FrameTransform.kNone);
  assert.equal(api.SmartSpectraSDK.version, '3.5.0');
  await native.close();
});
test('trace oscillations score consistently across amplitudes, offsets and frame rates', () => {
  for (const [period, offset, amplitude, dt] of [
    [2800, 0, 1, 33],
    [4000, -37, 0.003, 66],
    [7600, 95, 9700, 41],
  ]) {
    const ctrl = new WaveControl();
    let count = 0;
    for (let t = 0; t < period * 5; t += dt) {
      const r = ctrl.push(t, offset + amplitude * Math.sin((t * 2 * Math.PI) / period));
      assert.ok(r.level >= 0 && r.level <= 1);
      if (r.cycle) count++;
    }
    assert.equal(count, 4);
  }
});
test('no waves from static frames, stale timestamps or single-frame glitches', () => {
  const ctrl = new WaveControl();
  for (let t = 0; t < 12000; t += 40) {
    assert.ok(!ctrl.push(t, t === 4800 ? 5 : 0).cycle);
  }
  assert.equal(ctrl.push(100, 1), null);
  assert.equal(ctrl.push(13000, NaN), null);
  assert.equal(ctrl.push(14000, 0.5).phase, 'settling');
});
test('white noise cannot earn a catch even if it spans the adaptive range', () => {
  const ctrl = new WaveControl();
  let seed = 514;
  for (let t = 0; t < 60000; t += 40) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    assert.equal(ctrl.push(t, (seed / 2 ** 32) * 0.002).cycle, false);
  }
});
test('local motion reacts to vertical motion of actual pixels, then stops on a blank frame', () => {
  const control = new MotionControl();
  let n = 0;
  const width = 128,
    height = 96,
    rgba = new Uint8ClampedArray(width * height * 4);
  for (let t = 0; t <= 16000; t += 50) {
    const shift = 6 * Math.sin((t / 3600) * 2 * Math.PI);
    for (let y = 0; y < height; y++)
      rgba.fill(126 + 95 * Math.cos((y + shift) * 0.4), 4 * y * width, 4 * (y + 1) * width);
    if (control.push(t, rgba, width, height)?.cycle) n++;
  }
  assert.ok(n >= 3 && n < 5);
  rgba.fill(0);
  assert.equal(control.push(16050, rgba, width, height).phase, 'position');
});
test('SDK adapter decodes real protobuf packets, gates invalid samples and tears down once', async () => {
  const events = {},
    calls = [],
    output = [];
  let config;
  class Fixture {
    constructor(options) {
      config = options;
    }
    on(type, cb) {
      events[type] = cb;
    }
    useCustomInput(x) {
      calls.push(['custom', x]);
    }
    start() {
      calls.push('start');
    }
    sendFrame(b, ...args) {
      calls.push([b.length, ...args]);
    }
    async stopAsync() {
      calls.push('stop');
    }
    async destroy() {
      calls.push('destroy');
    }
  }
  const input = new PresageInput(
    { ...api, SmartSpectraSDK: Fixture },
    'test',
    (o) => output.push(o),
    assert.fail
  );
  input.start();
  assert.equal(config.enableTelemetry, false);
  assert.deepEqual(config.requestedMetrics, [api.MetricType.CHEST_BREATHING]);
  const frame = Buffer.alloc(PACKET_BYTES);
  frame.writeDoubleLE(1e12);
  assert.equal(input.frame(frame), true);
  assert.equal(input.frame(frame), false);
  assert.equal(input.frame(Buffer.alloc(0)), false);
  assert.deepEqual(calls.at(-1), [640 * 480 * 4, 640, 480, 2560, api.PixelFormat.kRGBA, 1e12]);
  const send = (t) =>
    events.metrics(
      Metrics.encode({
        breathing: {
          upperTrace: [
            { timestamp: 1e12 + t * 1000, value: Math.sin((t * Math.PI) / 2000), stable: false },
          ],
        },
      }).finish()
    );
  for (let t = 0; t < 16000; t += 50) send(t);
  assert.equal(output.filter((o) => o.cycle).length, 3);
  events.validationStatus(api.ValidationCode.kMultipleFacesFound, 1e12 + 16e6);
  const size = output.length;
  for (let t = 16000; t < 24000; t += 50) send(t);
  assert.equal(output.length, size);
  events.validationStatus(0, 1e12 + 24e6);
  send(24000);
  assert.equal(output.at(-1).phase, 'settling');
  await input.close();
  await input.close();
  assert.deepEqual(calls.slice(-2), ['stop', 'destroy']);
});
