import 'dotenv/config';
const digits = (value = '') => value.replace(/\D/g, '');
export const config = {
  name: 'Dj Kesh',
  phoneNumber: digits(process.env.WHATSAPP_NUMBER || ''),
  ownerNumber: digits(process.env.OWNER_NUMBER || process.env.WHATSAPP_NUMBER || ''),
  authDir: process.env.AUTH_DIR || './data/auth_info',
  dataDir: process.env.DATA_DIR || './data',
  maxDownloadBytes: Number(process.env.MAX_DOWNLOAD_MB || 15) * 1024 * 1024,
  maxIncomingBytes: Number(process.env.MAX_INCOMING_MB || 15) * 1024 * 1024,
  autoReplyDefault: (process.env.AUTO_REPLY_DEFAULT || 'off').toLowerCase() === 'on',
  defaultReply: process.env.DEFAULT_AUTO_REPLY || 'Thanks for messaging. I will get back to you soon.',
  logLevel: process.env.LOG_LEVEL || 'silent',
};
