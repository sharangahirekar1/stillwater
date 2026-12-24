import { MotionControl } from './signal.mjs';

const tips = {
  NotAllowedError:
    'Camera access was denied. Allow camera access in your browser or play with the button.',
  NotFoundError: 'No camera was found. Connect a webcam or play with the button.',
  NotReadableError: 'The camera is busy. Close other camera apps or play with the button.',
  OverconstrainedError: 'This camera does not support the requested video settings.',
};
export class Camera {
  constructor(video, onSignal, onError) {
    this.video = video;
    this.onSignal = onSignal;
    this.onError = onError;
    this.closed = false;
  }
  async start(mode, key) {
    if (!navigator.mediaDevices?.getUserMedia)
      return this.fail('Camera access needs a supported browser on localhost.');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 640 },
          height: { ideal: 480 },
          facingMode: 'user',
          frameRate: { ideal: 30, max: 30 },
        },
        audio: false,
      });
      if (this.closed) {
        for (const track of stream.getTracks()) track.stop();
        return;
      }
      this.stream = stream;
      const track = stream.getVideoTracks()[0];
      track.onended = () => this.fail('Your camera disconnected.');
      this.video.srcObject = stream;
      await this.video.play();
      if (this.closed) return;
      if (mode === 'motion') {
        this.motion = new MotionControl();
        this.capture();
        return;
      }
      this.onSignal({ type: 'opened' });
      const socket = (this.socket = new WebSocket('ws://' + location.host + '/sense'));
      socket.onopen = () => {
        socket.send(JSON.stringify({ type: 'start', key }));
        key = '';
      };
      socket.onmessage = (event) => {
        if (this.closed) return;
        const data = JSON.parse(event.data);
        if (data.type === 'ready') this.capture();
        else if (data.type === 'error') this.fail(data.message);
        else this.onSignal(data);
      };
      socket.onclose = () => this.fail('The connection to the local SmartSpectra server closed.');
      socket.onerror = () =>
        this.fail('Could not reach SmartSpectra. Start the local server and try again.');
      this.timer = setTimeout(
        () => this.fail('SmartSpectra took too long to start. Check your connection.'),
        20000
      );
    } catch (e) {
      this.fail(tips[e.name] || 'The camera could not start. Check your permissions and try again.');
    }
  }
  capture() {
    clearTimeout(this.timer);
    const video = this.video;
    const canvas = document.createElement('canvas');
    const width = (canvas.width = this.motion ? 128 : 640);
    const height = (canvas.height = this.motion ? 96 : 480);
    const ctx = canvas.getContext('2d', { willReadFrequently: true, alpha: false });
    this.onSignal({ type: 'ready' });
    let last = 0;
    const capture = (now, metadata) => {
      if (this.closed) return;
      const timestamp =
        metadata?.mediaTime != null ? metadata.mediaTime * 1000 : video.currentTime * 1000;
      if (timestamp > last && (this.motion || this.socket?.bufferedAmount < width * height * 4 * 2)) {
        last = timestamp;
        const ratio = Math.min(video.videoWidth / width, video.videoHeight / height);
        ctx.drawImage(
          video,
          (video.videoWidth - width * ratio) / 2,
          (video.videoHeight - height * ratio) / 2,
          width * ratio,
          height * ratio,
          0,
          0,
          width,
          height
        );
        const rgba = ctx.getImageData(0, 0, width, height).data;
        if (this.motion) {
          const signal = this.motion.push(timestamp, rgba, width, height);
          if (signal) this.onSignal({ type: 'control', ...signal });
        } else if (this.socket?.readyState === WebSocket.OPEN) {
          // Wall-clock anchored, monotonically increasing media timestamps.
          this.epoch ??= Date.now() - timestamp;
          const packet = new Uint8Array(rgba.byteLength + 8);
          new DataView(packet.buffer).setFloat64(0, Math.round((this.epoch + timestamp) * 1000), true);
          packet.set(rgba, 8);
          this.socket.send(packet);
        }
      }
      if (!this.closed) schedule();
    };
    const schedule = () => {
      this.frame = video.requestVideoFrameCallback
        ? video.requestVideoFrameCallback(capture)
        : requestAnimationFrame(capture);
    };
    schedule();
  }
  fail(message) {
    if (!this.closed) {
      this.stop();
      this.onError(message);
    }
  }
  stop() {
    this.closed = true;
    clearTimeout(this.timer);
    if (this.frame != null) {
      if (this.video.cancelVideoFrameCallback) this.video.cancelVideoFrameCallback(this.frame);
      else cancelAnimationFrame(this.frame);
    }
    this.stream?.getTracks().forEach((track) => {
      track.onended = null;
      track.stop();
    });
    this.video.srcObject = null;
    this.socket?.close();
    this.motion = null;
    this.stream = null;
    this.socket = null;
  }
}
