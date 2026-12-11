import { mkdir, readFile, writeFile, rename, rm, readdir } from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';

export class BridgeError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
export function instanceName(value) {
  if (typeof value !== 'string' || !/^[a-zA-Z0-9_-]{1,120}$/.test(value)) throw new BridgeError(400, 'Instancia no válida');
  return value;
}
export async function readJson(file, fallback) {
  try { return JSON.parse(await readFile(file, 'utf8')); }
  catch (error) { if (error.code === 'ENOENT') return fallback; throw error; }
}
export async function saveJson(file, value) {
  await mkdir(path.dirname(file), { recursive: true, mode: 0o700 });
  const temp = `${file}.${randomUUID()}.tmp`;
  await writeFile(temp, JSON.stringify(value), { mode: 0o600 });
  await rename(temp, file);
}

export class Registry {
  constructor({ root, runtime, webhookOrigin, mediaOrigin, maxActive = 3, log = () => {}, fetcher = fetch, idleQrMs = 180_000 }) {
    this.root = path.resolve(root); this.runtime = runtime; this.webhookOrigin = webhookOrigin;
    this.mediaOrigin = mediaOrigin; this.maxActive = maxActive; this.log = log; this.fetcher = fetcher;
    this.idleQrMs = idleQrMs; this.items = new Map(); this.loading = new Map(); this.stopping = false; this.mediaSending = false;
  }
  dir(name) { return path.join(this.root, instanceName(name)); }
  async load(name, create = false) {
    instanceName(name);
    if (this.loading.has(name)) return this.loading.get(name);
    if (this.items.has(name)) return this.items.get(name);
    const pending = this.loadItem(name, create);
    this.loading.set(name, pending);
    try { return await pending; } finally { this.loading.delete(name); }
  }
  async loadItem(name, create) {
    const meta = await readJson(path.join(this.dir(name), 'instance.json'), null);
    if (!meta && !create) throw new BridgeError(404, 'Instancia no encontrada');
    const item = { name, meta: meta ?? { name, createdAt: new Date().toISOString() }, state: 'close', qr: null, socket: null, generation: 0, retries: 0, outbox: [], sending: false };
    this.items.set(name, item);
    if (!meta) await this.persist(item);
    item.outbox = await readJson(path.join(this.dir(name), 'outbox.json'), []);
    return item;
  }
  persist(item) { return saveJson(path.join(this.dir(item.name), 'instance.json'), item.meta); }
  saveOutbox(item) {
    item.writing = (item.writing ?? Promise.resolve()).catch(() => {}).then(() =>
      item.removed ? undefined : saveJson(path.join(this.dir(item.name), 'outbox.json'), item.outbox));
    return item.writing;
  }
  activeCount() { return [...this.items.values()].filter(x => x.socket || x.starting).length; }
  async start(item) {
    if (item.starting) return item.starting;
    if (item.socket) return;
    if (this.stopping) throw new BridgeError(503, 'Servicio reiniciándose');
    if (this.activeCount() >= this.maxActive) throw new BridgeError(503, 'Capacidad de conexiones ocupada. Finaliza otra vinculación y vuelve a intentar.');
    item.state = 'connecting';
    item.starting = (async () => {
      const generation = ++item.generation;
      const socket = await this.runtime.connect(path.join(this.dir(item.name), 'auth'), {
        qr: async qr => {
          if (generation !== item.generation) return;
          item.qr = qr; item.state = 'connecting';
          clearTimeout(item.qrTimer);
          item.qrTimer = setTimeout(() => { if (item.state !== 'open') void this.pause(item).then(() => this.enqueue(item, 'CONNECTION_UPDATE', { state: 'close' })).catch(() => {}); }, this.idleQrMs);
          item.qrTimer.unref?.();
        },
        open: async phone => {
          if (generation !== item.generation) return;
          item.state = 'open'; item.qr = null; item.retries = 0; clearTimeout(item.qrTimer);
          item.meta.phone = phone; await this.persist(item);
          await this.enqueue(item, 'CONNECTION_UPDATE', { state: 'open', phoneNumber: phone });
          this.log('instance.connected', { instance: item.name });
        },
        close: async loggedOut => {
          if (generation !== item.generation || this.stopping) return;
          item.socket = null; item.qr = null; clearTimeout(item.qrTimer);
          item.state = loggedOut ? 'close' : 'connecting';
          await this.enqueue(item, 'CONNECTION_UPDATE', { state: item.state });
          if (loggedOut) {
            await rm(path.join(this.dir(item.name), 'auth'), { recursive: true, force: true });
            return;
          }
          clearTimeout(item.reconnectTimer);
          const delay = Math.min(60_000, 1500 * 2 ** Math.min(item.retries++, 6));
          item.reconnectTimer = setTimeout(() => { void this.start(item).catch(() => { item.state = 'close'; }); }, delay);
          item.reconnectTimer.unref?.();
        },
        message: async key => {
          if (generation === item.generation && !key.fromMe && key.id && key.remoteJid?.endsWith('@s.whatsapp.net'))
            await this.enqueue(item, 'MESSAGES_UPSERT', { key: { id: key.id, fromMe: false, remoteJid: key.remoteJid } });
        },
      });
      if (generation !== item.generation) { socket.end(); return; }
      item.socket = socket;
    })();
    try { await item.starting; }
    catch (error) { item.state = 'close'; throw error; }
    finally { item.starting = null; }
  }
  async pause(item) {
    ++item.generation; clearTimeout(item.qrTimer); clearTimeout(item.reconnectTimer);
    item.socket?.end(); item.socket = null; item.qr = null; item.state = 'close';
  }
  async create(name) { const item = await this.load(name, true); await this.start(item); return this.qrResult(item); }
  async qr(name) { const item = await this.load(name); if (item.state !== 'open') await this.start(item); return this.qrResult(item); }
  qrResult(item) { return { instance: { instanceName: item.name, state: item.state }, ...(item.qr ? { base64: item.qr } : {}) }; }
  async state(name) { const item = await this.load(name); return { instance: { instanceName: item.name, state: item.state }, phoneNumber: item.meta.phone ?? null }; }
  async configure(name, webhook) {
    const item = await this.load(name);
    let url;
    try { url = new URL(webhook?.url); } catch { throw new BridgeError(400, 'Webhook no válido'); }
    const headers = webhook.headers ?? {}, company = headers['X-Company-ID'], secret = headers['X-Evolution-Webhook-Secret'];
    if (url.origin !== this.webhookOrigin || url.pathname !== '/api/wa/webhook' || url.search || url.username || url.password)
      throw new BridgeError(400, 'Destino del webhook no permitido');
    if (!/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(company ?? '') || typeof secret !== 'string' || secret.length < 32)
      throw new BridgeError(400, 'Credenciales del webhook no válidas');
    if (item.meta.webhook?.company && item.meta.webhook.company !== company) throw new BridgeError(409, 'La instancia pertenece a otro negocio');
    item.meta.webhook = { url: url.href, company, secret }; await this.persist(item);
    await this.enqueue(item, 'CONNECTION_UPDATE', { state: item.state, phoneNumber: item.meta.phone });
    return { enabled: true };
  }
  async enqueue(item, event, data) {
    if (!item.meta.webhook || item.removed) return;
    if (event === 'CONNECTION_UPDATE') item.outbox = item.outbox.filter(x => x.event !== event);
    if (item.outbox.length >= 200) throw new BridgeError(503, 'Cola de eventos llena');
    item.outbox.push({ id: randomUUID(), event, instance: item.name, data });
    await this.saveOutbox(item);
    void this.flush(item);
  }
  async flush(item) {
    if (item.flushing) return item.flushing;
    if (!item.meta.webhook || this.stopping || item.removed) return;
    item.flushing = Promise.resolve().then(async () => { try {
      while (item.outbox.length && !item.removed && !this.stopping) {
        const entry = item.outbox[0], target = item.meta.webhook;
        const response = await this.fetcher(target.url, { method: 'POST', redirect: 'error', signal: AbortSignal.timeout(8000), headers: { 'content-type': 'application/json', 'X-Evolution-Webhook-Secret': target.secret, 'X-Company-ID': target.company }, body: JSON.stringify(entry) });
        if (!response.ok) throw new Error(`Webhook HTTP ${response.status}`);
        item.outbox = item.outbox.filter(x => x.id !== entry.id);
        await this.saveOutbox(item);
      }
    } catch { this.log('webhook.retry_pending', { instance: item.name }); }
    }).finally(() => { item.flushing = null; });
    return item.flushing;
  }
  media(name, body) {
    const item = this.items.get(name), company = item?.meta.webhook?.company;
    let url; try { url = new URL(body.media); } catch { throw new BridgeError(400, 'Archivo no válido'); }
    const raw = String(body.media), clean = company?.replaceAll('-', '');
    const prefixes = company ? [company, clean].flatMap(id => ['public', 'sign'].map(access => `/storage/v1/object/${access}/spa-media/${id}/`)) : [];
    if (url.origin !== this.mediaOrigin || url.username || url.password || /\.\.|%2e|%5c|%2f|\\/i.test(raw) || !prefixes.some(p => url.pathname.startsWith(p)))
      throw new BridgeError(400, 'El archivo no pertenece a este negocio');
    if (!['image', 'video', 'audio', 'document'].includes(body.mediatype)) throw new BridgeError(400, 'Tipo de archivo no válido');
    return { type: body.mediatype, url: url.href, mimetype: String(body.mimetype || ''), fileName: String(body.fileName || 'archivo').slice(0, 160), caption: String(body.caption || '').slice(0, 65_536) };
  }
  async send(name, body, media = false) {
    const item = await this.load(name);
    if (item.state !== 'open' || !item.socket) throw new BridgeError(409, 'WhatsApp no está vinculado');
    if (item.sending) throw new BridgeError(429, 'Ya hay un envío en curso para este negocio');
    if (media && this.mediaSending) throw new BridgeError(429, 'Hay un archivo en proceso. Vuelve a intentar en unos segundos.');
    if (!/^\d{8,20}$/.test(body.number ?? '')) throw new BridgeError(400, 'Número no válido');
    const content = media ? this.media(name, body) : { type: 'text', text: String(body.text ?? '') };
    if (!media && (!content.text || content.text.length > 65_536)) throw new BridgeError(400, 'Mensaje no válido');
    item.sending = true;
    if (media) this.mediaSending = true;
    try { return await item.socket.send(`${body.number}@s.whatsapp.net`, content); }
    finally { item.sending = false; if (media) this.mediaSending = false; }
  }
  async logout(name, remove = false) {
    const item = await this.load(name);
    const socket = item.socket;
    ++item.generation; clearTimeout(item.qrTimer); clearTimeout(item.reconnectTimer);
    await socket?.logout().catch(() => {});
    await this.pause(item);
    await rm(path.join(this.dir(name), 'auth'), { recursive: true, force: true });
    item.meta.phone = null; await this.persist(item);
    await this.enqueue(item, 'CONNECTION_UPDATE', { state: 'close' });
    if (remove) { await this.flush(item); item.removed = true; await item.writing; this.items.delete(name); await rm(this.dir(name), { recursive: true, force: true }); }
    return { status: 'SUCCESS' };
  }
  async restore() {
    await mkdir(this.root, { recursive: true, mode: 0o700 });
    for (const entry of await readdir(this.root, { withFileTypes: true })) {
      if (!entry.isDirectory() || !/^[a-zA-Z0-9_-]{1,120}$/.test(entry.name)) continue;
      try {
      const item = await this.load(entry.name);
      const creds = await readJson(path.join(this.dir(entry.name), 'auth', 'creds.json'), null);
      if (creds?.registered) await this.start(item).catch(() => this.log('instance.restore_deferred', { instance: item.name }));
      void this.flush(item);
      } catch { this.log('instance.restore_failed', { instance: entry.name }); }
    }
    this.interval = setInterval(() => { for (const item of this.items.values()) void this.flush(item); }, 15_000);
    this.interval.unref();
  }
  async shutdown() {
    this.stopping = true; clearInterval(this.interval);
    for (const item of this.items.values()) await this.pause(item);
    await Promise.allSettled([...this.items.values()].flatMap(item => [item.writing, item.flushing]).filter(Boolean));
  }
}
