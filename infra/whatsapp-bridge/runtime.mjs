import makeWASocket, { useMultiFileAuthState, makeCacheableSignalKeyStore, fetchLatestBaileysVersion, DisconnectReason, jidNormalizedUser } from '@whiskeysockets/baileys';
import pino from 'pino';
import QRCode from 'qrcode';
import ffmpeg from 'ffmpeg-static';
import { withMedia } from './media.mjs';

const logger = pino({ level: 'silent' });
let versionPromise;
export const runtime = {
  async connect(authDir, callbacks) {
    const { state, saveCreds } = await useMultiFileAuthState(authDir);
    versionPromise ??= fetchLatestBaileysVersion({ signal: AbortSignal.timeout(8000) }).catch(() => ({}));
    const { version } = await versionPromise;
    const socket = makeWASocket({
      ...(version ? { version } : {}), logger,
      auth: { creds: state.creds, keys: makeCacheableSignalKeyStore(state.keys, logger) },
      syncFullHistory: false, shouldSyncHistoryMessage: () => false,
      markOnlineOnConnect: false, generateHighQualityLinkPreview: false,
      maxMsgRetryCount: 2, connectTimeoutMs: 20_000, defaultQueryTimeoutMs: 12_000,
      getMessage: async () => undefined,
    });
    const safely = operation => Promise.resolve().then(operation).catch(() => console.warn(JSON.stringify({ event: 'socket.event_failed' })));
    socket.ev.on('creds.update', () => safely(saveCreds));
    socket.ev.on('connection.update', update => safely(async () => {
      if (update.qr) await callbacks.qr(await QRCode.toDataURL(update.qr, { margin: 2, width: 280 }));
      if (update.connection === 'open') {
        const phone = jidNormalizedUser(socket.user?.id || state.creds.me?.id || '').split('@')[0].replace(/\D/g, '');
        await callbacks.open(phone);
      }
      if (update.connection === 'close') {
        const code = update.lastDisconnect?.error?.output?.statusCode;
        await callbacks.close(code === DisconnectReason.loggedOut || code === DisconnectReason.badSession || code === DisconnectReason.connectionReplaced);
      }
    }));
    socket.ev.on('messages.upsert', ({ messages, type }) => safely(async () => {
      if (type === 'notify') for (const message of messages) {
        const key = { ...message.key };
        if (key.remoteJid?.endsWith('@lid')) {
          key.remoteJid = key.remoteJidAlt || await socket.signalRepository.lidMapping.getPNForLID(key.remoteJid);
        }
        await callbacks.message(key);
      }
    }));
    return {
      end: () => socket.end(undefined),
      logout: () => socket.logout(),
      async send(jid, content) {
        const deliver = async payload => {
          const sent = await socket.sendMessage(jid, payload);
          if (!sent?.key?.id) throw new Error('No message receipt');
          return { key: { id: sent.key.id } };
        };
        if (content.type === 'text') return deliver({ text: content.text, linkPreview: null });
        return withMedia(content, ffmpeg, (file, mimetype) => deliver({
          [content.type]: { url: file }, mimetype,
          ...(content.type === 'audio' ? { ptt: false } : { caption: content.caption }),
          ...(content.type === 'document' ? { fileName: content.fileName } : {}),
        }));
      },
    };
  },
};
