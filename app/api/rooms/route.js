import fs from 'fs';
import os from 'os';
import path from 'path';
import { NextResponse } from 'next/server';

const ROOM_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours
const ENDED_TTL_MS = 60 * 1000; // keep ended flag for 60s so guest sees clean end
const STORE_FILE = path.join(os.tmpdir(), 'starfall-study-rooms.json');

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

function getStore() {
  if (!globalThis.__starfallRoomsStore) {
    let initial = {};
    try {
      if (fs.existsSync(STORE_FILE)) {
        initial = JSON.parse(fs.readFileSync(STORE_FILE, 'utf8')) || {};
      }
    } catch {
      initial = {};
    }
    globalThis.__starfallRoomsStore = initial;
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

function persistStore(store) {
  try {
    const tmpFile = `${STORE_FILE}.${process.pid}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(store), 'utf8');
    fs.renameSync(tmpFile, STORE_FILE);
  } catch (err) {
    console.error('[api/rooms] Persist error:', err.message);
  }
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: corsHeaders });
}

export async function GET(req) {
  const { searchParams } = new URL(req.url);
  const code = (searchParams.get('code') || '').trim().toUpperCase();
  if (!code) {
    return NextResponse.json({ message: 'Room code is required.' }, { status: 400, headers: corsHeaders });
  }

  const store = getStore();
  let room = store[code];
  if (!room) {
    // Re-read disk store in case another worker process created/updated the room
    try {
      if (fs.existsSync(STORE_FILE)) {
        const disk = JSON.parse(fs.readFileSync(STORE_FILE, 'utf8')) || {};
        if (disk[code]) {
          store[code] = disk[code];
          room = disk[code];
        }
      }
    } catch {
      // ignore disk read error
    }
  }
  if (!room) {
    return NextResponse.json({ message: 'Room not found or expired.' }, { status: 404, headers: corsHeaders });
  }

  return NextResponse.json({ room }, { headers: corsHeaders });
}

export async function POST(req) {
  try {
    const body = await req.json();
    const action = body?.action;
    const code = String(body?.code || '').trim().toUpperCase();
    if (!code || code.length < 4 || code.length > 12) {
      return NextResponse.json({ message: 'Invalid room code.' }, { status: 400, headers: corsHeaders });
    }

    const store = getStore();

    if (action === 'create') {
      const room = {
        code,
        hostTabId: body.tabId || 'host',
        hostName: body.hostName || 'Student 1',
        guestTabId: null,
        guestName: null,
        status: 'waiting',
        ended: false,
        offer: null,
        answer: null,
        hostCandidates: [],
        guestCandidates: [],
        messages: [],
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      store[code] = room;
      persistStore(store);
      return NextResponse.json({ room }, { headers: corsHeaders });
    }

    const room = store[code];
    if (!room || room.ended) {
      return NextResponse.json({ message: 'Room not found or ended.' }, { status: 404, headers: corsHeaders });
    }

    room.updatedAt = Date.now();

    if (action === 'join') {
      if (room.hostTabId && body.tabId && room.hostTabId === body.tabId) {
        return NextResponse.json({ message: 'You are already hosting this room in this tab.' }, { status: 400, headers: corsHeaders });
      }
      room.guestTabId = body.tabId || 'guest';
      room.guestName = body.guestName || 'Student 2';
      room.status = 'connected';
      room.answer = null;
      room.guestCandidates = [];
      persistStore(store);
      return NextResponse.json({ room }, { headers: corsHeaders });
    }

    if (action === 'offer') {
      room.offer = body.offer;
      persistStore(store);
      return NextResponse.json({ ok: true }, { headers: corsHeaders });
    }

    if (action === 'answer') {
      room.answer = body.answer;
      room.status = 'connected';
      persistStore(store);
      return NextResponse.json({ ok: true }, { headers: corsHeaders });
    }

    if (action === 'candidate') {
      const list = Array.isArray(body.candidates)
        ? body.candidates
        : (body.candidate ? [body.candidate] : []);
      if (body.role === 'host') {
        room.hostCandidates.push(...list);
      } else if (body.role === 'guest') {
        room.guestCandidates.push(...list);
      }
      persistStore(store);
      return NextResponse.json({ ok: true }, { headers: corsHeaders });
    }

    if (action === 'message') {
      const text = String(body.text || '').trim().slice(0, 1000);
      if (!text) {
        return NextResponse.json({ message: 'Message cannot be empty.' }, { status: 400, headers: corsHeaders });
      }
      const msg = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        sender: String(body.sender || 'Student').slice(0, 60),
        text,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      room.messages.push(msg);
      if (room.messages.length > 100) room.messages = room.messages.slice(-100);
      persistStore(store);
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
        room.guestCandidates = [];
        room.status = 'waiting';
      }
      persistStore(store);
      return NextResponse.json({ ok: true }, { headers: corsHeaders });
    }

    return NextResponse.json({ message: 'Unknown room action.' }, { status: 400, headers: corsHeaders });
  } catch (err) {
    return NextResponse.json({ message: err.message || 'Room signaling error.' }, { status: 500, headers: corsHeaders });
  }
}
