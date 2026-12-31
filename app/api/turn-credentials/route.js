import crypto from 'crypto';
import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
  Pragma: 'no-cache',
};

const STUN_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun2.l.google.com:19302' },
  { urls: 'stun:stun.cloudflare.com:3478' },
];

function clampTtl(raw) {
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed <= 0) return 3600;
  return Math.min(Math.max(Math.floor(parsed), 60), 86400);
}

/**
 * Normalizes comma-separated TURN URLs or hostnames into UDP, TCP, and TLS:443 URLs.
 */
function expandTurnUrls(rawUrls, hostFallback) {
  const entries = String(rawUrls || hostFallback || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  const expanded = new Set();

  for (const entry of entries) {
    if (entry.startsWith('turn:') || entry.startsWith('turns:') || entry.startsWith('stun:')) {
      expanded.add(entry);
      // If a plain turn:host or turn:host:port was provided without transport, ensure UDP + TCP + TLS:443
      const match = entry.match(/^turn:([^:?/]+)(?::(\d+))?$/);
      if (match) {
        const host = match[1];
        const port = match[2] || '3478';
        expanded.add(`turn:${host}:${port}?transport=udp`);
        expanded.add(`turn:${host}:${port}?transport=tcp`);
        expanded.add(`turns:${host}:443?transport=tcp`);
      }
      continue;
    }

    // Bare hostname (e.g. turn.example.com)
    const host = entry.replace(/^https?:\/\//, '').replace(/\/.*$/, '');
    if (host) {
      expanded.add(`turn:${host}:3478?transport=udp`);
      expanded.add(`turn:${host}:3478?transport=tcp`);
      expanded.add(`turns:${host}:443?transport=tcp`);
    }
  }

  return Array.from(expanded);
}

function summarizeTurnCapabilities(iceServers) {
  const urls = [];
  for (const server of iceServers) {
    if (!server) continue;
    const list = Array.isArray(server.urls) ? server.urls : [server.urls];
    for (const u of list) {
      if (typeof u === 'string') urls.push(u.toLowerCase());
    }
  }

  const turnUrls = urls.filter((u) => u.startsWith('turn:') || u.startsWith('turns:'));
  const hasUdpTurn = turnUrls.some((u) => u.startsWith('turn:') && (!u.includes('transport=') || u.includes('transport=udp')));
  const hasTcpTurn = turnUrls.some((u) => u.includes('transport=tcp'));
  const hasTlsTurn443 = turnUrls.some((u) => u.startsWith('turns:') && (u.includes(':443') || !/:(\d+)/.test(u.replace('turns:', ''))));

  return {
    turnConfigured: turnUrls.length > 0,
    hasUdpTurn,
    hasTcpTurn,
    hasTlsTurn443,
  };
}

async function fetchCloudflareTurn(ttlSeconds) {
  const keyId = process.env.CLOUDFLARE_TURN_KEY_ID?.trim();
  const apiToken = process.env.CLOUDFLARE_TURN_API_TOKEN?.trim();
  if (!keyId || !apiToken) return null;

  const res = await fetch(
    `https://rtc.live.cloudflare.com/v1/turn/keys/${encodeURIComponent(keyId)}/credentials/generate-ice-servers`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ ttl: ttlSeconds }),
      signal: AbortSignal.timeout(5000),
      cache: 'no-store',
    }
  );

  if (!res.ok) {
    throw new Error(`Cloudflare TURN API error (${res.status})`);
  }

  const data = await res.json();
  const rawList = Array.isArray(data?.iceServers)
    ? data.iceServers
    : data?.iceServers
      ? [data.iceServers]
      : [];

  if (rawList.length === 0) {
    throw new Error('Cloudflare TURN API returned empty iceServers');
  }

  return {
    provider: 'cloudflare',
    iceServers: [...STUN_SERVERS, ...rawList],
    ttlSeconds,
  };
}

async function fetchMeteredTurn() {
  const domain = process.env.METERED_DOMAIN?.trim().replace(/^https?:\/\//, '').replace(/\/+$/, '');
  const apiKey = process.env.METERED_API_KEY?.trim();
  if (!domain || !apiKey) return null;

  const params = new URLSearchParams({ apiKey });
  const region = process.env.METERED_REGION?.trim();
  if (region) params.set('region', region);

  const res = await fetch(`https://${domain}/api/v1/turn/credentials?${params.toString()}`, {
    method: 'GET',
    signal: AbortSignal.timeout(5000),
    cache: 'no-store',
  });

  if (!res.ok) {
    throw new Error(`Metered TURN API error (${res.status})`);
  }

  const servers = await res.json();
  if (!Array.isArray(servers) || servers.length === 0) {
    throw new Error('Metered TURN API returned no ICE servers');
  }

  return {
    provider: 'metered-api',
    iceServers: [...STUN_SERVERS, ...servers],
    ttlSeconds: 3600,
  };
}

function getMeteredStaticTurn() {
  const username = (process.env.METERED_TURN_USERNAME || process.env.TURN_USERNAME || '').trim();
  const credential = (process.env.METERED_TURN_PASSWORD || process.env.METERED_TURN_CREDENTIAL || process.env.TURN_CREDENTIAL || '').trim();
  const hasExplicitMetered = Boolean(
    process.env.METERED_TURN_USERNAME ||
    process.env.METERED_TURN_PASSWORD ||
    process.env.METERED_TURN_CREDENTIAL ||
    process.env.METERED_TURN_HOST
  );
  const host = (process.env.METERED_TURN_HOST || (hasExplicitMetered ? 'global.relay.metered.ca' : '')).trim();

  if (!host || !username || !credential) return null;

  const meteredUrls = [
    `turn:${host}:80`,
    `turn:${host}:80?transport=tcp`,
    `turn:${host}:443`,
    `turn:${host}:443?transport=tcp`,
    `turns:${host}:443?transport=tcp`,
  ];

  const turnEntries = meteredUrls.map((u) => ({
    urls: u,
    username,
    credential,
  }));

  return {
    provider: 'metered-relay',
    iceServers: [...STUN_SERVERS, { urls: 'stun:stun.relay.metered.ca:80' }, ...turnEntries],
    ttlSeconds: 3600,
  };
}

async function fetchTwilioTurn(ttlSeconds) {
  const sid = process.env.TWILIO_ACCOUNT_SID?.trim();
  const token = process.env.TWILIO_AUTH_TOKEN?.trim();
  if (!sid || !token) return null;

  const authHeader = Buffer.from(`${sid}:${token}`).toString('base64');
  const body = new URLSearchParams({ Ttl: String(ttlSeconds) });

  const res = await fetch(
    `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sid)}/Tokens.json`,
    {
      method: 'POST',
      headers: {
        Authorization: `Basic ${authHeader}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: body.toString(),
      signal: AbortSignal.timeout(5000),
      cache: 'no-store',
    }
  );

  if (!res.ok) {
    throw new Error(`Twilio NTS API error (${res.status})`);
  }

  const data = await res.json();
  const servers = Array.isArray(data?.ice_servers)
    ? data.ice_servers.map((entry) => ({
        urls: entry.urls || entry.url,
        ...(entry.username ? { username: entry.username } : {}),
        ...(entry.credential ? { credential: entry.credential } : {}),
      }))
    : [];

  if (servers.length === 0) {
    throw new Error('Twilio NTS returned empty ice_servers');
  }

  return {
    provider: 'twilio',
    iceServers: [...STUN_SERVERS, ...servers],
    ttlSeconds: Number(data?.ttl) || ttlSeconds,
  };
}

function generateCoturnHmacCredentials(ttlSeconds) {
  const secret = process.env.TURN_SHARED_SECRET?.trim();
  const rawUrls = process.env.TURN_URLS?.trim() || process.env.TURN_URL?.trim();
  const host = process.env.TURN_HOST?.trim();
  if (!secret || (!rawUrls && !host)) return null;

  const urls = expandTurnUrls(rawUrls, host);
  if (urls.length === 0) return null;

  const expiry = Math.floor(Date.now() / 1000) + ttlSeconds;
  const nonce = crypto.randomBytes(6).toString('hex');
  const username = `${expiry}:${nonce}`;
  const credential = crypto.createHmac('sha1', secret).update(username).digest('base64');

  const turnEntries = urls.map((u) =>
    u.startsWith('stun:')
      ? { urls: u }
      : { urls: u, username, credential }
  );

  return {
    provider: 'coturn-hmac',
    iceServers: [...STUN_SERVERS, ...turnEntries],
    ttlSeconds,
  };
}

function getServerStaticTurn() {
  const rawUrls = process.env.TURN_URLS?.trim() || process.env.TURN_URL?.trim();
  const host = process.env.TURN_HOST?.trim();
  const username = process.env.TURN_USERNAME?.trim();
  const credential = process.env.TURN_CREDENTIAL?.trim();
  if ((!rawUrls && !host) || !username || !credential) return null;

  const urls = expandTurnUrls(rawUrls, host);
  if (urls.length === 0) return null;

  const turnEntries = urls.map((u) =>
    u.startsWith('stun:')
      ? { urls: u }
      : { urls: u, username, credential }
  );

  return {
    provider: 'server-env',
    iceServers: [...STUN_SERVERS, ...turnEntries],
    ttlSeconds: 3600,
  };
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: corsHeaders });
}

export async function GET() {
  const ttlSeconds = clampTtl(process.env.TURN_TTL_SECONDS || 3600);
  const errors = [];

  const providers = [
    () => fetchMeteredTurn(),
    () => getMeteredStaticTurn(),
    () => fetchCloudflareTurn(ttlSeconds),
    () => generateCoturnHmacCredentials(ttlSeconds),
    () => fetchTwilioTurn(ttlSeconds),
    () => getServerStaticTurn(),
  ];

  for (const loadProvider of providers) {
    try {
      const result = await loadProvider();
      if (result) {
        const capabilities = summarizeTurnCapabilities(result.iceServers);
        return NextResponse.json(
          {
            iceServers: result.iceServers,
            iceCandidatePoolSize: 10,
            provider: result.provider,
            ttlSeconds: result.ttlSeconds,
            expiresAt: Date.now() + result.ttlSeconds * 1000,
            ...capabilities,
          },
          { headers: corsHeaders }
        );
      }
    } catch (err) {
      errors.push(err?.message || 'TURN provider error');
      console.warn('[api/turn-credentials] Provider failed:', err?.message);
    }
  }

  return NextResponse.json(
    {
      iceServers: STUN_SERVERS,
      iceCandidatePoolSize: 10,
      provider: 'stun-only',
      ttlSeconds: 3600,
      expiresAt: Date.now() + 3600 * 1000,
      turnConfigured: false,
      hasUdpTurn: false,
      hasTcpTurn: false,
      hasTlsTurn443: false,
      warning:
        errors.length > 0
          ? `TURN provider lookup failed (${errors.join('; ')}). Falling back to STUN-only.`
          : 'No server-side TURN credentials configured. Cross-network connections behind symmetric NAT/CGNAT require a TURN server.',
    },
    { headers: corsHeaders }
  );
}
