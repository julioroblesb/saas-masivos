import { mkdtemp, rm, stat } from 'node:fs/promises';
import { createWriteStream } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { Readable, Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { BridgeError } from './registry.mjs';

const run = promisify(execFile);
export const MAX_MEDIA_BYTES = 16 * 1024 * 1024;

// Never buffer customer uploads in the Node heap. Only one media send runs at a time.
export async function withMedia(content, ffmpeg, send, fetcher = fetch) {
  const dir = await mkdtemp(path.join(tmpdir(), 'renova-media-'));
  try {
    const response = await fetcher(content.url, { redirect: 'error', signal: AbortSignal.timeout(20_000) });
    if (!response.ok || !response.body) throw new BridgeError(400, 'No se pudo descargar el archivo');
    if (Number(response.headers.get('content-length')) > MAX_MEDIA_BYTES) throw new BridgeError(413, 'El archivo supera 16 MB');
    let bytes = 0;
    const limit = new Transform({ transform(chunk, _encoding, callback) {
      bytes += chunk.length;
      callback(bytes > MAX_MEDIA_BYTES ? new BridgeError(413, 'El archivo supera 16 MB') : null, chunk);
    } });
    const input = path.join(dir, 'input');
    await pipeline(Readable.fromWeb(response.body), limit, createWriteStream(input, { mode: 0o600 }));
    let file = input, mimetype = content.mimetype;
    if (content.type === 'audio') {
      file = path.join(dir, 'audio.ogg');
      await run(ffmpeg, ['-nostdin', '-loglevel', 'error', '-i', input, '-vn', '-ac', '1', '-ar', '48000', '-c:a', 'libopus', '-b:a', '32k', '-fs', String(MAX_MEDIA_BYTES + 1024), file], { timeout: 20_000, maxBuffer: 4096 });
      mimetype = 'audio/ogg; codecs=opus';
    }
    const size = (await stat(file)).size;
    if (!size) throw new BridgeError(400, 'El archivo está vacío');
    if (size > MAX_MEDIA_BYTES) throw new BridgeError(413, 'El archivo supera 16 MB');
    return await send(file, mimetype);
  } finally { await rm(dir, { recursive: true, force: true }); }
}
