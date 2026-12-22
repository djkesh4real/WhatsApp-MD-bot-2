# 🎧 Dj Kesh — Complete WhatsApp Bot

Node.js WhatsApp bot using Baileys. Authentication uses a **phone-number pairing code, not a QR code**. Prepared for GitHub and Railway.

## Commands

| Command | Function |
|---|---|
| `!menu`, `!help` | Show command list |
| `!ping` | Test the bot |
| `!alive` | Online status |
| `!time` | Server time |
| `!about` | Bot information |
| `!autoreply on/off` | Enable/disable auto-reply (owner only) |
| `!setreply your text` | Change auto-reply text (owner only) |
| Reply to image/video with `!sticker` | Create sticker |
| Reply to sticker with `!toimg` | Convert sticker to PNG |
| `!song DIRECT_AUDIO_URL` | Send a direct audio file |
| `!video DIRECT_VIDEO_URL` | Send a direct video file |
| `!groupinfo` | Group details |
| `!admins` | List group admins |

Auto-reply starts OFF and only responds in private chats. It is rate-limited. Settings persist in `data/settings.json`.

## Media download rules

`!song` and `!video` accept direct links to media files with supported extensions such as `.mp3` and `.mp4`. They do not download from video-page URLs, scrape social platforms, bypass DRM, defeat paywalls, or evade platform restrictions. Only download content you own, have permission to use, or are legally allowed to download. Default limit: 15 MB.

## Run on Windows

1. Install Node.js 20 or newer.
2. Extract the ZIP and open a terminal in this folder.
3. Copy `.env.example` to `.env` and enter your WhatsApp number and owner number in international format, digits only (Nigeria example: `2348012345678`).
4. Run `npm install` then `npm start`.
5. Copy the pairing code from the terminal.
6. WhatsApp → Linked devices → Link a device → **Link with phone number instead** → enter the code.

Keep `.env`, the pairing code, and `data/auth_info` private.

## GitHub upload

Create a repository, extract this ZIP, then upload the *contents* of this folder to the repository root. Do not upload `.env` or `data/auth_info`; `.gitignore` excludes them.

## Railway deployment

1. Create a Railway project using **Deploy from GitHub repo** and select your repository.
2. Add a Railway **Volume** to the service and mount it at `/data`.
3. Add these Railway Variables:
   - `WHATSAPP_NUMBER` = WhatsApp number with country code, digits only.
   - `OWNER_NUMBER` = owner number, digits only (usually the same number).
   - `AUTH_DIR` = `/data/auth_info`
   - `DATA_DIR` = `/data`
   - `MAX_DOWNLOAD_MB` = `15`
   - `MAX_INCOMING_MB` = `15`
   - `AUTO_REPLY_DEFAULT` = `off`
4. Deploy. Open deployment logs and copy the pairing code.
5. On your phone, choose WhatsApp → Linked devices → Link a device → Link with phone number instead, then enter the code.
6. Keep the `/data` volume attached. It preserves the WhatsApp session and settings across redeploys.

If the bot asks for pairing again after a restart, verify the Volume mount and that `AUTH_DIR` and `DATA_DIR` match the values above.

## Important

- Baileys is an unofficial WhatsApp Web client library; WhatsApp may change its behaviour or restrict accounts. Use responsibly and follow WhatsApp's terms.
- Do not spam people or send unsolicited bulk messages.
- Never share pairing codes, session files, or environment secrets.
- Group commands only read group metadata; they do not mass-tag or remove members.
