import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import ffmpegPath from 'ffmpeg-static';
import { downloadMediaMessage } from '@whiskeysockets/baileys';
import { config } from './config.js';

const IMAGE = new Set(['image/jpeg', 'image/png', 'image/webp']);
const VIDEO = new Set(['video/mp4', 'video/quicktime', 'video/webm']);
export async function downloadQuotedMedia(socket, message, quoted) {
  const ctx = message.message?.extendedTextMessage?.contextInfo;
  if (!ctx?.quotedMessage) throw new Error('Reply to an image, video or sticker first.');
  const wrapped = { key: { remoteJid: message.key.remoteJid, id: ctx.stanzaId, participant: ctx.participant, fromMe: false }, message: quoted || ctx.quotedMessage };
  const buffer = await downloadMediaMessage(wrapped, 'buffer', {}, { logger: socket.logger, reuploadRequest: socket.updateMediaMessage });
  if (!Buffer.isBuffer(buffer) || !buffer.length) throw new Error('I could not download that attachment.');
  if (buffer.length > config.maxIncomingBytes) throw new Error(`File is over ${Math.round(config.maxIncomingBytes / 1048576)} MB.`);
  return buffer;
}
function ffmpeg(args) {
  return new Promise((resolve, reject) => {
    const proc = spawn(ffmpegPath, args, { stdio: ['ignore', 'ignore', 'pipe'] });
    let err = ''; proc.stderr.on('data', d => err += d.toString()); proc.on('error', reject);
    proc.on('close', code => code === 0 ? resolve() : reject(new Error(err.slice(-900) || `ffmpeg exit ${code}`)));
  });
}
async function temp(work) {
  const dir = path.join(os.tmpdir(), `djkesh-${randomUUID()}`); await mkdir(dir, { recursive: true });
  try { return await work(dir); } finally { await rm(dir, { recursive: true, force: true }); }
}
export async function makeSticker(buffer, mime) {
  if (!IMAGE.has(mime) && !VIDEO.has(mime)) throw new Error('Use a JPG, PNG, WEBP or supported video.');
  return temp(async dir => {
    const input = path.join(dir, 'input'); const output = path.join(dir, 'sticker.webp'); await writeFile(input, buffer);
    const video = mime.startsWith('video/');
    const args = ['-y', '-i', input, '-vf', 'scale=512:512:force_original_aspect_ratio=decrease,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=0x00000000', ...(video ? ['-t','6','-r','15','-an'] : []), '-vcodec','libwebp','-lossless','0','-q:v','65','-compression_level','6', ...(video ? ['-loop','0'] : []), output];
    await ffmpeg(args); const result = await readFile(output);
    if (result.length > 1024 * 1024) throw new Error('Sticker is too large. Try a smaller image or shorter video.');
    return result;
  });
}
export async function stickerToImage(buffer) {
  return temp(async dir => { const input = path.join(dir,'sticker.webp'); const output = path.join(dir,'sticker.png'); await writeFile(input,buffer); await ffmpeg(['-y','-i',input,'-frames:v','1',output]); return readFile(output); });
}
const extensions = { audio: new Set(['.mp3','.m4a','.aac','.ogg','.opus','.wav','.flac']), video: new Set(['.mp4','.m4v','.mov','.webm','.3gp']) };
function validateUrl(raw) {
  let url; try { url = new URL(raw); } catch { throw new Error('Provide a valid direct media URL.'); }
  if (!['http:','https:'].includes(url.protocol)) throw new Error('Only HTTP/HTTPS links are supported.');
  const h = url.hostname.toLowerCase();
  if (h === 'localhost' || h.endsWith('.localhost') || h === '127.0.0.1' || h === '::1' || /^10\./.test(h) || /^192\.168\./.test(h) || /^172\.(1[6-9]|2\d|3[01])\./.test(h)) throw new Error('That address is not allowed.');
  return url;
}
export async function fetchDirectMedia(raw, kind) {
  const url = validateUrl(raw); const ext = path.extname(url.pathname).toLowerCase();
  if (!extensions[kind]?.has(ext)) throw new Error(`Use a direct ${kind} file link ending in: ${[...extensions[kind]].join(', ')}. No DRM or platform restrictions are bypassed.`);
  const res = await fetch(url, { signal: AbortSignal.timeout(25000), redirect: 'error' });
  if (!res.ok) throw new Error(`Download failed (HTTP ${res.status}).`);
  const len = Number(res.headers.get('content-length') || 0);
  if (len > config.maxDownloadBytes) throw new Error(`File exceeds ${Math.round(config.maxDownloadBytes / 1048576)} MB.`);
  const type = (res.headers.get('content-type') || '').split(';')[0].toLowerCase();
  if (kind === 'audio' && !type.startsWith('audio/') && type !== 'application/octet-stream') throw new Error('The link did not return audio.');
  if (kind === 'video' && !type.startsWith('video/') && type !== 'application/octet-stream') throw new Error('The link did not return video.');
  const chunks = []; let total = 0;
  for await (const chunk of res.body) { total += chunk.length; if (total > config.maxDownloadBytes) throw new Error(`File exceeds ${Math.round(config.maxDownloadBytes / 1048576)} MB.`); chunks.push(chunk); }
  return { buffer: Buffer.concat(chunks), filename: path.basename(url.pathname) || `media${ext}`, contentType: type };
}
