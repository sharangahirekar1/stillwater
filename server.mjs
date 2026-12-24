import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { extname, resolve } from 'node:path';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { WebSocketServer, WebSocket } from 'ws';
import { PresageInput, errorHints, PACKET_BYTES } from './lib/presage.mjs';

const root = fileURLToPath(new URL('./public/', import.meta.url));
const env = fileURLToPath(new URL('./.env', import.meta.url));
if (existsSync(env)) process.loadEnvFile(env);
const types = {
  '.html': 'text/html',
  '.mjs': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.mp3': 'audio/mpeg',
};
const fonts = {};
for (const name of ['jersey-10', 'pixelify-sans', 'nunito']) {
  const weight = name === 'jersey-10' ? 400 : 600;
  fonts['/fonts/' + name + '.woff2'] = fileURLToPath(
    new URL(
      './node_modules/@fontsource/' + name + '/files/' + name + '-latin-' + weight + '-normal.woff2',
      import.meta.url
    )
  );
}

export function buildServer({
  key = process.env.SMARTSPECTRA_API_KEY?.trim(),
  loadSDK = () => import('@smartspectra/node-sdk'),
} = {}) {
  const allowed = (host) =>
    ['localhost', '127.0.0.1'].some((name) => host === name + ':' + server.address()?.port);
  const server = createServer(async (req, res) => {
    function finish(code, body, type = 'text/plain') {
      res.writeHead(code, {
        'Content-Type': type,
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
        'Referrer-Policy': 'no-referrer',
        'Permissions-Policy': 'camera=(self), microphone=()',
        'Content-Security-Policy':
          "default-src 'self'; connect-src 'self' ws://127.0.0.1:* ws://localhost:*; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'none'",
      });
      res.end(body);
    }
    if (!allowed(req.headers.host) || req.method !== 'GET') return finish(403, 'Forbidden');
    try {
      const path = new URL(req.url, 'http://localhost').pathname;
      if (path === '/api/config')
        return finish(200, JSON.stringify({ configured: Boolean(key) }), 'application/json');
      const file = Object.hasOwn(fonts, path)
        ? fonts[path]
        : resolve(root, '.' + (path === '/' ? '/index.html' : path));
      const type = types[extname(file)];
      if (!type || (!file.startsWith(root) && !Object.hasOwn(fonts, path)))
        return finish(404, 'Not found');
      finish(200, await readFile(file), type);
    } catch {
      finish(404, 'Not found');
    }
  });
  const ws = new WebSocketServer({ noServer: true, maxPayload: PACKET_BYTES, perMessageDeflate: false });
  server.on('upgrade', (req, socket, head) => {
    const host = req.headers.host;
    if (!allowed(host) || req.headers.origin !== 'http://' + host || req.url !== '/sense') {
      socket.end('HTTP/1.1 403 Forbidden\r\n\r\n');
      return;
    }
    ws.handleUpgrade(req, socket, head, (s) => ws.emit('connection', s));
  });
  let owner = null;
  ws.on('connection', (socket) => {
    let input,
      started = false,
      closed = false,
      last = Date.now();
    const send = (item) => {
      if (!closed && socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(item));
    };
    const end = async () => {
      if (closed) return;
      closed = true;
      clearInterval(timer);
      socket.close();
      try {
        await input?.close();
      } catch {
      } finally {
        if (owner === socket) owner = null;
      }
    };
    const fail = (code, custom) => {
      send({
        type: 'error',
        message:
          custom ||
          errorHints[code] ||
          'SmartSpectra could not process the camera. Check your connection and try again.',
      });
      void end();
    };
    const timer = setInterval(() => {
      if (Date.now() - last > 12000) fail(7);
    }, 1000);
    socket.on('close', end);
    socket.on('error', end);
    socket.on('message', async (packet, binary) => {
      if (closed) return;
      try {
        if (binary) {
          if (!input?.frame(packet)) return fail(8);
          last = Date.now();
          return;
        }
        if (started || packet.length > 1024) return fail(3);
        const request = JSON.parse(packet.toString());
        if (request.type !== 'start') return fail(3);
        const secret = key || (typeof request.key === 'string' && request.key.trim());
        if (!secret) return fail(2, 'A Presage API key is required for SmartSpectra.');
        if (owner)
          return fail(0, 'SmartSpectra is busy with another cast. Wait a moment and try again.');
        owner = socket;
        started = true;
        let api;
        try {
          api = await loadSDK();
        } catch {
          return fail(
            0,
            'The SmartSpectra native runtime is unavailable. Check your platform and installation.'
          );
        }
        if (closed) return;
        input = new PresageInput(api, secret, send, fail);
        input.start();
        last = Date.now();
        send({ type: 'ready' });
      } catch (e) {
        fail(e.code);
      }
    });
  });
  server.on('shutdown', () => {
    for (const client of ws.clients) client.terminate();
  });
  return server;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const server = buildServer();
  server.listen(Number(process.env.PORT || 5173), '127.0.0.1', () => {
    console.log('Stillwater is ready at http://127.0.0.1:' + server.address().port);
  });
  for (const signal of ['SIGINT', 'SIGTERM'])
    process.once(signal, () => {
      server.emit('shutdown');
      server.close();
    });
}
