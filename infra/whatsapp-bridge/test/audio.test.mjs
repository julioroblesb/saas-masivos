import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { readFile } from 'node:fs/promises';
import { withMedia } from '../media.mjs';

test('recorded WebM audio converts into an Ogg Opus file for WhatsApp', { skip: process.env.RUN_CODEC_TEST !== '1' }, async () => {
  const { default: ffmpeg } = await import('ffmpeg-static');
  const { stdout } = await promisify(execFile)(ffmpeg, ['-nostdin', '-loglevel', 'error', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=0.2', '-c:a', 'libopus', '-f', 'webm', 'pipe:1'], { encoding: 'buffer', timeout: 10_000, maxBuffer: 100_000 });
  let outputPath;
  await withMedia({ type: 'audio', url: 'https://media.example.test/audio.webm', mimetype: 'audio/webm' }, ffmpeg, async (file, mime) => {
    outputPath = file;
    assert.equal(mime, 'audio/ogg; codecs=opus');
    assert.equal((await readFile(file)).subarray(0, 4).toString(), 'OggS');
  }, async () => new Response(stdout));
  await assert.rejects(readFile(outputPath));
});
