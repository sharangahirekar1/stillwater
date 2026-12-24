import { WaveControl } from '../public/signal.mjs';

export const WIDTH = 640,
  HEIGHT = 480;
export const PACKET_BYTES = 8 + WIDTH * HEIGHT * 4;
export const errorHints = {
  2: 'SmartSpectra could not verify this key. Check your Presage key and connection.',
  3: 'SmartSpectra could not start chest tracking with this configuration.',
  4: 'The Presage account has no credits left.',
  5: 'SmartSpectra needs an internet connection. Check your network.',
  6: 'Presage is temporarily unavailable. Please try again later.',
  7: 'The camera is unavailable. Close other camera apps and try again.',
  13: 'This key does not include the SmartSpectra chest movement metric.',
  14: 'The camera is too slow for SmartSpectra. Close other apps and try again.',
};
const hints = {
  1: 'Move your face into the frame.',
  2: 'Only one person should be in view.',
  3: 'Center your face in the preview.',
  4: 'Adjust your distance from the camera.',
  5: 'Add some light in front of you.',
  6: 'Move away from direct light.',
  7: 'Move back until your upper chest is visible.',
  10: 'The camera is adjusting to the light.',
  11: 'Close other apps to improve the frame rate.',
  12: 'Sit comfortably and keep the camera still.',
  13: 'Move a little farther from the camera.',
  14: 'Move a little closer to the camera.',
  15: 'Lower your face in the frame.',
  16: 'Raise your face in the frame.',
  17: 'Look toward the camera.',
};

export class PresageInput {
  constructor(api, key, send, fail) {
    this.api = api;
    this.send = send;
    this.fail = fail;
    this.wave = new WaveControl();
    this.lastFrame = 0;
    this.invalidSince = 0;
    this.after = 0;
    this.closed = false;
    this.sdk = new api.SmartSpectraSDK({
      apiKey: key,
      requestedMetrics: [api.MetricType.CHEST_BREATHING],
      enableTelemetry: false,
      enableAccumulatedOutput: false,
      logLevel: api.SmartSpectraLogLevel.kNone,
    });
  }
  start() {
    this.sdk.on('error', (code) => {
      if (!this.closed) this.fail(code);
    });
    this.sdk.on('validationStatus', (code, ts) => {
      if (this.closed) return;
      if (code !== this.api.ValidationCode.kOk) {
        this.invalidSince = ts || 1;
        this.wave.reset();
        this.send({ type: 'hint', message: hints[code] || 'Keep your face and chest in view.' });
      } else if (this.invalidSince) {
        this.invalidSince = 0;
        this.after = ts;
        this.send({ type: 'hint', message: '' });
      }
    });
    this.sdk.on('metrics', (buf) => {
      if (this.closed || this.invalidSince) return;
      try {
        const trace = this.api.decodeMetrics(buf).breathing?.upperTrace ?? [];
        let out = null,
          cycle = false;
        for (const sample of trace) {
          const ts = Number(sample.timestamp);
          if (ts < this.after) continue;
          // Trace stable is inherited from breathing RATE (not requested).
          // A waveform gesture uses validation and motion bounds instead.
          const update = this.wave.push(ts / 1000, sample.value);
          if (update) {
            out = update;
            cycle ||= out.cycle;
          }
        }
        if (out) this.send({ type: 'control', ...out, cycle });
      } catch {
        this.fail(8);
      }
    });
    this.sdk.useCustomInput(this.api.FrameTransform.kNone);
    this.sdk.start();
  }
  frame(packet) {
    if (this.closed || packet.length !== PACKET_BYTES) return false;
    const ts = packet.readDoubleLE(0);
    if (!Number.isSafeInteger(ts) || ts <= this.lastFrame) return false;
    this.lastFrame = ts;
    this.sdk.sendFrame(packet.subarray(8), WIDTH, HEIGHT, WIDTH * 4, this.api.PixelFormat.kRGBA, ts);
    return true;
  }
  async close() {
    if (this.closed) return;
    this.closed = true;
    this.wave.reset();
    try {
      await this.sdk.stopAsync();
    } finally {
      await this.sdk.destroy();
    }
  }
}
