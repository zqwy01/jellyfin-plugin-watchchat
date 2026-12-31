/**
 * WatchChat <-> self-hosted-chat bridge: in-browser bot controller.
 *
 * Runs inside a dedicated headless Chromium profile (persistent IndexedDB + WebCrypto).
 * Uses the official self-hosted-chat Engine: private keys are generated non-extractable
 * and never leave browser IndexedDB. Supervisor talks to window.WCBridgeBot via JSON only.
 */
import { Engine, openIdbStore } from '@shc-engine';
import type { MessageBody } from '@shc-engine';

declare global {
  interface Window {
    WCBridgeBot: BotController;
    __bridgeEmit?: (type: string, payload: unknown) => void;
  }
}

const LS_CHAT_KEY = 'wc_bridge_chat_id_v1';
const LS_INVITE_KEY = 'wc_bridge_invite_v1';
const LS_NAMES_KEY = 'wc_bridge_names_v1';

interface InviteCache {
  chatId: string;
  code: string;
  inviteId: string;
  expiresAt: number; // ms epoch
}

function emit(type: string, payload: unknown): void {
  try {
    if (typeof window.__bridgeEmit === 'function') window.__bridgeEmit(type, payload);
  } catch {
    /* never break engine callbacks */
  }
}

function normalizeMs(ts: number): number {
  return ts > 0 && ts < 1e12 ? ts * 1000 : ts;
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

function b64uToBytes(s: string): Uint8Array {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/');
  const pad = b64.length % 4 ? '='.repeat(4 - (b64.length % 4)) : '';
  const bin = atob(b64 + pad);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
function concatBytes(parts: Uint8Array[]): Uint8Array {
  let n = 0; for (const p of parts) n += p.length;
  const out = new Uint8Array(n); let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}
function u32be(v: number): Uint8Array {
  const b = new Uint8Array(4); new DataView(b.buffer).setUint32(0, v, false); return b;
}
async function decryptMediaBlob(params: { mediaId: string; key: string; noncePrefix: string; ctSha256: string; mime: string; size: number }): Promise<Uint8Array> {
  const key = b64uToBytes(params.key);
  const prefix = b64uToBytes(params.noncePrefix);
  if (key.length !== 32 || prefix.length !== 8) throw new Error('bad media key');
  const res = await fetch('/api/media/' + encodeURIComponent(params.mediaId), { credentials: 'same-origin' });
  if (!res.ok) throw new Error('media http ' + res.status);
  const ct = new Uint8Array(await res.arrayBuffer());
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', ct));
  const b64 = btoa(String.fromCharCode(...digest)).replace(/[+]/g, '-').replace(/[/]/g, '_').replace(/=+$/, '');
  if (b64 !== params.ctSha256) throw new Error('media digest mismatch');
  const cryptoKey = await crypto.subtle.importKey('raw', key, { name: 'AES-GCM' }, false, ['decrypt']);
  const CHUNK = 64 * 1024;
  const TAG = 16;
  const CHUNK_CT = CHUNK + TAG;
  const n = Math.ceil(ct.length / CHUNK_CT);
  const out: Uint8Array[] = [];
  let plainTotal = 0;
  for (let i = 0; i < n; i++) {
    const piece = ct.subarray(i * CHUNK_CT, Math.min((i + 1) * CHUNK_CT, ct.length));
    const final = i === n - 1;
    if (!final && piece.length !== CHUNK_CT) throw new Error('chunk size');
    const nonce = concatBytes([prefix, u32be(i)]);
    const aad = concatBytes([new TextEncoder().encode('media-v1'), u32be(i), new Uint8Array([final ? 1 : 0])]);
    const plain = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: nonce, additionalData: aad, tagLength: 128 }, cryptoKey, piece));
    plainTotal += plain.length;
    if (plainTotal > params.size) throw new Error('size');
    out.push(plain);
  }
  if (plainTotal !== params.size) throw new Error('size mismatch');
  return concatBytes(out);
}

function bytesToB64u(bytes: Uint8Array): string {
  let bin = ''; for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/[+]/g, '-').replace(/[/]/g, '_').replace(/=+$/, '');
}
function randBytes(n: number): Uint8Array { const b = new Uint8Array(n); crypto.getRandomValues(b); return b; }
async function sha256B64u(data: Uint8Array): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', data as unknown as BufferSource));
  return bytesToB64u(digest);
}
async function encryptAndUploadMedia(chatId: string, plain: Uint8Array, mime: string): Promise<{ mediaId: string; key: string; noncePrefix: string; ctSha256: string; mime: string; size: number }> {
  const keyBytes = randBytes(32);
  const prefix = randBytes(8);
  const mediaId = crypto.randomUUID();
  const cryptoKey = await crypto.subtle.importKey('raw', keyBytes, { name: 'AES-GCM' }, false, ['encrypt']);
  const CHUNK = 64 * 1024;
  const n = plain.length > 0 && plain.length % CHUNK === 0 ? plain.length / CHUNK : Math.floor(plain.length / CHUNK) + 1;
  const parts: Uint8Array[] = [];
  for (let i = 0; i < n; i++) {
    const chunk = plain.subarray(i * CHUNK, Math.min((i + 1) * CHUNK, plain.length));
    const final = i === n - 1;
    const nonce = concatBytes([prefix, u32be(i)]);
    const aad = concatBytes([new TextEncoder().encode('media-v1'), u32be(i), new Uint8Array([final ? 1 : 0])]);
    const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce, additionalData: aad, tagLength: 128 }, cryptoKey, chunk as unknown as BufferSource));
    parts.push(ct);
  }
  const cipher = concatBytes(parts);
  const ctSha256 = await sha256B64u(cipher);
  // upload in one POST (small images only; bridge caps size anyway)
  const q = new URLSearchParams({ id: mediaId, chat: chatId, total: String(cipher.length), offset: '0' });
  const res = await fetch('/api/media?' + q.toString(), { method: 'POST', credentials: 'same-origin', body: cipher as unknown as BodyInit });
  if (!res.ok) throw new Error('media upload http ' + res.status);
  return { mediaId, key: bytesToB64u(keyBytes), noncePrefix: bytesToB64u(prefix), ctSha256, mime, size: plain.length };
}

/** Kinds bridged from messenger into WatchChat (as text or a compact media notice). */
const NOTICE_KINDS: Record<string, string> = {
  photo: '[📷 Фото — смотрите в мессенджере]',
  file: '[📎 Файл — смотрите в мессенджере]',
  voice: '[🎤 Голосовое сообщение — в мессенджере]',
  vnote: '[🎥 Видеосообщение — в мессенджере]',
};

class BotController {
  engine: Engine | null = null;
  chatId: string | null = null;
  botUserId: string | null = null;
  autoAccept = true;
  started = false;
  starting: Promise<Record<string, unknown>> | null = null;
  nameCache: Record<string, string> = {};
  private noticeKinds = NOTICE_KINDS;

  constructor() {
    try {
      this.nameCache = JSON.parse(localStorage.getItem(LS_NAMES_KEY) || '{}') || {};
    } catch {
      this.nameCache = {};
    }
  }

  private rememberName(userId: string, name?: string): string {
    if (!userId) return '';
    if (name && name.trim()) {
      this.nameCache[userId] = name.trim();
      try { localStorage.setItem(LS_NAMES_KEY, JSON.stringify(this.nameCache)); } catch { /* quota */ }
      return this.nameCache[userId];
    }
    return this.nameCache[userId] || '';
  }

  init(opts: {
    botName: string;
    groupName: string;
    chatId?: string | null;
    welcomeText: string;
    origin: string;
    autoAccept?: boolean;
    botInviteCode?: string;
    botSetupToken?: string;
    cleanup?: { removeUserIds?: string[]; deleteClientMsgIds?: string[]; deleteTextMessagesSinceTs?: number };
  }): Promise<Record<string, unknown>> {
    if (this.engine) return Promise.resolve(this.status());
    if (this.starting) return this.starting;
    this.starting = this._init(opts).finally(() => { this.starting = null; });
    return this.starting;
  }

  private async _init(opts: {
    botName: string;
    groupName: string;
    chatId?: string | null;
    welcomeText: string;
    origin: string;
    autoAccept?: boolean;
    botInviteCode?: string;
    botSetupToken?: string;
    cleanup?: { removeUserIds?: string[]; deleteClientMsgIds?: string[]; deleteTextMessagesSinceTs?: number };
  }): Promise<Record<string, unknown>> {
    const t0 = Date.now();
    this.autoAccept = opts.autoAccept !== false;
    const baseUrl = location.origin;
    const wsUrl = (location.origin.replace(/^http/, 'ws')) + '/ws';

    const store = await openIdbStore('wc-bridge');
    const engine = await Engine.create({
      store,
      baseUrl,
      origin: opts.origin,
      wsUrl,
      appVersion: { tag: 'watchchat-bridge', build: '1.0.0' },
    });
    this.engine = engine;

    engine.subscribe((type, payload) => {
      try {
        if (type === 'connection') {
          emit('connection', payload);
        } else if (type === 'messages') {
          const p = payload as { chatId: string; change: string; seqs: number[] };
          if (this.chatId && p.chatId === this.chatId) {
            emit('messages', { chatId: p.chatId, change: p.change, count: p.seqs ? p.seqs.length : 0 });
          }
        } else if (type === 'chats') {
          const p = payload as { chatIds?: string[] };
          if (this.chatId && p.chatIds && p.chatIds.includes(this.chatId)) {
            emit('chats', { chatId: this.chatId });
          }
        } else if (type === 'newMemberPending') {
          const p = payload as { chatId: string; userId: string };
          emit('newMemberPending', p);
          if (this.autoAccept && this.chatId && p.chatId === this.chatId && p.userId !== this.botUserId) {
            engine.acceptMember(p.chatId, p.userId)
              .then(() => emit('log', { level: 'info', msg: 'acceptMember ok for ' + p.userId }))
              .catch((e: unknown) => emit('log', { level: 'warn', msg: 'acceptMember failed: ' + String((e as Error)?.message || e) }));
          }
        } else if (type === 'keyChange') {
          // Never auto-accept identity key changes silently: surface to operator.
          emit('keyChange', payload);
        } else if (type === 'error') {
          const p = payload as { code?: string; message?: string };
          emit('log', { level: 'warn', msg: 'engine error: ' + String(p.code || '') + ' ' + String(p.message || '').slice(0, 200) });
        }
      } catch {
        /* ignore listener errors */
      }
    });

    if (engine.sessionState === 'unregistered') {
      const regInput = opts.botSetupToken
        ? { setupToken: opts.botSetupToken }
        : opts.botInviteCode
          ? { inviteCode: opts.botInviteCode }
          : { open: true };
      emit('log', { level: 'info', msg: 'registering bridge bot account (' + (opts.botSetupToken ? 'setupToken' : opts.botInviteCode ? 'inviteCode' : 'open') + ')' });
      await engine.onboard({ ...regInput, displayName: opts.botName });
    } else if (engine.sessionState === 'locked') {
      throw new Error('bridge session is app-locked (unexpected)');
    }

    if (!this.started) {
      await engine.start();
      this.started = true;
    }

    const prof = await engine.getProfile().catch(() => null);
    if (!prof || prof.name !== opts.botName) {
      await engine.setProfile({ name: opts.botName });
    }
    this.botUserId = engine.me.userId;

    // Wait for websocket connection + initial hello/catch-up (best effort with timeouts).
    const deadline = Date.now() + 40000;
    while (Date.now() < deadline && engine.connectionState !== 'connected') {
      await sleep(300);
    }
    const catchDeadline = Date.now() + 15000;
    while (Date.now() < catchDeadline && engine.catchUpOutstanding > 0) {
      await sleep(250);
    }
    await sleep(500);

    const isActiveGroup = (id: string | null | undefined): boolean => {
      if (!id) return false;
      const c = engine.getChat(id);
      return !!c && c.kind === 'group' && c.state === 'active';
    };

    let chatId: string | null = null;
    const lsId = localStorage.getItem(LS_CHAT_KEY);
    const candidates = [lsId, opts.chatId || null];
    for (const cand of candidates) {
      if (isActiveGroup(cand)) { chatId = cand; break; }
    }

    // Fallback: look among known groups (in case localStorage was wiped and chatId changed).
    if (!chatId) {
      const groups = engine.listChats().filter((c) => c.kind === 'group' && c.state === 'active' && c.name === opts.groupName);
      if (groups.length > 0) chatId = groups[0].chatId;
    }

    let createdNew = false;
    if (!chatId) {
      chatId = await engine.createChat('group', opts.groupName);
      createdNew = true;
      localStorage.setItem(LS_CHAT_KEY, chatId);
      this.chatId = chatId;
      // Broadcast encrypted group name (createChat stores it locally only) and welcome text.
      await engine.enqueueBody(chatId, { v: 1, t: 'meta', op: 'name', name: opts.groupName } as MessageBody);
      if (opts.welcomeText) await engine.sendText(chatId, opts.welcomeText);
    } else {
      this.chatId = chatId;
      localStorage.setItem(LS_CHAT_KEY, chatId);
    }

    await this.acceptPendingMembers();

    // Optional operator-triggered housekeeping (env BRIDGE_BOOT_CLEANUP, JSON) on bot's own group only.
    if (opts.cleanup && (opts.cleanup.removeUserIds?.length || opts.cleanup.deleteClientMsgIds?.length || opts.cleanup.deleteTextMessagesSinceTs)) {
      const ids = new Set((opts.cleanup.deleteClientMsgIds || []).filter(Boolean));
      if (opts.cleanup.deleteTextMessagesSinceTs) {
        const snap = await this.collectMessages({ limit: 500 });
        for (const m of snap.messages || []) {
          if (m.kind === 'text' && m.state === 'ok' && !m.deleted && m.ts >= opts.cleanup.deleteTextMessagesSinceTs!) ids.add(m.clientMsgId);
        }
      }
      for (const uid of opts.cleanup.removeUserIds || []) {
        if (!uid || uid === engine.me.userId) continue;
        try {
          await engine.removeMember(chatId, uid);
          emit('log', { level: 'info', msg: 'cleanup: removed member ' + uid });
        } catch (err) {
          emit('log', { level: 'warn', msg: 'cleanup removeMember failed: ' + String((err as Error)?.message || err) });
        }
      }
      if (ids.size) {
        try {
          await engine.deleteMessagesForEveryone(chatId, [...ids]);
          emit('log', { level: 'info', msg: 'cleanup: deleted ' + ids.size + ' messages for everyone' });
        } catch (err) {
          emit('log', { level: 'warn', msg: 'cleanup deleteMessages failed: ' + String((err as Error)?.message || err) });
        }
      }
    }

    emit('log', { level: 'info', msg: `bridge bot initialized in ${Date.now() - t0}ms chatId=${chatId} createdNew=${createdNew} conn=${engine.connectionState}` });
    return this.status();
  }

  status(): Record<string, unknown> {
    const e = this.engine;
    if (!e) return { ok: false, engineReady: false };
    const chat = this.chatId ? e.getChat(this.chatId) : undefined;
    const members = chat ? chat.members.filter((m) => !m.left) : [];
    return {
      ok: true,
      engineReady: true,
      sessionState: e.sessionState,
      connectionState: e.connectionState,
      tabState: e.tabState,
      catchUpOutstanding: e.catchUpOutstanding,
      chatId: this.chatId,
      groupName: chat?.name || null,
      botUserId: e.me.userId || this.botUserId,
      membersCount: members.length,
      pendingMembers: members.filter((m) => m.newMemberPending).map((m) => m.userId),
    };
  }

  ping(): { ok: boolean; ts: number } {
    return { ok: !!this.engine, ts: Date.now() };
  }

  async acceptPendingMembers(): Promise<{ accepted: number }> {
    const e = this.engine;
    if (!e || !this.chatId) return { accepted: 0 };
    const chat = e.getChat(this.chatId);
    if (!chat) return { accepted: 0 };
    let accepted = 0;
    for (const m of chat.members) {
      if (m.left || m.self || !m.newMemberPending) continue;
      try {
        await e.acceptMember(this.chatId, m.userId);
        accepted++;
      } catch (err) {
        emit('log', { level: 'warn', msg: 'acceptPending member failed: ' + String((err as Error)?.message || err) });
      }
    }
    return { accepted };
  }

  async ensureInvite(opts?: { ttlSec?: number; minRemainingMs?: number; force?: boolean }): Promise<InviteCache> {
    const e = this.engine;
    if (!e || !this.chatId) throw new Error('bot not initialized');
    const ttlSec = opts?.ttlSec || 25 * 24 * 3600;
    const minRemaining = opts?.minRemainingMs ?? 5 * 24 * 3600 * 1000;
    let cached: InviteCache | null = null;
    try {
      const raw = JSON.parse(localStorage.getItem(LS_INVITE_KEY) || 'null');
      if (raw && raw.chatId === this.chatId && typeof raw.code === 'string' && typeof raw.expiresAt === 'number') {
        cached = { ...raw, expiresAt: normalizeMs(raw.expiresAt) };
      }
    } catch { /* ignore */ }

    if (!opts?.force && cached && cached.expiresAt - Date.now() > minRemaining) {
      return cached;
    }
    const inv = await e.createInvite(this.chatId, ttlSec);
    const out: InviteCache = {
      chatId: this.chatId,
      code: inv.code,
      inviteId: inv.inviteId,
      expiresAt: normalizeMs(inv.expiresAt),
    };
    try { localStorage.setItem(LS_INVITE_KEY, JSON.stringify(out)); } catch { /* ignore */ }
    emit('log', { level: 'info', msg: 'created chat invite, expiresAt=' + new Date(out.expiresAt).toISOString() });
    return out;
  }

  async sendText(text: string): Promise<{ ok: boolean; clientMsgId: string }> {
    const e = this.engine;
    if (!e || !this.chatId) throw new Error('bot not initialized');
    if (typeof text !== 'string' || !text.trim()) throw new Error('empty text');
    const clientMsgId = await e.sendText(this.chatId, text.slice(0, 3900));
    return { ok: true, clientMsgId };
  }

  async sendPhoto(params: { bytesB64: string; mime?: string; caption?: string; name?: string }): Promise<{ ok: boolean; clientMsgId: string }> {
    const e = this.engine;
    if (!e || !this.chatId) throw new Error('bot not initialized');
    const raw = b64uToBytes(params.bytesB64);
    if (!raw.length) throw new Error('empty image');
    if (raw.length > 5 * 1024 * 1024) throw new Error('image too large');
    const mime = params.mime || 'image/jpeg';
    // Read dimensions for body (best-effort)
    let w = 0, h = 0;
    try {
      const blob = new Blob([raw as unknown as BlobPart], { type: mime });
      const bmp = await createImageBitmap(blob);
      w = bmp.width; h = bmp.height; bmp.close();
    } catch { /* ignore */ }
    const media = await encryptAndUploadMedia(this.chatId, raw, mime);
    const body: any = {
      v: 1,
      t: 'photo',
      mediaId: media.mediaId,
      key: media.key,
      noncePrefix: media.noncePrefix,
      ctSha256: media.ctSha256,
      mime: media.mime,
      size: media.size,
      w: w || 1,
      h: h || 1,
    };
    const cap = (params.caption || '').trim();
    if (cap) body.caption = cap.slice(0, 1000);
    const clientMsgId = await e.enqueueBody(this.chatId, body);
    return { ok: true, clientMsgId };
  }

  /** Downloads encrypted media blob using the bot's authenticated browser session cookie. */
  async fetchMediaBytes(mediaId: string): Promise<{ ok: boolean; bytesB64?: string; status?: number }> {
    if (typeof mediaId !== 'string' || !mediaId) throw new Error('mediaId required');
    const res = await fetch('/api/media/' + encodeURIComponent(mediaId), { method: 'GET', credentials: 'same-origin' });
    if (!res.ok) return { ok: false, status: res.status };
    const buf = new Uint8Array(await res.arrayBuffer());
    if (!buf.length) throw new Error('empty media');
    const b64 = await new Promise<string>((resolve, reject) => {
      const r = new FileReader();
      r.onerror = () => reject(r.error || new Error('filereader failed'));
      r.onload = () => {
        const s = String(r.result || '');
        const idx = s.indexOf(',');
        resolve(idx >= 0 ? s.slice(idx + 1) : s);
      };
      r.readAsDataURL(new Blob([buf as unknown as BlobPart]));
    });
    return { ok: true, bytesB64: b64, status: res.status };
  }

  async collectMessages(opts?: { limit?: number }): Promise<{
    ok: boolean;
    messages: Array<{
      seq: number | null;
      clientMsgId: string;
      senderUserId: string;
      outgoing: boolean;
      ts: number;
      kind: string;
      state: string;
      deleted: boolean;
      text: string | null;
      bridgeText: string | null;
      authorName: string;
      photo?: { mediaId: string; key: string; noncePrefix: string; ctSha256: string; mime: string; size: number; caption: string };
    }>;
  }> {
    const e = this.engine;
    if (!e || !this.chatId) return { ok: false, messages: [] };
    const limit = Math.min(Math.max(opts?.limit || 500, 20), 1000);
    const page = await e.loadLatest(this.chatId, limit);
    const chat = e.getChat(this.chatId);
    const memberMap = new Map<string, string>();
    if (chat) {
      for (const m of chat.members) {
        const nm = m.userId === this.botUserId ? '' : this.rememberName(m.userId, m.name);
        if (nm) memberMap.set(m.userId, nm);
      }
    }

    const out = [];
    for (const m of page.messages) {
      if (m.seq === null) continue;
      let text: string | null = null;
      let photo: { mediaId: string; key: string; noncePrefix: string; ctSha256: string; mime: string; size: number; caption: string } | undefined;
      if (m.kind === 'text' && m.body && m.body.t === 'text' && typeof (m.body as { text?: unknown }).text === 'string') {
        text = (m.body as { text: string }).text;
      } else if (m.kind === 'photo' && m.body && m.body.t === 'photo') {
        const b = m.body as { mediaId?: unknown; key?: unknown; noncePrefix?: unknown; ctSha256?: unknown; mime?: unknown; size?: unknown; caption?: unknown };
        if (typeof b.mediaId === 'string' && typeof b.key === 'string' && typeof b.noncePrefix === 'string' && typeof b.ctSha256 === 'string') {
          photo = {
            mediaId: b.mediaId,
            key: b.key,
            noncePrefix: b.noncePrefix,
            ctSha256: b.ctSha256,
            mime: typeof b.mime === 'string' ? b.mime : 'image/jpeg',
            size: typeof b.size === 'number' ? b.size : 0,
            caption: typeof b.caption === 'string' ? b.caption : '',
          };
        }
      }
      const bridgeText = text !== null ? text : (photo ? (photo.caption || '[📷 Фото]') : (this.noticeKinds[m.kind] || null));
      const authorName = m.outgoing || m.senderUserId === this.botUserId ? '' : this.rememberName(m.senderUserId, memberMap.get(m.senderUserId));
      out.push({
        seq: m.seq,
        clientMsgId: m.clientMsgId,
        senderUserId: m.senderUserId,
        outgoing: m.outgoing,
        ts: m.ts,
        kind: m.kind,
        state: String(m.state),
        deleted: !!m.deleted || m.kind === 'delete',
        text,
        bridgeText,
        authorName,
        ...(photo ? { photo } : {}),
      });
    }
    return { ok: true, messages: out };
  }
}

window.WCBridgeBot = new BotController();
