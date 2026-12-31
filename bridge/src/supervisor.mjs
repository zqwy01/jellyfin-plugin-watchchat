#!/usr/bin/env node
/**
 * WatchChat <-> self-hosted-chat bridge supervisor.
 *
 * - Runs official self-hosted-chat Engine inside a persistent headless Chromium profile
 *   (non-extractable WebCrypto keys live in Chromium IndexedDB on /data volume).
 * - Local origin proxy on 127.0.0.1 (loopback only) serves the bridge page and forwards
 *   /api + /ws to chat-app with Host/Origin matching the upstream so OriginAllowed and
 *   "auth-v1" login signatures pass without changing chat-app config.
 * - Bridges two ways via WatchChat's existing /WatchChat/poll and /WatchChat/send:
 *     Jellyfin -> Messenger: "<nick>: <text>" from the bridge bot account.
 *     Messenger -> Jellyfin: real author display name in WatchChat nick field.
 * - Loop & duplicate protection:
 *     * messenger messages from the bot itself (outgoing / senderUserId == bot) are ignored;
 *     * Jellyfin message IDs that the bridge itself posted (injectedJfIds) are skipped, and
 *       poll dispatch waits for in-flight Jellyfin POSTs so a racing poll never re-sends them;
 *     * cursors and ID sets are persisted atomically to /data/bridge-state.json after each step;
 *     * messages that are still pending-decrypt stay unmarked and are retried after key arrival.
 * - Read-only HTTP endpoint on 0.0.0.0:BRIDGE_INFO_PORT (default 18992):
 *     GET /bridge-info  -> group URL, invite URL, status, stats (CORS *)
 *     GET /health       -> liveness/readiness JSON
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';
import { WebSocketServer, WebSocket as WsClient } from 'ws';

const DATA_DIR = process.env.BRIDGE_DATA_DIR || '/data';
const PROFILE_DIR = path.join(DATA_DIR, 'chrome-profile');
const STATE_FILE = path.join(DATA_DIR, 'bridge-state.json');
const BUNDLE_FILE = process.env.PAGE_BUNDLE || path.join(import.meta.dirname, '..', 'dist', 'page.bundle.js');

const MSGR_UPSTREAM = (process.env.MSGR_UPSTREAM || 'http://localhost:8990').replace(/\/+$/, '');
const MSGR_ORIGIN = process.env.MSGR_ORIGIN || new URL(MSGR_UPSTREAM).origin;
const MSGR_WS_URL = MSGR_UPSTREAM.replace(/^http:/, 'ws:').replace(/^https:/, 'wss:') + '/ws';
const PUBLIC_MSGR_URL = (process.env.PUBLIC_MSGR_URL || MSGR_ORIGIN || MSGR_UPSTREAM).replace(/\/+$/, '');
const PUBLIC_LOCAL_URL = (process.env.PUBLIC_LOCAL_MSGR_URL || MSGR_UPSTREAM).replace(/\/+$/, '');

const JF_BASE = (process.env.JF_BASE || 'http://127.0.0.1:8096').replace(/\/+$/, '');
const JF_CID = 'watchchat-bridge-bot';
const JF_TIMEOUT_MS = Number(process.env.JF_POLL_TIMEOUT_MS || 25000);

const PAGE_HOST = '127.0.0.1';
const PAGE_PORT = Number(process.env.BRIDGE_PAGE_PORT || 18991);
const INFO_PORT = Number(process.env.BRIDGE_INFO_PORT || 18992);

const BOT_NAME = process.env.BOT_NAME || '🎬 Jellyfin';
const GROUP_NAME = process.env.GROUP_NAME || '🎬 Jellyfin — Кинотеатр';
const AUTO_ACCEPT = process.env.AUTO_ACCEPT_MEMBERS !== '0';
const INVITE_TTL_SEC = Number(process.env.INVITE_TTL_SEC || 25 * 24 * 3600);
const INVITE_RENEW_BEFORE_MS = Number(process.env.INVITE_RENEW_BEFORE_MS || 5 * 24 * 3600 * 1000);

const CHROMIUM_PATH = process.env.CHROMIUM_PATH || '/usr/bin/chromium';
const MAX_STORED_SEQ_IDS = 3000;
const MAX_INJECTED_JF_IDS = 2000;

const t0Boot = Date.now();
function log(level, msg, extra) {
  const line = `[${new Date().toISOString()}] [${level}] ${msg}`;
  if (extra !== undefined) console.log(line, typeof extra === 'string' ? extra : JSON.stringify(extra));
  else console.log(line);
}

fs.mkdirSync(DATA_DIR, { recursive: true });
// Remove stale Chromium singleton files left by a previous container run.
for (const f of ['SingletonLock', 'SingletonSocket', 'SingletonCookie']) {
  try { fs.rmSync(path.join(PROFILE_DIR, f), { force: true }); } catch { /* ignore */ }
}

/* ---------------- Persistent state ---------------- */

const defaultState = () => ({
  chatId: null,
  botUserId: null,
  invite: null,
  lastJellyfinId: null,
  jellyfinEpoch: null,
  processedMsgrSeqs: [],
  injectedJfIds: [],
  stats: { jfToMsgr: 0, msgrToJf: 0, errors: 0, startedAt: Date.now() },
});

let state = defaultState();
try {
  const loaded = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
  state = { ...state, ...loaded, stats: { ...state.stats, ...(loaded.stats || {}) } };
} catch {
  log('info', 'no previous bridge state found, starting fresh');
}

const processedMsgrSet = new Set(state.processedMsgrSeqs);
const injectedJfSet = new Set(state.injectedJfIds);

function boundedAdd(set, arr, val, max, sortAsc = false) {
  set.add(val);
  arr.push(val);
  if (arr.length > max * 1.5) {
    if (sortAsc) arr.sort((a, b) => a - b);
    const keep = arr.slice(-max);
    arr.length = 0;
    arr.push(...keep);
    set.clear();
    for (const v of keep) set.add(v);
  }
}

let stateWriteErrorLogged = false;
function saveStateSync() {
  try {
    state.processedMsgrSeqs = [...processedMsgrSet].sort((a, b) => a - b).slice(-MAX_STORED_SEQ_IDS);
    state.injectedJfIds = state.injectedJfIds.filter((id) => injectedJfSet.has(id)).slice(-MAX_INJECTED_JF_IDS);
    const tmp = STATE_FILE + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(state, null, 2), { mode: 0o600 });
    fs.renameSync(tmp, STATE_FILE);
  } catch (e) {
    if (!stateWriteErrorLogged) {
      stateWriteErrorLogged = true;
      log('error', 'failed to persist state.json: ' + e.message);
    }
  }
}

/* ---------------- Live bridge runtime info ---------------- */

const runtime = {
  botReady: false,
  connection: 'disconnected',
  membersCount: 0,
  pendingMembersCount: 0,
  lastBridgeActivityAt: null,
  lastError: null,
};

const inflightJfPosts = new Set();
const recentInboundPrints = new Map(); // `${nick}\n${text}` -> timestamp (crash-window dup guard)

function publicUrls() {
  const chatId = state.chatId;
  const inviteCode = state.invite?.code || null;
  return {
    chatId: chatId || null,
    groupUrl: chatId ? `${PUBLIC_MSGR_URL}/c/${chatId}` : null,
    inviteUrl: inviteCode ? `${PUBLIC_MSGR_URL}/j#${inviteCode}` : null,
    localGroupUrl: chatId ? `${PUBLIC_LOCAL_URL}/c/${chatId}` : null,
  };
}

function bridgeInfoPayload() {
  const urls = publicUrls();
  return {
    ok: true,
    service: 'watchchat-messenger-bridge',
    bridge: true,
    enabled: true,
    ready: runtime.botReady,
    connection: runtime.connection,
    groupName: GROUP_NAME,
    botName: BOT_NAME,
    ...urls,
    inviteExpiresAt: state.invite?.expiresAt || null,
    messengerPublicBase: PUBLIC_MSGR_URL,
    membersCount: runtime.membersCount,
    pendingMembersCount: runtime.pendingMembersCount,
    lastBridgeActivityAt: runtime.lastBridgeActivityAt,
    stats: state.stats,
    uptimeSec: Math.round((Date.now() - t0Boot) / 1000),
    updatedAt: Date.now(),
  };
}

/* ---------------- Browser page <-> supervisor calls ---------------- */

let currentPage = null;
let sessionReject = null;

async function pageCall(method, args = [], timeoutMs = 45000) {
  const page = currentPage;
  if (!page) throw new Error('browser page not ready');
  const fn = page.evaluate(
    async ([m, a]) => {
      const bot = window.WCBridgeBot;
      if (!bot || typeof bot[m] !== 'function') throw new Error('method missing: ' + m);
      return await bot[m](...a);
    },
    [method, args],
  );
  let timer;
  try {
    return await Promise.race([
      fn,
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error(`pageCall ${method} timed out after ${timeoutMs}ms`)), timeoutMs);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

/* ---------------- Messenger -> Jellyfin drain ---------------- */

let draining = false;
let drainTimer = null;
let drainAgain = false;

function scheduleDrain(delayMs = 120) {
  if (drainTimer) {
    if (delayMs >= (drainTimer._delay || 0)) return;
    clearTimeout(drainTimer);
  }
  const t = setTimeout(() => {
    drainTimer = null;
    drainFromMessenger().catch((e) => log('warn', 'drainFromMessenger error: ' + e.message));
  }, delayMs);
  t._delay = delayMs;
  t.unref?.();
  drainTimer = t;
}

async function postToJellyfin(nick, text) {
  const cleanNick = String(nick || 'Мессенджер').replace(/[\r\n]+/g, ' ').trim().slice(0, 24) || 'Мессенджер';
  const cleanText = String(text || '').replace(/\r\n/g, '\n').trim().slice(0, 1000);
  if (!cleanText) return { skipped: true };

  const print = `${cleanNick}\n${cleanText}`;
  const now = Date.now();
  for (const [k, ts] of recentInboundPrints) {
    if (now - ts > 15000) recentInboundPrints.delete(k);
  }
  if (recentInboundPrints.has(print)) {
    return { duplicatePrint: true };
  }

  const task = (async () => {
    for (let attempt = 0; attempt < 4; attempt++) {
      try {
        const res = await fetch(`${JF_BASE}/WatchChat/send`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ nick: cleanNick, text: cleanText, cid: JF_CID }),
          signal: AbortSignal.timeout(15000),
        });
        const data = await res.json().catch(() => null);
        if (data && data.ok && data.message && typeof data.message.id === 'number') {
          recentInboundPrints.set(print, Date.now());
          boundedAdd(injectedJfSet, state.injectedJfIds, data.message.id, MAX_INJECTED_JF_IDS);
          return { ok: true, id: data.message.id };
        }
        if (data && data.code === 'rate_limited' && attempt < 3) {
          await sleep(2200 + attempt * 1200);
          continue;
        }
        log('warn', `Jellyfin /send rejected: ${JSON.stringify(data)}`);
        return { failed: true, error: data?.code || 'send_failed' };
      } catch (e) {
        if (attempt < 3) {
          await sleep(1000 * (attempt + 1));
          continue;
        }
        log('warn', 'Jellyfin /send network error: ' + e.message);
        return { failed: true, error: e.message };
      }
    }
    return { failed: true };
  })();

  inflightJfPosts.add(task);
  try {
    return await task;
  } finally {
    inflightJfPosts.delete(task);
  }
}

function markMsgrSeqDone(seq) {
  if (seq === null || seq === undefined) return;
  boundedAdd(processedMsgrSet, state.processedMsgrSeqs, seq, MAX_STORED_SEQ_IDS, true);
}

function b64uToBuffer(s) {
  const b64 = String(s || '').replace(/-/g, '+').replace(/_/g, '/');
  const pad = b64.length % 4 ? '='.repeat(4 - (b64.length % 4)) : '';
  return Buffer.from(b64 + pad, 'base64');
}
function bufferToB64u(buf) {
  return Buffer.from(buf).toString('base64').replace(/[+]/g, '-').replace(/[/]/g, '_').replace(/=+$/, '');
}
async function decryptPhotoToBuffer(photo) {
  const key = b64uToBuffer(photo.key);
  const prefix = b64uToBuffer(photo.noncePrefix);
  if (key.length !== 32 || prefix.length !== 8) throw new Error('bad media key');
  // Download through the bot's authenticated browser session (media API requires session cookie).
  const dl = await pageCall('fetchMediaBytes', [String(photo.mediaId)], 60000);
  if (!dl || !dl.ok || !dl.bytesB64) throw new Error('media http ' + (dl && dl.status ? dl.status : 'fetch_failed'));
  const ct = Buffer.from(dl.bytesB64, 'base64');
  if (!ct.length) throw new Error('empty media');
  const crypto = await import('node:crypto');
  const hash = crypto.createHash('sha256').update(ct).digest();
  if (bufferToB64u(hash) !== photo.ctSha256) throw new Error('media digest mismatch');
  const CHUNK = 64 * 1024;
  const TAG = 16;
  const CHUNK_CT = CHUNK + TAG;
  const n = Math.ceil(ct.length / CHUNK_CT);
  const out = [];
  let plainTotal = 0;
  for (let i = 0; i < n; i++) {
    const piece = ct.subarray(i * CHUNK_CT, Math.min((i + 1) * CHUNK_CT, ct.length));
    const final = i === n - 1;
    if (!final && piece.length !== CHUNK_CT) throw new Error('chunk size');
    const nonce = Buffer.concat([prefix, Buffer.alloc(4)]);
    nonce.writeUInt32BE(i, 8);
    const aad = Buffer.concat([Buffer.from('media-v1', 'utf8'), Buffer.alloc(4), Buffer.from([final ? 1 : 0])]);
    aad.writeUInt32BE(i, 8);
    const tag = piece.subarray(piece.length - TAG);
    const enc = piece.subarray(0, piece.length - TAG);
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, nonce);
    decipher.setAuthTag(tag);
    decipher.setAAD(aad);
    const plain = Buffer.concat([decipher.update(enc), decipher.final()]);
    plainTotal += plain.length;
    if (plainTotal > photo.size) throw new Error('size');
    out.push(plain);
  }
  if (plainTotal !== photo.size) throw new Error('size mismatch');
  return Buffer.concat(out);
}
async function postImageToJellyfin(nick, imageBytes, caption, mime, filename) {
  const name = (typeof nick === 'string' && nick.trim() ? nick.trim() : 'Guest').slice(0, 24);
  const text = typeof caption === 'string' ? caption.slice(0, 300) : '';
  const task = (async () => {
    for (let attempt = 0; attempt < 5; attempt++) {
      if (stopped) return { failed: true };
      try {
        const fd = new FormData();
        fd.append('cid', JF_CID);
        fd.append('nick', name);
        fd.append('text', text);
        fd.append('file', new Blob([imageBytes], { type: mime || 'image/jpeg' }), filename || 'photo.jpg');
        const res = await fetch(`${JF_BASE}/WatchChat/send-image`, {
          method: 'POST',
          body: fd,
          signal: AbortSignal.timeout(20000),
        });
        const data = await res.json().catch(() => null);
        if (res.ok && data && data.ok) {
          const msgId = data.message && typeof data.message.id === 'number' ? data.message.id : null;
          if (msgId !== null) {
            boundedAdd(injectedJfSet, state.injectedJfIds, msgId, MAX_INJECTED_JF_IDS);
          }
          return { ok: true, id: msgId };
        }
        if (res.status === 404 || res.status === 405) {
          return { failed: true, unsupported: true };
        }
        const errCode = data && data.code;
        if (errCode === 'rate_limited') {
          await sleep(Math.min(8000, 1000 * Math.pow(2, attempt)));
          continue;
        }
        log('warn', `Jellyfin /send-image rejected: ${JSON.stringify(data)}`);
        return { failed: true };
      } catch (e) {
        log('warn', 'Jellyfin /send-image network error: ' + e.message);
        return { failed: true, error: e.message };
      }
    }
    return { failed: true };
  })();

  inflightJfPosts.add(task);
  try {
    return await task;
  } finally {
    inflightJfPosts.delete(task);
  }
}

async function drainFromMessenger() {
  if (draining) {
    drainAgain = true;
    return;
  }
  if (!runtime.botReady) return;
  draining = true;
  try {
    do {
      drainAgain = false;
      const result = await pageCall('collectMessages', [{ limit: 500 }], 45000);
      if (!result || !result.ok) break;
      const items = (result.messages || []).filter((m) => typeof m.seq === 'number').sort((a, b) => a.seq - b.seq);
      const botId = state.botUserId;
      let changed = false;

      for (const m of items) {
        if (processedMsgrSet.has(m.seq)) continue;
        // Never forward our own messages (prevents messenger -> Jellyfin echo of bot posts).
        if (m.outgoing || (botId && m.senderUserId === botId)) {
          markMsgrSeqDone(m.seq);
          changed = true;
          continue;
        }
        if (m.deleted) {
          markMsgrSeqDone(m.seq);
          changed = true;
          continue;
        }
        if (m.state !== 'ok') {
          // Wait for sender key / decryption; keep unmarked so next drain retries it.
          continue;
        }
        const nick = (m.authorName || '').replace(/\s+/g, ' ').trim() || 'Участник мессенджера';
        let posted = null;
        if (m.photo && m.photo.mediaId) {
          try {
            const bytes = await decryptPhotoToBuffer(m.photo);
            const ext = (m.photo.mime === 'image/png') ? '.png' : (m.photo.mime === 'image/gif') ? '.gif' : (m.photo.mime === 'image/webp') ? '.webp' : '.jpg';
            posted = await postImageToJellyfin(nick, bytes, m.photo.caption || '', m.photo.mime || 'image/jpeg', 'photo' + ext);
          } catch (e) {
            log('warn', 'photo bridge msgr->jf failed: ' + e.message);
            posted = { failed: true, error: e.message };
          }
          if (posted && posted.unsupported) {
            const fallback = (m.photo.caption && String(m.photo.caption).trim()) ? String(m.photo.caption).trim() : '[Фото — смотрите в мессенджере]';
            posted = await postToJellyfin(nick, fallback);
          } else if (posted && posted.failed && !posted.ok) {
            // If upload failed for transient/media reasons, fallback to text so seq is not stuck forever.
            const fallback = (m.photo.caption && String(m.photo.caption).trim()) ? String(m.photo.caption).trim() : '[Фото — смотрите в мессенджере]';
            const fb = await postToJellyfin(nick, fallback);
            if (fb && fb.ok) posted = fb;
          }
        } else {
          const text = m.bridgeText;
          if (!text || !String(text).trim()) {
            markMsgrSeqDone(m.seq);
            changed = true;
            continue;
          }
          posted = await postToJellyfin(nick, text);
        }
        // Mark done on success OR permanent failure (never spin forever on a poison row).
        markMsgrSeqDone(m.seq);
        changed = true;
        if (posted && posted.ok) {
          state.stats.msgrToJf++;
          runtime.lastBridgeActivityAt = Date.now();
        } else {
          state.stats.errors++;
        }
        if (changed) { saveStateSync(); changed = false; }
      }
      if (changed) saveStateSync();
    } while (drainAgain);
  } catch (e) {
    log('warn', 'drainFromMessenger failed: ' + e.message);
    state.stats.errors++;
  } finally {
    draining = false;
  }
}

/* ---------------- Jellyfin -> Messenger poller ---------------- */

let stopped = false;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function jfPoll(params, timeoutMs) {
  const qs = new URLSearchParams();
  qs.set('cid', JF_CID);
  qs.set('bridge', '1');
  for (const [k, v] of Object.entries(params)) {
    if (v !== null && v !== undefined) qs.set(k, String(v));
  }
  const res = await fetch(`${JF_BASE}/WatchChat/poll?${qs.toString()}`, {
    signal: AbortSignal.timeout(timeoutMs),
    headers: { 'X-WatchChat-Lang': 'ru' },
  });
  if (!res.ok) throw new Error(`Jellyfin poll HTTP ${res.status}`);
  return res.json();
}

async function fetchJellyfinMediaBytes(imagePath) {
  const p = String(imagePath || '');
  if (!p.startsWith('/WatchChat/media/')) throw new Error('bad media path');
  const res = await fetch(`${JF_BASE}${p}`, { signal: AbortSignal.timeout(30000) });
  if (!res.ok) throw new Error('jf media http ' + res.status);
  const mime = (res.headers.get('content-type') || 'image/jpeg').split(';')[0].trim() || 'image/jpeg';
  const buf = Buffer.from(await res.arrayBuffer());
  if (!buf.length) throw new Error('empty media');
  if (buf.length > 5 * 1024 * 1024) throw new Error('media too large');
  return { bytesB64: buf.toString('base64'), mime };
}

async function sendToMessengerFromJellyfin(m) {
  const cleanNick = String((m && m.nick) || 'Guest').replace(/[\r\n]+/g, ' ').trim() || 'Guest';
  const kind = m && m.kind === 'image' ? 'image' : 'text';
  const caption = String((m && m.text) || '').replace(/\r\n/g, '\n').trim();

  if (kind === 'image' && m && typeof m.image === 'string' && m.image) {
    for (let attempt = 0; attempt < 5; attempt++) {
      if (stopped) return false;
      try {
        const media = await fetchJellyfinMediaBytes(m.image);
        const bodyCaption = caption ? `${cleanNick}: ${caption}` : cleanNick;
        const sent = await pageCall('sendPhoto', [{ bytesB64: media.bytesB64, mime: media.mime, caption: bodyCaption, name: 'photo' }], 90000);
        if (!sent || sent.ok !== true) throw new Error('sendPhoto rejected');
        return true;
      } catch (e) {
        state.stats.errors++;
        log('warn', `send photo to messenger failed (attempt ${attempt + 1}): ${e.message}`);
        await sleep(1000 * Math.pow(2, attempt));
        if (e.message.includes('browser') || e.message.includes('timed out') || e.message.includes('pageCall')) {
          if (sessionReject && !runtime.botReady) break;
        }
      }
    }
    // Last resort: notify the messenger group in text instead of dropping the photo silently.
    try {
      await pageCall('sendText', [`${cleanNick}: [📷 Фото — смотрите в WatchChat]`], 45000);
    } catch { /* ignore */ }
    return false;
  }

  const cleanText = caption;
  if (!cleanText) return true;
  const body = `${cleanNick}: ${cleanText}`;
  for (let attempt = 0; attempt < 5; attempt++) {
    if (stopped) return false;
    try {
      await pageCall('sendText', [body], 45000);
      return true;
    } catch (e) {
      state.stats.errors++;
      log('warn', `send to messenger failed (attempt ${attempt + 1}): ${e.message}`);
      await sleep(1000 * Math.pow(2, attempt));
      if (e.message.includes('browser') || e.message.includes('timed out') || e.message.includes('pageCall')) {
        if (sessionReject && !runtime.botReady) break;
      }
    }
  }
  return false;
}

async function jellyfinLoop() {
  log('info', `Jellyfin poller started -> ${JF_BASE}`);
  while (!stopped) {
    try {
      if (!runtime.botReady) {
        await sleep(1500);
        continue;
      }
      if (state.lastJellyfinId === null || state.jellyfinEpoch === null) {
        const snap = await jfPoll({ timeout: 0 }, 10000);
        state.jellyfinEpoch = snap.epoch;
        state.lastJellyfinId = snap.last_id;
        saveStateSync();
        log('info', `initialized Jellyfin cursor last_id=${state.lastJellyfinId} epoch=${state.jellyfinEpoch}`);
        continue;
      }
      const since = state.lastJellyfinId;
      const epoch = state.jellyfinEpoch;
      const data = await jfPoll({ since, epoch, timeout: JF_TIMEOUT_MS }, JF_TIMEOUT_MS + 12000);
      if (stopped || !data) continue;

      if (data.epoch !== epoch) {
        // Admin cleared history (or Jellyfin restarted with new epoch): reset cursor cleanly.
        log('info', `Jellyfin epoch changed ${epoch} -> ${data.epoch}, resetting poll cursor`);
        state.jellyfinEpoch = data.epoch;
        state.lastJellyfinId = data.last_id;
        saveStateSync();
        continue;
      }

      let msgs = Array.isArray(data.messages) ? data.messages.filter((m) => m && typeof m.id === 'number') : [];
      msgs.sort((a, b) => a.id - b.id);

      // Wait for any in-flight messenger->Jellyfin POSTs so their returned IDs are in injectedJfSet.
      if (inflightJfPosts.size > 0) {
        await Promise.allSettled([...inflightJfPosts]);
      }

      for (const m of msgs) {
        if (stopped || !runtime.botReady) break;
        if (m.id <= state.lastJellyfinId) continue;
        if (injectedJfSet.has(m.id)) {
          state.lastJellyfinId = m.id;
          saveStateSync();
          continue;
        }
        const ok = await sendToMessengerFromJellyfin(m);
        state.lastJellyfinId = m.id;
        if (ok) {
          state.stats.jfToMsgr++;
          runtime.lastBridgeActivityAt = Date.now();
        } else {
          state.stats.errors++;
        }
        saveStateSync();
      }
    } catch (e) {
      if (!stopped) {
        log('warn', 'Jellyfin poll loop error: ' + e.message);
        await sleep(2000);
      }
    }
  }
}

/* ---------------- Page event handling ---------------- */

function handlePageEvent(type, payload) {
  try {
    if (type === 'connection') {
      const prev = runtime.connection;
      runtime.connection = payload?.state || 'unknown';
      if (prev !== runtime.connection) {
        log('info', `messenger connection: ${runtime.connection}`);
        // Reconnected: flush anything that might have arrived while offline.
        if (runtime.connection === 'connected') scheduleDrain(500);
      }
    } else if (type === 'messages') {
      if (payload?.change === 'added' || payload?.change === 'updated') scheduleDrain(100);
    } else if (type === 'chats' || type === 'newMemberPending') {
      pageCall('acceptPendingMembers', [], 20000)
        .then(() => refreshStatus())
        .catch(() => {});
    } else if (type === 'keyChange') {
      log('warn', 'SECURITY: member identity key change requires manual verification (not auto-accepted)', payload);
    } else if (type === 'log') {
      const lvl = payload?.level === 'warn' ? 'warn' : 'info';
      log(lvl, '[page] ' + String(payload?.msg || ''));
    }
  } catch (e) {
    log('warn', 'handlePageEvent error: ' + e.message);
  }
}

async function refreshStatus() {
  try {
    const st = await pageCall('status', [], 15000);
    if (st && st.ok) {
      if (st.chatId && st.chatId !== state.chatId) {
        state.chatId = st.chatId;
        saveStateSync();
      }
      if (st.botUserId) state.botUserId = st.botUserId;
      runtime.connection = st.connectionState || runtime.connection;
      runtime.membersCount = st.membersCount ?? runtime.membersCount;
      runtime.pendingMembersCount = Array.isArray(st.pendingMembers) ? st.pendingMembers.length : 0;
    }
  } catch {
    /* heartbeat handles failures */
  }
}

async function refreshInvite() {
  if (!runtime.botReady) return;
  try {
    const inv = await pageCall('ensureInvite', [{ ttlSec: INVITE_TTL_SEC, minRemainingMs: INVITE_RENEW_BEFORE_MS }], 45000);
    if (inv && inv.code) {
      state.invite = inv;
      saveStateSync();
      log('info', `invite ready, expires ${new Date(inv.expiresAt).toISOString()}`);
    }
  } catch (e) {
    log('warn', 'ensureInvite failed: ' + e.message);
  }
}

/* ---------------- Local origin proxy (page + Engine HTTP/WS) ---------------- */

const MIME_HTML = 'text/html; charset=utf-8';
const MIME_JS = 'application/javascript; charset=utf-8';
const BRIDGE_HTML = `<!doctype html>
<html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>WatchChat Bridge Bot</title></head>
<body><script src="/page.bundle.js"></script></body></html>`;

function readBundle() {
  return fs.readFileSync(BUNDLE_FILE);
}

async function proxyToMessenger(req, res) {
  try {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const bodyBuf = chunks.length ? Buffer.concat(chunks) : undefined;
    const method = req.method || 'GET';

    const headers = {};
    for (const [k, v] of Object.entries(req.headers)) {
      const lk = k.toLowerCase();
      if (['host', 'origin', 'referer', 'connection', 'keep-alive', 'transfer-encoding', 'accept-encoding', 'content-length'].includes(lk)) continue;
      if (v !== undefined) headers[lk] = Array.isArray(v) ? v.join(', ') : v;
    }
    headers.origin = MSGR_ORIGIN;
    headers.referer = MSGR_ORIGIN + '/';

    const upstream = await fetch(MSGR_UPSTREAM + req.url, {
      method,
      headers,
      body: method === 'GET' || method === 'HEAD' ? undefined : bodyBuf,
      redirect: 'manual',
      signal: AbortSignal.timeout(30000),
    });

    const outHeaders = {};
    upstream.headers.forEach((v, k) => {
      const lk = k.toLowerCase();
      if (['content-encoding', 'content-length', 'transfer-encoding', 'connection', 'set-cookie', 'content-security-policy'].includes(lk)) return;
      outHeaders[k] = v;
    });
    // Never apply chat-app's CSP/frame-ancestors headers to our own static proxy responses;
    // API JSON responses are unaffected anyway. Keep nosniff off only if upstream set it for HTML.
    const setCookies = upstream.headers.getSetCookie ? upstream.headers.getSetCookie() : [];
    if (setCookies.length) outHeaders['set-cookie'] = setCookies.map((c) => c.replace(/;\s*Secure/gi, ''));

    const buf = Buffer.from(await upstream.arrayBuffer());
    res.writeHead(upstream.status, outHeaders);
    res.end(buf);
  } catch (e) {
    log('warn', 'HTTP proxy error ' + req.url + ': ' + e.message);
    if (!res.headersSent) res.writeHead(502, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'bridge_proxy_error' }));
  }
}

function startPageProxyServer() {
  const wss = new WebSocketServer({ noServer: true, maxPayload: 256 * 1024 });

  const server = http.createServer((req, res) => {
    const url = (req.url || '/').split('?')[0];
    if (req.method === 'GET' && url === '/bridge.html') {
      res.writeHead(200, {
        'Content-Type': MIME_HTML,
        'Cache-Control': 'no-store',
        'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self' ws://127.0.0.1:" + PAGE_PORT + "; img-src 'self' data: blob:; worker-src 'self' blob:; font-src 'self' data:",
      });
      res.end(BRIDGE_HTML);
      return;
    }
    if (req.method === 'GET' && url === '/page.bundle.js') {
      try {
        const js = readBundle();
        res.writeHead(200, { 'Content-Type': MIME_JS, 'Cache-Control': 'no-store' });
        res.end(js);
      } catch (e) {
        res.writeHead(500, { 'Content-Type': 'text/plain' });
        res.end('bundle missing: ' + e.message);
      }
      return;
    }
    proxyToMessenger(req, res);
  });

  server.on('upgrade', (req, socket, head) => {
    if (!(req.url || '').startsWith('/ws')) {
      socket.destroy();
      return;
    }
    wss.handleUpgrade(req, socket, head, (clientWs) => {
      const upstream = new WsClient(MSGR_WS_URL, {
        origin: MSGR_ORIGIN,
        headers: { Cookie: req.headers.cookie || '' },
        handshakeTimeout: 15000,
        maxPayload: 256 * 1024,
      });
      const queued = [];
      let closed = false;

      const closeBoth = (code, reason) => {
        if (closed) return;
        closed = true;
        const c = typeof code === 'number' && code >= 1000 && code < 5000 && ![1004, 1005, 1006, 1015].includes(code) ? code : 1000;
        try { if (clientWs.readyState === 0 || clientWs.readyState === 1) clientWs.close(c); } catch { /* ignore */ }
        try { if (upstream.readyState === 0 || upstream.readyState === 1) upstream.close(c); } catch { /* ignore */ }
      };

      clientWs.on('message', (data, isBinary) => {
        if (isBinary) return;
        if (upstream.readyState === WsClient.OPEN) upstream.send(data.toString());
        else if (upstream.readyState === WsClient.CONNECTING) queued.push(data.toString());
      });
      clientWs.on('close', (code) => closeBoth(code));
      clientWs.on('error', () => closeBoth(1000));

      upstream.on('open', () => {
        while (queued.length) {
          if (upstream.readyState === WsClient.OPEN) upstream.send(queued.shift());
          else break;
        }
      });
      upstream.on('message', (data, isBinary) => {
        if (isBinary) return;
        if (clientWs.readyState === WsClient.OPEN) clientWs.send(data.toString());
      });
      upstream.on('close', (code) => closeBoth(code));
      upstream.on('error', (err) => {
        log('warn', 'WS upstream error: ' + err.message);
        closeBoth(1000);
      });
    });
  });

  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(PAGE_PORT, PAGE_HOST, () => {
      log('info', `page origin proxy listening on http://${PAGE_HOST}:${PAGE_PORT} -> ${MSGR_UPSTREAM} (Origin ${MSGR_ORIGIN})`);
      resolve(server);
    });
  });
}

/* ---------------- Read-only public bridge-info endpoint ---------------- */

function startInfoServer() {
  const server = http.createServer((req, res) => {
    const cors = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Access-Control-Allow-Headers': '*',
      'Cache-Control': 'no-store',
    };
    if (req.method === 'OPTIONS') {
      res.writeHead(204, cors);
      res.end();
      return;
    }
    const url = (req.url || '/').split('?')[0];
    if (req.method === 'GET' && (url === '/bridge-info' || url === '/')) {
      res.writeHead(200, { ...cors, 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(bridgeInfoPayload()));
      return;
    }
    if (req.method === 'GET' && url === '/health') {
      res.writeHead(200, { ...cors, 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: true, ready: runtime.botReady, connection: runtime.connection, chatId: state.chatId, uptimeSec: Math.round((Date.now() - t0Boot) / 1000) }));
      return;
    }
    res.writeHead(404, { ...cors, 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: false, error: 'not_found' }));
  });

  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(INFO_PORT, '0.0.0.0', () => {
      log('info', `bridge-info endpoint listening on http://0.0.0.0:${INFO_PORT}/bridge-info`);
      resolve(server);
    });
  });
}

/* ---------------- Chromium session lifecycle ---------------- */

async function runBrowserSession() {
  const context = await chromium.launchPersistentContext(PROFILE_DIR, {
    executablePath: CHROMIUM_PATH,
    headless: true,
    viewport: { width: 960, height: 700 },
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--disable-gpu',
      '--disable-background-timer-throttling',
      '--disable-backgrounding-occluded-windows',
      '--disable-renderer-backgrounding',
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-features=Translate,MediaRouter',
    ],
  });

  let localReject = null;
  const sessionDeath = new Promise((_, reject) => { localReject = reject; sessionReject = reject; });
  sessionDeath.catch(() => { /* handled by outer race */ });

  const pages = context.pages();
  const page = pages[0] || (await context.newPage());
  for (const extra of pages.slice(1)) {
    try { await extra.close(); } catch { /* ignore */ }
  }

  page.on('crash', () => {
    log('error', 'browser page crashed');
    localReject(new Error('page crashed'));
  });
  context.on('close', () => {
    localReject(new Error('browser context closed'));
  });
  page.on('pageerror', (err) => log('warn', 'page uncaught error: ' + String(err.message || err).slice(0, 200)));

  let timers = [];
  try {
    await page.exposeBinding('__bridgeEmit', (_source, type, payload) => handlePageEvent(type, payload));
    currentPage = page;
    await page.goto(`http://${PAGE_HOST}:${PAGE_PORT}/bridge.html`, { waitUntil: 'load', timeout: 30000 });

    const welcomeText =
      `🎬 Это группа «${GROUP_NAME}» — двусторонний мост в чат Jellyfin во время фильма. ` +
      `Сообщения из Jellyfin появляются здесь с ником зрителя, а ваши сообщения отсюда — в чате плеера под вашим именем. ` +
      `Чтобы позвать друзей, отправьте им ссылку-приглашение этой группы.`;

    let bootCleanup = null;
    if (process.env.BRIDGE_BOOT_CLEANUP) {
      try { bootCleanup = JSON.parse(process.env.BRIDGE_BOOT_CLEANUP); } catch (e) { log('warn', 'bad BRIDGE_BOOT_CLEANUP JSON: ' + e.message); }
    }

    log('info', 'initializing Engine in Chromium...');
    const st = await pageCall('init', [{
      botName: BOT_NAME,
      groupName: GROUP_NAME,
      chatId: state.chatId || null,
      welcomeText,
      origin: MSGR_ORIGIN,
      autoAccept: AUTO_ACCEPT,
      botInviteCode: process.env.BOT_INVITE_CODE || undefined,
      botSetupToken: process.env.BOT_SETUP_TOKEN || undefined,
      cleanup: bootCleanup || undefined,
    }], 120000);

    if (!st || !st.ok || !st.chatId) throw new Error('engine init failed: ' + JSON.stringify(st));
    state.chatId = st.chatId;
    state.botUserId = st.botUserId || state.botUserId;
    runtime.connection = st.connectionState || 'connected';
    runtime.membersCount = st.membersCount || 1;
    runtime.botReady = true;
    saveStateSync();
    log('info', `bridge bot ONLINE chatId=${st.chatId} botUserId=${st.botUserId} members=${st.membersCount}`);

    await refreshInvite();

    // On first ever run (no processed seqs and fresh cursor), do not dump pre-existing group backlog into Jellyfin.
    if (!state.processedMsgrSeqs.length && !state.lastMsgrBootstrapped) {
      try {
        const snap = await pageCall('collectMessages', [{ limit: 500 }], 45000);
        for (const m of (snap?.messages || [])) {
          if (typeof m.seq === 'number') markMsgrSeqDone(m.seq);
        }
        state.lastMsgrBootstrapped = true;
        saveStateSync();
        log('info', `bootstrapped messenger cursor over ${processedMsgrSet.size} existing messages`);
      } catch (e) {
        log('warn', 'initial cursor bootstrap failed (will dedupe via botUserId): ' + e.message);
      }
    }

    scheduleDrain(800);

    timers.push(setInterval(() => scheduleDrain(10), 3500));
    timers.push(setInterval(() => refreshStatus(), 20000));
    timers.push(setInterval(() => {
      pageCall('acceptPendingMembers', [], 30000)
        .then((r) => { if (r && r.accepted) log('info', `auto-accepted ${r.accepted} group members`); })
        .catch(() => {});
      refreshStatus();
    }, 60000));
    timers.push(setInterval(() => refreshInvite(), 6 * 3600 * 1000));

    // Heartbeat with hard timeout -> forces session restart if renderer hangs.
    timers.push(setInterval(() => {
      pageCall('ping', [], 12000)
        .then((r) => {
          if (!r || !r.ok) {
            log('error', 'heartbeat reported engine missing in page, restarting session');
            localReject(new Error('engine missing in page'));
          }
        })
        .catch((e) => {
          log('error', 'heartbeat failed, restarting browser session: ' + e.message);
          localReject(new Error('heartbeat failed: ' + e.message));
        });
    }, 25000));

    await sessionDeath;
  } finally {
    runtime.botReady = false;
    currentPage = null;
    sessionReject = null;
    for (const t of timers) clearInterval(t);
    try { await context.close(); } catch { /* ignore */ }
  }
}

/* ---------------- Main ---------------- */

async function main() {
  log('info', `WatchChat <-> self-hosted-chat bridge starting. data=${DATA_DIR} msgr=${MSGR_UPSTREAM} public=${PUBLIC_MSGR_URL} jellyfin=${JF_BASE}`);

  const pageServer = await startPageProxyServer();
  const infoServer = await startInfoServer();

  jellyfinLoop().catch((e) => log('error', 'fatal jellyfinLoop exit: ' + e.message));

  let backoff = 2000;
  while (!stopped) {
    try {
      await runBrowserSession();
      backoff = 2000;
    } catch (e) {
      runtime.botReady = false;
      runtime.lastError = String(e?.message || e).slice(0, 300);
      state.stats.errors++;
      log('error', `browser session ended: ${runtime.lastError}; retrying in ${backoff}ms`);
      await sleep(backoff);
      backoff = Math.min(backoff * 2, 60000);
    }
    if (!stopped) await sleep(500);
  }

  try { pageServer.close(); } catch { /* ignore */ }
  try { infoServer.close(); } catch { /* ignore */ }
  process.exit(0);
}

async function shutdown(sig) {
  if (stopped) return;
  stopped = true;
  log('info', `received ${sig}, shutting down cleanly...`);
  if (sessionReject) sessionReject(new Error('shutdown'));
  saveStateSync();
  setTimeout(() => process.exit(0), 6000).unref();
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

main().catch((e) => {
  log('error', 'fatal supervisor error: ' + (e?.stack || e));
  process.exit(1);
});
