import makeWASocket, { DisconnectReason, useMultiFileAuthState } from '@whiskeysockets/baileys';
import pino from 'pino';
import { mkdir } from 'node:fs/promises';
import { config } from './config.js';
import { loadSettings } from './store.js';
import { handleMessage } from './commands.js';
let starting = false; let reconnectTimer;
async function startBot() {
  if (starting) return; starting = true;
  await mkdir(config.authDir,{recursive:true}); await mkdir(config.dataDir,{recursive:true});
  const {state,saveCreds} = await useMultiFileAuthState(config.authDir);
  const sock = makeWASocket({auth:state,logger:pino({level:config.logLevel}),printQRInTerminal:false,browser:[config.name,'Chrome','1.0.0'],markOnlineOnConnect:false,syncFullHistory:false});
  sock.ev.on('creds.update',saveCreds);
  sock.ev.on('connection.update',async ({connection,lastDisconnect,qr})=>{
    if (qr && !state.creds.registered && config.phoneNumber) {
      try { const code = await sock.requestPairingCode(config.phoneNumber); console.log(`\n🔐 ${config.name} pairing code: ${code}\n`); console.log('WhatsApp > Linked devices > Link a device > Link with phone number instead. Keep the code private.'); }
      catch(e) { console.error('Pairing code request failed:',e.message); }
    } else if (qr && !state.creds.registered && !config.phoneNumber) console.error('Set WHATSAPP_NUMBER in Railway Variables, then redeploy.');
    if (connection === 'open') console.log(`✅ ${config.name} connected to WhatsApp.`);
    if (connection === 'close') {
      if (lastDisconnect?.error?.output?.statusCode === DisconnectReason.loggedOut) { console.error('WhatsApp session logged out. Pair again after checking linked devices.'); process.exitCode=1; return; }
      clearTimeout(reconnectTimer); reconnectTimer=setTimeout(()=>{starting=false;startBot().catch(e=>console.error('Reconnect failed:',e));},4000);
    }
  });
  sock.ev.on('messages.upsert',async ({messages,type})=>{if(type!=='notify')return;for(const m of messages){try{await handleMessage(sock,m);}catch(e){console.error('Message handler:',e);}}});
}
await loadSettings();
startBot().catch(e=>{console.error(`Could not start ${config.name}:`,e);process.exitCode=1;});
process.on('SIGTERM',()=>{clearTimeout(reconnectTimer);console.log('Dj Kesh shutting down.');});
