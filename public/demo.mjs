// The recorder only sees the game artwork and normalized float trail.
// Never capture a screen, document, camera preview, camera stream or microphone.
export const canRecord = !!(
  globalThis.MediaRecorder &&
  HTMLCanvasElement.prototype.captureStream &&
  MediaRecorder.isTypeSupported('video/webm')
);

export class CastRecorder {
  constructor() {
    const canvas = document.createElement('canvas');
    canvas.width = 1280;
    canvas.height = 720;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.ctx.imageSmoothingEnabled = false;
    this.ctx.textAlign = 'center';
    this.data = [];
    this.stream = canvas.captureStream(24);
    try {
      this.recorder = new MediaRecorder(this.stream, {
        mimeType: 'video/webm',
        videoBitsPerSecond: 3500000,
      });
      this.recorder.ondataavailable = (event) => {
        if (!this.discard && event.data.size) this.data.push(event.data);
      };
      this.recorder.onerror = () => this.cancel();
      this.recorder.onstop = () => {
        this.stream.getTracks().forEach((track) => track.stop());
        if (!this.discard && this.data.length && this.saved) {
          this.saved(new Blob(this.data, { type: 'video/webm' }));
        }
        this.data = [];
      };
      this.recorder.start(1000);
    } catch (e) {
      this.stream.getTracks().forEach((track) => track.stop());
      throw e;
    }
  }
  text(value, x, y, size, color = '#372441') {
    this.ctx.font = size + 'px Jersey, sans-serif';
    this.ctx.fillStyle = color;
    this.ctx.fillText(value, x, y);
  }
  box(x, y, width, height, color) {
    this.ctx.fillStyle = color;
    this.ctx.beginPath();
    this.ctx.roundRect(x, y, width, height, 10);
    this.ctx.fill();
    this.ctx.strokeStyle = '#372441';
    this.ctx.lineWidth = 4;
    this.ctx.stroke();
  }
  paint(count, cue) {
    if (this.discard || this.saved) return;
    const ctx = this.ctx,
      lake = document.getElementById('lake'),
      scene = document.getElementById('scene');
    if (!lake.naturalWidth) return;
    const portrait = scene.width < scene.height;
    const w = portrait ? Math.round((720 * scene.width) / scene.height) : 1280;
    const x = (1280 - w) / 2;
    ctx.fillStyle = '#332444';
    ctx.fillRect(0, 0, 1280, 720);
    ctx.drawImage(lake, x, 0, w, 720);
    ctx.drawImage(scene, x, 0, w, 720);
    const center = portrait ? 1030 : 640;
    const y = portrait ? 240 : 30;
    this.box(center - 200, y, 400, 184, '#fff2c9');
    this.text('Presage SmartSpectra', center, y + 34, 35);
    this.text('Chest movement  /  upperTrace', center, y + 59, 23, '#7b3c45');
    ctx.fillStyle = '#382947';
    ctx.fillRect(center - 180, y + 72, 360, 46);
    ctx.drawImage(document.getElementById('trace'), center - 180, y + 72);
    this.text(count + ' / 3 waves', center, y + 157, 36);
    const logo = document.querySelector('h1 img');
    if (logo.naturalWidth)
      ctx.drawImage(
        logo,
        portrait ? 58 : 30,
        portrait ? 301 : 33,
        portrait ? 314 : 255,
        portrait ? 67 : 54
      );
    this.box(410, 617, 460, 66, '#ffcf5a');
    this.text(cue, 640, 660, 38);
  }
  finish(fish, length, saved) {
    if (this.discard) return;
    this.saved = saved;
    const ctx = this.ctx;
    const end = () => {
      this.box(410, 617, 460, 66, '#ffcf5a');
      this.text('Caught ' + fish + '  ·  ' + length + ' cm', 640, 660, 38);
      ctx.fillStyle = '#372441';
      ctx.fillRect(439, 686, 402, 34);
      this.text('Camera off  ·  Added to Fish Journal', 640, 710, 26, '#fff2c9');
    };
    end();
    this.timer = setTimeout(() => {
      end();
      if (this.recorder.state !== 'inactive') this.recorder.stop();
    }, 2000);
  }
  cancel() {
    clearTimeout(this.timer);
    this.discard = true;
    this.data = [];
    if (this.recorder.state !== 'inactive') this.recorder.stop();
    this.stream.getTracks().forEach((track) => track.stop());
  }
}
