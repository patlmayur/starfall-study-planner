import { NextResponse } from 'next/server';

const ROOM_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours

function getStore() {
  if (!globalThis.__starfallStudyRooms) {
    globalThis.__starfallStudyRooms = new Map();
  }
  const now = Date.now();
  for (const [code, room] of globalThis.__starfallStudyRooms.entries()) {
    if (now - room.updatedAt > ROOM_TTL_MS) {
      globalThis.__starfallStudyRooms.delete(code);
    }
  }
  return globalThis.__starfallStudyRooms;
}

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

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
  const room = store.get(code);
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
        offer: null,
        answer: null,
        hostCandidates: [],
        guestCandidates: [],
        messages: [],
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      store.set(code, room);
      return NextResponse.json({ room }, { headers: corsHeaders });
    }

    const room = store.get(code);
    if (!room) {
      return NextResponse.json({ message: 'Room not found.' }, { status: 404, headers: corsHeaders });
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
      return NextResponse.json({ room }, { headers: corsHeaders });
    }

    if (action === 'offer') {
      room.offer = body.offer;
      return NextResponse.json({ ok: true }, { headers: corsHeaders });
    }

    if (action === 'answer') {
      room.answer = body.answer;
      room.status = 'connected';
      return NextResponse.json({ ok: true }, { headers: corsHeaders });
    }

    if (action === 'candidate') {
      if (body.role === 'host' && body.candidate) {
        room.hostCandidates.push(body.candidate);
      } else if (body.role === 'guest' && body.candidate) {
        room.guestCandidates.push(body.candidate);
      }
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
      return NextResponse.json({ message: msg }, { headers: corsHeaders });
    }

    if (action === 'leave') {
      if (body.role === 'host') {
        store.delete(code);
      } else {
        room.guestTabId = null;
        room.guestName = null;
        room.answer = null;
        room.guestCandidates = [];
        room.status = 'waiting';
      }
      return NextResponse.json({ ok: true }, { headers: corsHeaders });
    }

    return NextResponse.json({ message: 'Unknown room action.' }, { status: 400, headers: corsHeaders });
  } catch (err) {
    return NextResponse.json({ message: err.message || 'Room signaling error.' }, { status: 500, headers: corsHeaders });
  }
}
