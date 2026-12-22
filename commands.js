import { config } from './config.js';
import { getSettings, updateSettings } from './store.js';
import { downloadQuotedMedia, fetchDirectMedia, makeSticker, stickerToImage } from './media.js';
const lastCommand = new Map(); const lastAutoReply = new Map();
const textOf = m => m.message?.conversation ?? m.message?.extendedTextMessage?.text ?? m.message?.imageMessage?.caption ?? m.message?.videoMessage?.caption ?? '';
const quotedOf = m => m.message?.extendedTextMessage?.contextInfo?.quotedMessage;
const owner = m => ((m.key.participant || m.key.remoteJid || '').split('@')[0].replace(/\D/g,'')) === config.ownerNumber;
const help = `🎧 *DJ KESH — COMMANDS*\n\n*GENERAL*\n!menu / !help — Commands\n!ping — Test bot\n!alive — Status\n!time — Server time\n!about — Bot info\n\n*AUTO REPLY (OWNER)*\n!autoreply on/off — Enable/disable\n!setreply your text — Change reply\n\n*STICKERS*\nReply to image/video: !sticker\nReply to sticker: !toimg\n\n*MEDIA*\n!song DIRECT_AUDIO_URL\n!video DIRECT_VIDEO_URL\n\n*GROUP*\n!groupinfo — Group details\n!admins — List admins\n\nMedia commands accept direct media-file links only. Download only content you are allowed to use.`;
async function reply(sock,jid,text,msg) { return sock.sendMessage(jid,{text},{quoted:msg}); }
export async function handleMessage(sock,msg) {
  const jid = msg.key.remoteJid; if (!jid || jid === 'status@broadcast' || msg.key.fromMe) return;
  const text = textOf(msg).trim(); if (!text) return;
  const group = jid.endsWith('@g.us'); const sender = msg.key.participant || jid; const now = Date.now();
  const settings = getSettings();
  if (settings.autoReply && !group && now - (lastAutoReply.get(sender) || 0) > 60000) { lastAutoReply.set(sender,now); await reply(sock,jid,settings.autoReplyText,msg); }
  if (!text.startsWith('!')) return;
  if (now - (lastCommand.get(sender) || 0) < 2000) return;
  lastCommand.set(sender,now);
  const [cmdRaw,...args] = text.slice(1).split(/\s+/); const cmd = cmdRaw.toLowerCase(); const rest = args.join(' ');
  try {
    switch(cmd) {
      case 'menu': case 'help': return reply(sock,jid,help,msg);
      case 'ping': return reply(sock,jid,'🏓 Pong! Dj Kesh is online.',msg);
      case 'alive': return reply(sock,jid,'✅ Dj Kesh is online and running.',msg);
      case 'time': return reply(sock,jid,`🕒 ${new Date().toLocaleString()}`,msg);
      case 'about': return reply(sock,jid,'🎧 Dj Kesh — WhatsApp automation bot powered by Baileys.',msg);
      case 'autoreply': {
        if (!owner(msg)) return reply(sock,jid,'Only the bot owner can change auto-reply settings.',msg);
        const v = args[0]?.toLowerCase(); if (!['on','off'].includes(v)) return reply(sock,jid,'Usage: !autoreply on OR !autoreply off',msg);
        await updateSettings({autoReply:v==='on'}); return reply(sock,jid,`Auto-reply is now ${v.toUpperCase()}.`,msg);
      }
      case 'setreply': {
        if (!owner(msg)) return reply(sock,jid,'Only the bot owner can change the auto-reply message.',msg);
        if (!rest || rest.length > 500) return reply(sock,jid,'Usage: !setreply Thanks for messaging. I will reply soon. (max 500 characters)',msg);
        await updateSettings({autoReplyText:rest}); return reply(sock,jid,'✅ Auto-reply message updated.',msg);
      }
      case 'sticker': {
        const q = quotedOf(msg); if (!q) return reply(sock,jid,'Reply to an image or video with !sticker.',msg);
        const media = q.imageMessage || q.videoMessage; if (!media) return reply(sock,jid,'Reply to an image or video with !sticker.',msg);
        const buffer = await downloadQuotedMedia(sock,msg,q); const mime = media.mimetype || (q.imageMessage?'image/jpeg':'video/mp4');
        const sticker = await makeSticker(buffer,mime); return sock.sendMessage(jid,{sticker},{quoted:msg});
      }
      case 'toimg': {
        const q = quotedOf(msg); if (!q?.stickerMessage) return reply(sock,jid,'Reply to a sticker with !toimg.',msg);
        const buffer = await downloadQuotedMedia(sock,msg,q); const image = await stickerToImage(buffer);
        return sock.sendMessage(jid,{image,mimetype:'image/png',caption:'Converted by Dj Kesh'},{quoted:msg});
      }
      case 'song': case 'video': {
        if (!rest) return reply(sock,jid,`Usage: !${cmd} DIRECT_${cmd.toUpperCase()}_URL`,msg);
        const kind = cmd === 'song' ? 'audio' : 'video'; const media = await fetchDirectMedia(rest,kind);
        if (kind === 'audio') return sock.sendMessage(jid,{audio:media.buffer,mimetype:media.contentType || 'audio/mpeg',fileName:media.filename,ptt:false},{quoted:msg});
        return sock.sendMessage(jid,{video:media.buffer,mimetype:media.contentType || 'video/mp4',fileName:media.filename,caption:'Sent by Dj Kesh'},{quoted:msg});
      }
      case 'groupinfo': {
        if (!group) return reply(sock,jid,'This command works in groups only.',msg);
        const meta = await sock.groupMetadata(jid); return reply(sock,jid,`👥 *${meta.subject}*\nMembers: ${meta.participants.length}\nGroup ID: ${jid}`,msg);
      }
      case 'admins': {
        if (!group) return reply(sock,jid,'This command works in groups only.',msg);
        const meta = await sock.groupMetadata(jid); const admins = meta.participants.filter(p=>p.admin);
        if (!admins.length) return reply(sock,jid,'No admins found.',msg);
        return sock.sendMessage(jid,{text:`🛡️ *Group admins*\n${admins.map(p=>'@'+p.id.split('@')[0]).join('\n')}`,mentions:admins.map(p=>p.id)},{quoted:msg});
      }
      default: return reply(sock,jid,'Unknown command. Type !menu to see commands.',msg);
    }
  } catch(e) { console.error(`!${cmd} error:`,e); return reply(sock,jid,`❌ ${e.message || 'Something went wrong.'}`,msg); }
}
