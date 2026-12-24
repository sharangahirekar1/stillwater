// Accept irregularly spaced samples in milliseconds and arbitrary trace units.
// All calibration state lives for a single cast. Only the game controls leave
// the adapter, never the input waveform or an inferred respiratory rate.
export class WaveControl {
  constructor(minSpan = 1e-7) {
    this.minSpan = minSpan;
    this.reset();
  }
  reset() {
    this.history = [];
    this.last = -Infinity;
    this.filtered = null;
    this.armed = false;
    this.lastLow = null;
    this.highAt = 0;
  }
  push(t, value) {
    if (!Number.isFinite(t) || !Number.isFinite(value) || t <= this.last) return null;
    if (t - this.last > 850) this.reset();
    const dt = t - this.last;
    this.last = t;
    this.filtered =
      this.filtered === null
        ? value
        : this.filtered + (value - this.filtered) * (1 - Math.exp(-dt / 190));
    const series = this.history;
    const change = series.length ? Math.abs(this.filtered - series.at(-1).y) : 0;
    series.push({ t, y: this.filtered, change });
    while (series[0].t < t - 11000) series.shift();
    const warmup = t - series[0].t;
    if (warmup < 2300 || series.length < 12) return { phase: 'settling', level: 0, cycle: false };
    const sorted = series.map((s) => s.y).sort((a, b) => a - b);
    const lo = sorted[Math.floor(sorted.length * 0.08)];
    const hi = sorted[Math.floor(sorted.length * 0.92)];
    const span = hi - lo;
    // A genuine excursion travels roughly two spans per cycle. Broadband
    // noise crosses the same thresholds repeatedly even when its amplitude
    // is tiny. Compare path length with the robust span, independent of units.
    const distance = series.reduce((total, s, i) => (i ? total + s.change : 0), 0);
    if (span < this.minSpan || distance > span * ((1.48 * warmup) / 1000 + 0.45)) {
      this.armed = false;
      this.lastLow = null;
      return { phase: 'still', level: 0, cycle: false };
    }
    const level = Math.min(1, Math.max(0, (this.filtered - lo) / span));
    let cycle = false;
    // A high crossing must follow a low. Require a sustained excursion in
    // both directions so isolated spikes and small ripples can't score.
    if (level < 0.28) {
      if (this.armed) {
        cycle = t - this.highAt >= 480 && t - this.lastLow >= 1650;
        this.armed = false;
        this.lastLow = t;
      }
      if (this.lastLow === null) this.lastLow = t;
    }
    if (!this.armed && level > 0.72 && this.lastLow !== null && t - this.lastLow >= 480) {
      this.highAt = t;
      this.armed = true;
    }
    return { level, phase: this.armed ? 'fall' : 'rise', cycle };
  }
}

// Vertical optical flow on the center of a small luma image. Compare clothing
// edges between consecutive frames. This is a motion switch, not a vital sign.
export class MotionControl {
  constructor() {
    this.wave = new WaveControl(0.65);
    this.position = 0;
    this.prev = null;
  }
  push(t, rgba, width, height) {
    const pixels = new Float32Array(width * height);
    for (let i = 0; i < pixels.length; i++)
      pixels[i] = 0.3 * rgba[i * 4] + 0.59 * rgba[i * 4 + 1] + 0.11 * rgba[i * 4 + 2];
    const last = this.prev;
    this.prev = pixels;
    if (!last) return null;
    let flow = 0,
      edges = 0,
      change = 0,
      n = 0;
    for (let y = Math.floor(height * 0.45); y < height - 2; y++)
      for (let x = Math.floor(width * 0.22); x < width * 0.78; x++) {
        const i = y * width + x;
        const dy = (pixels[i + width] - pixels[i - width] + last[i + width] - last[i - width]) / 4;
        const delta = pixels[i] - last[i];
        if (Math.abs(dy) > 5) {
          flow += dy * delta;
          edges += dy * dy;
        }
        change += Math.abs(delta);
        n++;
      }
    if (edges < n * 2 || change / n > 32) {
      this.wave.reset();
      this.position = 0;
      return { phase: 'position', level: 0, cycle: false };
    }
    this.position = 0.989 * this.position + Math.max(-1.6, Math.min(1.6, flow / edges));
    return this.wave.push(t, this.position);
  }
}
