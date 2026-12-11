// Local external-provider simulator. Never sends WhatsApp or calls a network API.
import http from 'node:http';
const states = new Map();
let sent = 0;
const deliveries = [];
const qr =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j1L0AAAAASUVORK5CYII=';
http
  .createServer(async (req, res) => {
    const path = new URL(req.url, 'http://127.0.0.1').pathname;
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const body = chunks.length ? JSON.parse(Buffer.concat(chunks)) : {};
    const respond = (status, value) => {
      res.writeHead(status, { 'content-type': 'application/json' });
      res.end(JSON.stringify(value));
    };
    if (path === '/health') return respond(200, { fixture: true });
    if (path === '/fixture/state') return respond(200, { sent, deliveries });
    if (path.startsWith('/fixture/open/')) {
      states.set(path.split('/').at(-1), 'open');
      return respond(200, { fixture: true });
    }
    if (req.headers.apikey !== 'local-provider-fixture-key')
      return respond(401, { message: 'Invalid fixture key' });
    if (path === '/instance/create') {
      if (states.has(body.instanceName))
        return respond(409, { message: 'Instance already exists' });
      states.set(body.instanceName, 'connecting');
      return respond(200, { qrcode: { base64: qr } });
    }
    const name = path.split('/').at(-1);
    if (!states.has(name)) return respond(404, { message: 'Instance not found' });
    if (path.startsWith('/instance/connectionState/'))
      return respond(200, { instance: { state: states.get(name) } });
    if (path.startsWith('/instance/connect/')) return respond(200, { base64: qr });
    if (path.startsWith('/webhook/set/')) return respond(200, { success: true });
    if (path.startsWith('/instance/logout/')) {
      states.set(name, 'close');
      return respond(200, { success: true });
    }
    if (path.startsWith('/instance/delete/')) {
      states.delete(name);
      return respond(200, { success: true });
    }
    if (path.startsWith('/message/send')) {
      sent++;
      deliveries.push({ path, body });
      return respond(200, { key: { id: `local-receipt-${sent}` } });
    }
    return respond(404, { message: 'Unsupported fixture route' });
  })
  .listen(3199, '127.0.0.1');
