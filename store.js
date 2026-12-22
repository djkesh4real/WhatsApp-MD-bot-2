import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { config } from './config.js';
const storePath = path.join(config.dataDir, 'settings.json');
let settings = { autoReply: config.autoReplyDefault, autoReplyText: config.defaultReply };
export async function loadSettings() {
  await mkdir(config.dataDir, { recursive: true });
  try { settings = { ...settings, ...JSON.parse(await readFile(storePath, 'utf8')) }; }
  catch (e) { if (e.code !== 'ENOENT') console.error('Settings read error:', e.message); await saveSettings(); }
  return settings;
}
export const getSettings = () => settings;
export async function updateSettings(patch) { settings = { ...settings, ...patch }; await saveSettings(); return settings; }
async function saveSettings() { await mkdir(config.dataDir, { recursive: true }); await writeFile(storePath, JSON.stringify(settings, null, 2)); }
