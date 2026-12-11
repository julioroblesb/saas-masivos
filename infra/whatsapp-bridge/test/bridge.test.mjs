import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, access, readFile, writeFile, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { Registry } from '../registry.mjs';
import { createServer } from '../server.mjs';
import { withMedia, MAX_MEDIA_BYTES } from '../media.mjs';

const company = '11111111-1111-4111-8111-111111111111';
const other = '22222222-2222-4222-8222-222222222222';
const key = 'test-only-key-'.repeat(4);
const hook = id => ({ url: 'https://www.crmrenova.com/api/wa/webhook', headers: { 'X-Company-ID': id, 'X-Evolution-Webhook-Secret': key } });
async function setup(t, options = {}) {
  const root = await mkdtemp(path.join(tmpdir(), 'renova-bridge-test-'));
  const calls = [], deliveries = [], events = [];
  const runtime = { async connect(dir, cb) {
    calls.push({ dir, cb });
    await mkdir(dir, { recursive: true });
    await cb.qr('data:image/png;base64,test');
    return { end() {}, async logout() { events.push('logout'); }, async send(jid, content) { deliveries.push({ jid, content }); return { key: { id: 'receipt' } }; } };
  } };
  const registry = new Registry({ root, runtime, webhookOrigin: 'https://www.crmrenova.com', mediaOrigin: 'https://tenant.supabase.co', fetcher: async (_url, request) => { events.push(JSON.parse(request.body)); return { ok: true }; }, ...options });
  t.after(async () => { await registry.shutdown(); for (const item of registry.items.values()) await item.flushing; await rm(root, { recursive: true, force: true }); });
  return { root, registry, calls, deliveries, events };
}

test('concurrent creation has one socket and isolated tenant directories', async t => {
  const { registry, calls } = await setup(t);
  const results = await Promise.all(Array.from({ length: 10 }, () => registry.create('company_one')));
  assert.equal(calls.length, 1);
  assert.ok(results.every(x => x.base64.startsWith('data:image/png')));
  await registry.create('company_two');
  assert.notEqual(calls[0].dir, calls[1].dir);
  await assert.rejects(registry.create('../lr-wa-technical-state'), e => e.status === 400);
});

test('HTTP authentication, prefix, method and Evolution response contracts', async t => {
  const { registry } = await setup(t);
  const server = createServer({ registry, apiKey: key });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => { server.closeAllConnections(); server.close(resolve); }));
  const base = `http://127.0.0.1:${server.address().port}`;
  const request = (route, method = 'GET', body, secret = key) => fetch(base + route, { method, headers: { apikey: secret, 'content-type': 'application/json' }, ...(body ? { body: JSON.stringify(body) } : {}) });
  assert.equal((await request('/renova/healthz', 'GET', null, '')).status, 200);
  assert.equal((await request('/renova/health', 'GET', null, 'wrong')).status, 401);
  assert.equal((await request('/health')).status, 404);
  const response = await request('/renova/instance/create', 'POST', { instanceName: 'company_one' });
  assert.equal(response.status, 200);
  assert.equal((await response.json()).instance.state, 'connecting');
  assert.equal((await request('/renova/instance/connectionState/company_one', 'DELETE')).status, 405);
  assert.equal((await request('/renova/instance/connectionState/missing')).status, 404);
  assert.equal((await request('/renova/instance/delete/company_one', 'DELETE')).status, 200);
  assert.equal((await request('/renova/instance/connectionState/company_one')).status, 404);
});

test('webhooks bind a tenant and reject foreign hosts and reassignment', async t => {
  const { registry, calls, events } = await setup(t);
  await registry.create('one');
  await assert.rejects(registry.configure('one', { ...hook(company), url: 'http://127.0.0.1/api/wa/webhook' }), e => e.status === 400);
  await registry.configure('one', hook(company));
  await assert.rejects(registry.configure('one', hook(other)), e => e.status === 409);
  await calls[0].cb.open('51987654321');
  await registry.flush(await registry.load('one'));
  assert.equal((await registry.state('one')).instance.state, 'open');
  assert.ok(events.some(x => x.data?.phoneNumber === '51987654321'));
  await registry.flush(await registry.load('one')); // An idle timer must not freeze future flushes.
  await calls[0].cb.message({ id: 'inbound', remoteJid: '51999000000@s.whatsapp.net', fromMe: false });
  await calls[0].cb.message({ id: 'outbound', remoteJid: '51999000000@s.whatsapp.net', fromMe: true });
  await registry.flush(await registry.load('one'));
  assert.ok(events.some(x => x.data?.key?.id === 'inbound'));
  assert.ok(!events.some(x => x.data?.key?.id === 'outbound'));
  assert.equal((await registry.load('one')).outbox.length, 0);
});

test('sending requires a connected socket and tenant-owned storage', async t => {
  const { registry, calls, deliveries } = await setup(t);
  await registry.create('one');
  await registry.configure('one', hook(company));
  await assert.rejects(registry.send('one', { number: '51999000000', text: 'test' }), e => e.status === 409);
  await calls[0].cb.open('51987654321');
  assert.equal((await registry.send('one', { number: '51999000000', text: 'test' })).key.id, 'receipt');
  const media = { number: '51999000000', mediatype: 'image', media: `https://tenant.supabase.co/storage/v1/object/public/spa-media/${company}/care.png` };
  await registry.send('one', media, true);
  for (const url of ['http://127.0.0.1/private', media.media.replace(company, other), media.media.replace('care.png', '%2e%2e/private'), media.media.replace('care.png', 'nested%2fprivate')])
    await assert.rejects(registry.send('one', { ...media, media: url }, true), e => e.status === 400);
  assert.equal(deliveries.length, 2);
});

test('capacity limits new sockets without disconnecting existing businesses', async t => {
  const { registry, calls } = await setup(t, { maxActive: 1 });
  await registry.create('one');
  await assert.rejects(registry.create('two'), e => e.status === 503);
  assert.equal(calls.length, 1);
  await registry.pause(await registry.load('one'));
  await registry.create('two');
  assert.equal(calls.length, 2);
});

test('logout revokes the socket and deletion preserves other tenants', async t => {
  const { registry, calls, root, events } = await setup(t);
  await registry.create('one'); await registry.create('two');
  await calls[0].cb.open('51987654321');
  await registry.logout('one', true);
  assert.ok(events.includes('logout'));
  await assert.rejects(access(path.join(root, 'one')));
  await access(path.join(root, 'two', 'instance.json'));
  await calls[0].cb.open('51987654321'); // A stale callback cannot resurrect a deleted tenant.
  await assert.rejects(access(path.join(root, 'one')));
});

test('registered sessions restore and failed webhooks persist until retry', async t => {
  let succeeds = false;
  const { registry, calls, root } = await setup(t, { fetcher: async () => ({ ok: succeeds, status: 503 }) });
  await registry.create('one');
  await registry.configure('one', hook(company));
  const item = await registry.load('one');
  await registry.flush(item);
  assert.equal(JSON.parse(await readFile(path.join(root, 'one', 'outbox.json'))).length, 1);
  await writeFile(path.join(root, 'one', 'auth', 'creds.json'), JSON.stringify({ registered: true }));
  await registry.shutdown(); registry.items.clear(); registry.stopping = false;
  await registry.restore();
  assert.equal(calls.length, 2);
  await registry.flush(await registry.load('one'));
  succeeds = true;
  await registry.flush(await registry.load('one'));
  assert.equal(JSON.parse(await readFile(path.join(root, 'one', 'outbox.json'))).length, 0);
});

test('media download rejects oversize data and redirect responses before sending', async () => {
  let sent = false;
  const content = { type: 'image', url: 'https://tenant.supabase.co/test' };
  const send = async () => { sent = true; };
  await assert.rejects(withMedia(content, '', send, async () => new Response('x', { headers: { 'content-length': String(MAX_MEDIA_BYTES + 1) } })), e => e.status === 413);
  await assert.rejects(withMedia(content, '', send, async () => new Response('', { status: 302 })), e => e.status === 400);
  assert.equal(sent, false);
  const result = await withMedia(content, '', async file => { assert.equal(await readFile(file, 'utf8'), 'image-data'); return 'sent'; }, async () => new Response('image-data'));
  assert.equal(result, 'sent');
});
