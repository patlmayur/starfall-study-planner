import fs from 'fs';
import os from 'os';
import path from 'path';
import { NextResponse } from 'next/server';

const ROOM_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours
const STORE_FILE = path.join(os.tmpdir(), 'starfall-study-rooms.json');

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

function loadStore() {
  const now = Date.now();
  let raw = {};
  try {
    if (fs.existsSync(STORE_FILE)) {
      raw = JSON.parse(fs.readFileSync(STORE_FILE, 'utf8')) || {};
    }
  } catch {
    raw = {};
  }

  const cleaned = {};
  for (const [code, room] of Object.entries(raw)) {
    if (room && now - (room.updatedAt || 0) <= ROOM_TTL_MS) {
      cleaned[code] = room;
    }
  }
  return cleaned;
}

function saveStore(storeObj) {
  try {
    fs.writeFileSync(STORE_FILE, JSON.stringify(storeObj), 'utf8');
  } catch (err) {
    console.error('[api/rooms] Failed to persist rooms:', err.message);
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

  const store = loadStore();
  const room = store[code];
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

    const store = loadStore();

    if (action === 'create') {
      const room = {
        code,
        hostTabId: body.tabId || 'host',
        hostName: body.hostName || 'Student 1',
        guestTabId: null,
        guestName: null,
        status: 'waiting',
        offer: null,
        answer: null,
        hostCandidates: [],
        guestCandidates: [],
        messages: [],
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      store[code] = room;
      saveStore(store);
      return NextResponse.json({ room }, { headers: corsHeaders });
    }

    const room = store[code];
    if (!room) {
      return NextResponse.json({ message: 'Room not found or expired.' }, { status: 404, headers: corsHeaders });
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
      saveStore(store);
      return NextResponse.json({ room }, { headers: corsHeaders });
    }

    if (action === 'offer') {
      room.offer = body.offer;
      saveStore(store);
      return NextResponse.json({ ok: true }, { headers: corsHeaders });
    }

    if (action === 'answer') {
      room.answer = body.answer;
      room.status = 'connected';
      saveStore(store);
      return NextResponse.json({ ok: true }, { headers: corsHeaders });
    }

    if (action === 'candidate') {
      if (body.role === 'host' && body.candidate) {
        room.hostCandidates.push(body.candidate);
      } else if (body.role === 'guest' && body.candidate) {
        room.guestCandidates.push(body.candidate);
      }
      saveStore(store);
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
      saveStore(store);
      return NextResponse.json({ message: msg }, { headers: corsHeaders });
    }

    if (action === 'leave') {
      if (body.role === 'host') {
        delete store[code];
      } else {
        room.guestTabId = null;
        room.guestName = null;
        room.answer = null;
        room.guestCandidates = [];
        room.status = 'waiting';
      }
      saveStore(store);
      return NextResponse.json({ ok: true }, { headers: corsHeaders });
    }

    return NextResponse.json({ message: 'Unknown room action.' }, { status: 400, headers: corsHeaders });
  } catch (err) {
    return NextResponse.json({ message: err.message || 'Room signaling error.' }, { status: 500, headers: corsHeaders });
  }
}
