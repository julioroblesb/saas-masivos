import http from 'node:http';
import { timingSafeEqual } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { Registry, BridgeError } from './registry.mjs';

function authenticated(received, expected) {
  if (typeof received !== 'string') return false;
  const a = Buffer.from(received), b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}
async function bodyJson(request) {
  const chunks = []; let bytes = 0;
  for await (const chunk of request) { bytes += chunk.length; if (bytes > 131_072) throw new BridgeError(413, 'Petición demasiado grande'); chunks.push(chunk); }
  let body;
  try { body = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'); } catch { throw new BridgeError(400, 'JSON no válido'); }
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new BridgeError(400, 'Objeto JSON requerido');
  return body;
}
export function createServer({ registry, apiKey, basePath = '/renova' }) {
  if (!apiKey || apiKey.length < 32) throw new Error('A private API key is required');
  return http.createServer({ requestTimeout: 25_000, headersTimeout: 10_000 }, async (request, response) => {
    response.setHeader('cache-control', 'no-store'); response.setHeader('content-type', 'application/json');
    const reply = (status, value) => { response.writeHead(status); response.end(JSON.stringify(value)); };
    try {
      const url = new URL(request.url, 'http://localhost');
      if (basePath && url.pathname !== basePath && !url.pathname.startsWith(basePath + '/')) return reply(404, { error: 'Not found' });
      const route = url.pathname.slice(basePath.length) || '/';
      if (route === '/healthz' && request.method === 'GET') return reply(200, { status: 'ok' });
      if (!authenticated(request.headers.apikey, apiKey)) return reply(401, { error: 'Unauthorized' });
      if (route === '/health' && request.method === 'GET') return reply(200, { status: 'ok', provider: 'renova-baileys', active: registry.activeCount(), maxActive: registry.maxActive, rssMB: Math.round(process.memoryUsage().rss / 1048576) });
      if (route === '/instance/create' && request.method === 'POST') {
        const body = await bodyJson(request); return reply(200, await registry.create(body.instanceName));
      }
      const match = /^\/(instance\/(connectionState|connect|logout|delete)|webhook\/set|message\/(sendText|sendMedia))\/([a-zA-Z0-9_-]{1,120})$/.exec(route);
      if (!match) return reply(404, { error: 'Not found' });
      const operation = match[1], name = match[4];
      if (operation === 'instance/connectionState' && request.method === 'GET') return reply(200, await registry.state(name));
      if (operation === 'instance/connect' && request.method === 'GET') return reply(200, await registry.qr(name));
      if (operation === 'webhook/set' && request.method === 'POST') return reply(200, await registry.configure(name, (await bodyJson(request)).webhook));
      if (operation.startsWith('message/') && request.method === 'POST') return reply(200, await registry.send(name, await bodyJson(request), operation.endsWith('sendMedia')));
      if (request.method === 'DELETE' && ['instance/logout', 'instance/delete'].includes(operation)) return reply(200, await registry.logout(name, operation.endsWith('delete')));
      return reply(405, { error: 'Method not allowed' });
    } catch (error) {
      const status = error instanceof BridgeError ? error.status : 503;
      if (status === 503) console.warn(JSON.stringify({ event: 'provider.request_failed', code: error.code || 'UNAVAILABLE' }));
      reply(status, { error: error instanceof BridgeError ? error.message : 'Servicio de WhatsApp no disponible temporalmente' });
    }
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { runtime } = await import('./runtime.mjs');
  const log = (event, metadata = {}) => console.log(JSON.stringify({ event, ...metadata }));
  const registry = new Registry({ root: process.env.STATE_DIR, runtime, webhookOrigin: process.env.APP_ORIGIN, mediaOrigin: process.env.MEDIA_ORIGIN, maxActive: Number(process.env.MAX_ACTIVE_SESSIONS || 3), log });
  await registry.restore();
  const server = createServer({ registry, apiKey: process.env.API_KEY, basePath: process.env.BASE_PATH || '/renova' });
  server.listen(Number(process.env.PORT || 3003), '127.0.0.1', () => log('provider.listening'));
  for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, async () => { server.close(); await registry.shutdown(); process.exit(0); });
}
