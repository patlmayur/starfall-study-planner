import fs from 'fs';
import os from 'os';
import path from 'path';
import { NextResponse } from 'next/server';
import { db } from '@/lib/firebase';
import { doc, getDoc, setDoc } from 'firebase/firestore';

export const dynamic = 'force-dynamic';

const ROOM_TTL_SECONDS = 2 * 60 * 60; // 2 hours
const ROOM_TTL_MS = ROOM_TTL_SECONDS * 1000;
const ENDED_TTL_SECONDS = 60;
const ENDED_TTL_MS = ENDED_TTL_SECONDS * 1000;
const STORE_FILE = path.join(os.tmpdir(), 'starfall-study-rooms.json');

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Cache-Control': 'no-store, no-cache, must-revalidate',
};

function getRedisConfig() {
  const url = (process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL || '').trim().replace(/\/+$/, '');
  const token = (process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN || '').trim();
  if (!url || !token) return null;
  return { url, token };
}

function isFirestoreRoomsEnabled() {
  return process.env.FIREBASE_ROOMS_ENABLED === 'true' && Boolean(db);
}

async function redisPipeline(cfg, commands) {
  const res = await fetch(`${cfg.url}/pipeline`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${cfg.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(commands),
    signal: AbortSignal.timeout(4000),
    cache: 'no-store',
  });
  if (!res.ok) {
    throw new Error(`Redis REST error (${res.status})`);
  }
  const results = await res.json();
  if (!Array.isArray(results)) {
    throw new Error('Unexpected Redis pipeline response');
  }
  for (const item of results) {
    if (item?.error) {
      throw new Error(item.error);
    }
  }
  return results.map((item) => item.result);
}

function redisKeys(code) {
  const prefix = `starfall:room:${code}`;
  return {
    meta: `${prefix}:meta`,
    hostCandidates: `${prefix}:hostCandidates`,
    guestCandidates: `${prefix}:guestCandidates`,
    messages: `${prefix}:messages`,
  };
}

function safeParseJson(str, fallback = null) {
  if (!str || typeof str !== 'string') return fallback;
  try {
    return JSON.parse(str);
  } catch {
    return fallback;
  }
}

async function getRoomFromRedis(cfg, code) {
  const keys = redisKeys(code);
  const [metaRaw, hostRaw, guestRaw, msgRaw] = await redisPipeline(cfg, [
    ['GET', keys.meta],
    ['LRANGE', keys.hostCandidates, 0, -1],
    ['LRANGE', keys.guestCandidates, 0, -1],
    ['LRANGE', keys.messages, 0, -1],
  ]);

  const meta = safeParseJson(metaRaw);
  if (!meta) return null;

  return {
    ...meta,
    hostCandidates: Array.isArray(hostRaw) ? hostRaw.map((s) => safeParseJson(s)).filter(Boolean) : [],
    guestCandidates: Array.isArray(guestRaw) ? guestRaw.map((s) => safeParseJson(s)).filter(Boolean) : [],
    messages: Array.isArray(msgRaw) ? msgRaw.map((s) => safeParseJson(s)).filter(Boolean) : [],
  };
}

async function saveMetaToRedis(cfg, code, meta, ttlSeconds = ROOM_TTL_SECONDS) {
  const keys = redisKeys(code);
  await redisPipeline(cfg, [
    ['SET', keys.meta, JSON.stringify(meta), 'EX', ttlSeconds],
    ['EXPIRE', keys.hostCandidates, ttlSeconds],
    ['EXPIRE', keys.guestCandidates, ttlSeconds],
    ['EXPIRE', keys.messages, ttlSeconds],
  ]);
}

// --- Local memory + /tmp disk fallback ---
function loadDiskStore() {
  try {
    if (fs.existsSync(STORE_FILE)) {
      return JSON.parse(fs.readFileSync(STORE_FILE, 'utf8')) || {};
    }
  } catch {
    // ignore disk read errors
  }
  return {};
}

function getLocalStore() {
  if (!globalThis.__starfallRoomsStore) {
    globalThis.__starfallRoomsStore = loadDiskStore();
  }
  const now = Date.now();
  const store = globalThis.__starfallRoomsStore;
  for (const [code, room] of Object.entries(store)) {
    if (!room) {
      delete store[code];
      continue;
    }
    const age = now - (room.updatedAt || 0);
    if ((room.ended && age > ENDED_TTL_MS) || age > ROOM_TTL_MS) {
      delete store[code];
    }
  }
  return store;
}

function persistLocalStore(store) {
  try {
    const tmpFile = `${STORE_FILE}.${process.pid}.${Math.random().toString(36).slice(2, 6)}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(store), 'utf8');
    fs.renameSync(tmpFile, STORE_FILE);
  } catch (err) {
    console.error('[api/rooms] Persist error:', err.message);
  }
}

async function getRoomFromFirestore(code) {
  const snap = await Promise.race([
    getDoc(doc(db, 'studyRooms', code)),
    new Promise((_, reject) => setTimeout(() => reject(new Error('Firestore timeout')), 2500)),
  ]);
  if (!snap.exists()) return null;
  const room = snap.data();
  const age = Date.now() - (room.updatedAt || 0);
  if ((room.ended && age > ENDED_TTL_MS) || age > ROOM_TTL_MS) return null;
  return room;
}

async function saveRoomToFirestore(code, room) {
  await Promise.race([
    setDoc(doc(db, 'studyRooms', code), room),
    new Promise((_, reject) => setTimeout(() => reject(new Error('Firestore timeout')), 2500)),
  ]);
}

function buildNewRoom(code, body) {
  const now = Date.now();
  return {
    code,
    hostTabId: body.tabId || 'host',
    hostName: String(body.hostName || 'Student 1').slice(0, 60),
    guestTabId: null,
    guestName: null,
    status: 'waiting',
    ended: false,
    offer: null,
    offerSeq: 0,
    answer: null,
    answerSeq: 0,
    restartRequestedAt: 0,
    hostCandidates: [],
    guestCandidates: [],
    messages: [],
    createdAt: now,
    updatedAt: now,
  };
}

function normalizeCandidateList(body) {
  const raw = Array.isArray(body.candidates)
    ? body.candidates
    : body.candidate
      ? [body.candidate]
      : [];
  return raw.filter((item) => item && (item.candidate || item.candidate?.candidate));
}

function mergeUniqueCandidates(existing, incoming) {
  const seen = new Set(
    existing.map((c) => {
      const cand = c?.candidate?.candidate ?? c?.candidate ?? '';
      const mid = c?.sdpMid ?? c?.candidate?.sdpMid ?? '';
      const seq = c?.offerSeq ?? '';
      return `${seq}:${mid}:${cand}`;
    })
  );
  for (const item of incoming) {
    const cand = item?.candidate?.candidate ?? item?.candidate ?? '';
    const mid = item?.sdpMid ?? item?.candidate?.sdpMid ?? '';
    const seq = item?.offerSeq ?? '';
    const key = `${seq}:${mid}:${cand}`;
    if (!seen.has(key)) {
      seen.add(key);
      existing.push(item);
    }
  }
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: corsHeaders });
}

export async function GET(req) {
  const { searchParams } = new URL(req.url);
  const code = (searchParams.get('code') || '').trim().toUpperCase();
  const redisCfg = getRedisConfig();
  const firestoreEnabled = isFirestoreRoomsEnabled();
  const storageBackend = redisCfg ? 'redis' : firestoreEnabled ? 'firestore' : 'memory';

  if (!code) {
    return NextResponse.json(
      { message: 'Room code is required.', storageBackend, persistent: storageBackend !== 'memory' },
      { status: 400, headers: corsHeaders }
    );
  }

  let room = null;
  try {
    if (redisCfg) {
      room = await getRoomFromRedis(redisCfg, code);
    } else if (firestoreEnabled) {
      room = await getRoomFromFirestore(code);
    } else {
      const store = getLocalStore();
      room = store[code] || null;
      if (!room) {
        const disk = loadDiskStore();
        if (disk[code]) {
          store[code] = disk[code];
          room = disk[code];
        }
      }
    }
  } catch (err) {
    console.warn('[api/rooms] GET fallback:', err.message);
    const store = getLocalStore();
    room = store[code] || null;
  }

  if (!room) {
    return NextResponse.json(
      {
        message: 'Room not found or expired.',
        storageBackend,
        persistent: storageBackend !== 'memory',
      },
      { status: 404, headers: corsHeaders }
    );
  }

  return NextResponse.json(
    {
      room,
      storageBackend,
      persistent: storageBackend !== 'memory',
      isEphemeralServerless: Boolean(process.env.VERCEL && storageBackend === 'memory'),
    },
    { headers: corsHeaders }
  );
}

export async function POST(req) {
  try {
    const body = await req.json();
    const action = body?.action;
    const code = String(body?.code || '').trim().toUpperCase();
    if (!code || code.length < 4 || code.length > 12) {
      return NextResponse.json({ message: 'Invalid room code.' }, { status: 400, headers: corsHeaders });
    }

    const redisCfg = getRedisConfig();
    const firestoreEnabled = isFirestoreRoomsEnabled();
    const storageBackend = redisCfg ? 'redis' : firestoreEnabled ? 'firestore' : 'memory';

    // --- REDIS PATH (Atomic & Vercel Serverless Safe) ---
    if (redisCfg) {
      const keys = redisKeys(code);

      if (action === 'create') {
        const room = buildNewRoom(code, body);
        const meta = { ...room };
        delete meta.hostCandidates;
        delete meta.guestCandidates;
        delete meta.messages;
        await redisPipeline(redisCfg, [
          ['DEL', keys.hostCandidates, keys.guestCandidates, keys.messages],
          ['SET', keys.meta, JSON.stringify(meta), 'EX', ROOM_TTL_SECONDS],
        ]);
        return NextResponse.json(
          { room, storageBackend, persistent: true },
          { headers: corsHeaders }
        );
      }

      const [metaRaw] = await redisPipeline(redisCfg, [['GET', keys.meta]]);
      const meta = safeParseJson(metaRaw);
      if (!meta || meta.ended) {
        return NextResponse.json({ message: 'Room not found or ended.' }, { status: 404, headers: corsHeaders });
      }
      meta.updatedAt = Date.now();

      if (action === 'join') {
        if (meta.hostTabId && body.tabId && meta.hostTabId === body.tabId) {
          return NextResponse.json({ message: 'You are already hosting this room in this tab.' }, { status: 400, headers: corsHeaders });
        }
        meta.guestTabId = body.tabId || 'guest';
        meta.guestName = String(body.guestName || 'Student 2').slice(0, 60);
        meta.status = 'joining';
        meta.answer = null;
        meta.answerSeq = 0;
        await redisPipeline(redisCfg, [
          ['DEL', keys.guestCandidates],
          ['SET', keys.meta, JSON.stringify(meta), 'EX', ROOM_TTL_SECONDS],
        ]);
        const fullRoom = await getRoomFromRedis(redisCfg, code);
        return NextResponse.json({ room: fullRoom, storageBackend, persistent: true }, { headers: corsHeaders });
      }

      if (action === 'offer') {
        const nextSeq = Number(body.offerSeq) || (meta.offerSeq || 0) + 1;
        meta.offer = body.offer;
        meta.offerSeq = nextSeq;
        if (body.resetCandidates) {
          meta.answer = null;
          await redisPipeline(redisCfg, [
            ['DEL', keys.hostCandidates, keys.guestCandidates],
            ['SET', keys.meta, JSON.stringify(meta), 'EX', ROOM_TTL_SECONDS],
          ]);
        } else {
          await saveMetaToRedis(redisCfg, code, meta);
        }
        return NextResponse.json({ ok: true, offerSeq: nextSeq }, { headers: corsHeaders });
      }

      if (action === 'answer') {
        meta.answer = body.answer;
        meta.answerSeq = Number(body.answerSeq) || meta.offerSeq || 1;
        meta.status = 'connected';
        await saveMetaToRedis(redisCfg, code, meta);
        return NextResponse.json({ ok: true, answerSeq: meta.answerSeq }, { headers: corsHeaders });
      }

      if (action === 'candidate') {
        const list = normalizeCandidateList(body);
        if (list.length > 0) {
          const targetKey = body.role === 'host' ? keys.hostCandidates : keys.guestCandidates;
          const serialized = list.map((item) => JSON.stringify(item));
          await redisPipeline(redisCfg, [
            ['RPUSH', targetKey, ...serialized],
            ['EXPIRE', targetKey, ROOM_TTL_SECONDS],
            ['SET', keys.meta, JSON.stringify(meta), 'EX', ROOM_TTL_SECONDS],
          ]);
        }
        return NextResponse.json({ ok: true }, { headers: corsHeaders });
      }

      if (action === 'restart-request') {
        meta.restartRequestedAt = Date.now();
        await saveMetaToRedis(redisCfg, code, meta);
        return NextResponse.json({ ok: true }, { headers: corsHeaders });
      }

      if (action === 'message') {
        const text = String(body.text || '').trim().slice(0, 1000);
        if (!text) {
          return NextResponse.json({ message: 'Message cannot be empty.' }, { status: 400, headers: corsHeaders });
        }
        const msg = {
          id: String(body.id || `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`),
          sender: String(body.sender || 'Student').slice(0, 60),
          text,
          time: String(body.time || new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })),
        };
        await redisPipeline(redisCfg, [
          ['RPUSH', keys.messages, JSON.stringify(msg)],
          ['LTRIM', keys.messages, -100, -1],
          ['EXPIRE', keys.messages, ROOM_TTL_SECONDS],
          ['SET', keys.meta, JSON.stringify(meta), 'EX', ROOM_TTL_SECONDS],
        ]);
        return NextResponse.json({ message: msg }, { headers: corsHeaders });
      }

      if (action === 'leave') {
        if (body.role === 'host') {
          meta.ended = true;
          meta.status = 'ended';
          await saveMetaToRedis(redisCfg, code, meta, ENDED_TTL_SECONDS);
        } else {
          meta.guestTabId = null;
          meta.guestName = null;
          meta.answer = null;
          meta.answerSeq = 0;
          meta.status = 'waiting';
          await redisPipeline(redisCfg, [
            ['DEL', keys.guestCandidates],
            ['SET', keys.meta, JSON.stringify(meta), 'EX', ROOM_TTL_SECONDS],
          ]);
        }
        return NextResponse.json({ ok: true }, { headers: corsHeaders });
      }

      return NextResponse.json({ message: 'Unknown room action.' }, { status: 400, headers: corsHeaders });
    }

    // --- FIRESTORE / LOCAL MEMORY+DISK PATH ---
    const store = getLocalStore();

    if (action === 'create') {
      const room = buildNewRoom(code, body);
      store[code] = room;
      persistLocalStore(store);
      if (firestoreEnabled) {
        try {
          await saveRoomToFirestore(code, room);
        } catch (err) {
          console.warn('[api/rooms] Firestore create failed:', err.message);
        }
      }
      return NextResponse.json(
        {
          room,
          storageBackend,
          persistent: storageBackend !== 'memory',
          isEphemeralServerless: Boolean(process.env.VERCEL && storageBackend === 'memory'),
        },
        { headers: corsHeaders }
      );
    }

    let room = store[code];
    if (!room && firestoreEnabled) {
      try {
        room = await getRoomFromFirestore(code);
        if (room) store[code] = room;
      } catch {
        // ignore
      }
    }
    if (!room) {
      const disk = loadDiskStore();
      if (disk[code]) {
        store[code] = disk[code];
        room = disk[code];
      }
    }

    if (!room || room.ended) {
      return NextResponse.json({ message: 'Room not found or ended.' }, { status: 404, headers: corsHeaders });
    }

    room.updatedAt = Date.now();

    if (action === 'join') {
      if (room.hostTabId && body.tabId && room.hostTabId === body.tabId) {
        return NextResponse.json({ message: 'You are already hosting this room in this tab.' }, { status: 400, headers: corsHeaders });
      }
      room.guestTabId = body.tabId || 'guest';
      room.guestName = String(body.guestName || 'Student 2').slice(0, 60);
      room.status = 'joining';
      room.answer = null;
      room.answerSeq = 0;
      room.guestCandidates = [];
      persistLocalStore(store);
      if (firestoreEnabled) {
        await saveRoomToFirestore(code, room).catch(() => {});
      }
      return NextResponse.json({ room, storageBackend, persistent: storageBackend !== 'memory' }, { headers: corsHeaders });
    }

    if (action === 'offer') {
      const nextSeq = Number(body.offerSeq) || (room.offerSeq || 0) + 1;
      room.offer = body.offer;
      room.offerSeq = nextSeq;
      if (body.resetCandidates) {
        room.answer = null;
        room.hostCandidates = [];
        room.guestCandidates = [];
      }
      persistLocalStore(store);
      if (firestoreEnabled) {
        await saveRoomToFirestore(code, room).catch(() => {});
      }
      return NextResponse.json({ ok: true, offerSeq: nextSeq }, { headers: corsHeaders });
    }

    if (action === 'answer') {
      room.answer = body.answer;
      room.answerSeq = Number(body.answerSeq) || room.offerSeq || 1;
      room.status = 'connected';
      persistLocalStore(store);
      if (firestoreEnabled) {
        await saveRoomToFirestore(code, room).catch(() => {});
      }
      return NextResponse.json({ ok: true, answerSeq: room.answerSeq }, { headers: corsHeaders });
    }

    if (action === 'candidate') {
      const list = normalizeCandidateList(body);
      if (body.role === 'host') {
        mergeUniqueCandidates(room.hostCandidates, list);
      } else if (body.role === 'guest') {
        mergeUniqueCandidates(room.guestCandidates, list);
      }
      persistLocalStore(store);
      if (firestoreEnabled) {
        await saveRoomToFirestore(code, room).catch(() => {});
      }
      return NextResponse.json({ ok: true }, { headers: corsHeaders });
    }

    if (action === 'restart-request') {
      room.restartRequestedAt = Date.now();
      persistLocalStore(store);
      if (firestoreEnabled) {
        await saveRoomToFirestore(code, room).catch(() => {});
      }
      return NextResponse.json({ ok: true }, { headers: corsHeaders });
    }

    if (action === 'message') {
      const text = String(body.text || '').trim().slice(0, 1000);
      if (!text) {
        return NextResponse.json({ message: 'Message cannot be empty.' }, { status: 400, headers: corsHeaders });
      }
      const msg = {
        id: String(body.id || `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`),
        sender: String(body.sender || 'Student').slice(0, 60),
        text,
        time: String(body.time || new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })),
      };
      if (!room.messages.some((m) => m.id === msg.id)) {
        room.messages.push(msg);
        if (room.messages.length > 100) room.messages = room.messages.slice(-100);
      }
      persistLocalStore(store);
      if (firestoreEnabled) {
        await saveRoomToFirestore(code, room).catch(() => {});
      }
      return NextResponse.json({ message: msg }, { headers: corsHeaders });
    }

    if (action === 'leave') {
      if (body.role === 'host') {
        room.ended = true;
        room.status = 'ended';
      } else {
        room.guestTabId = null;
        room.guestName = null;
        room.answer = null;
        room.answerSeq = 0;
        room.guestCandidates = [];
        room.status = 'waiting';
      }
      persistLocalStore(store);
      if (firestoreEnabled) {
        await saveRoomToFirestore(code, room).catch(() => {});
      }
      return NextResponse.json({ ok: true }, { headers: corsHeaders });
    }

    return NextResponse.json({ message: 'Unknown room action.' }, { status: 400, headers: corsHeaders });
  } catch (err) {
    return NextResponse.json({ message: err.message || 'Room signaling error.' }, { status: 500, headers: corsHeaders });
  }
}
