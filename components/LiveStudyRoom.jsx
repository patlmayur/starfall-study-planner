"use client";

import React, { useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  Mic,
  MicOff,
  Video,
  VideoOff,
  PhoneOff,
  Copy,
  Check,
  Users,
  Send,
  MessageSquare,
  ExternalLink,
  Volume2,
  VolumeX,
  RefreshCw,
} from 'lucide-react';
import { ThemeContext } from './ThemeContext';
import { useAuth } from './AuthProvider';

const FALLBACK_STUN_CONFIG = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
    { urls: 'stun:stun.cloudflare.com:3478' },
  ],
  iceCandidatePoolSize: 10,
};

// Avoid ambiguous characters like 0/O and 1/I
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const makeRoomCode = () =>
  Array.from({ length: 6 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join('');

const MAX_ICE_RESTARTS = 3;

function getCandidateKey(item) {
  if (!item) return '';
  const cand = item?.candidate?.candidate ?? item?.candidate ?? '';
  const mid = item?.sdpMid ?? item?.candidate?.sdpMid ?? '';
  const seq = item?.offerSeq ?? '';
  return `${seq}:${mid}:${cand}`;
}

export default function LiveStudyRoom() {
  const { isDark } = useContext(ThemeContext);
  const { user } = useAuth();
  const [roomCode, setRoomCode] = useState('');
  const [activeRoom, setActiveRoom] = useState('');
  const [remoteName, setRemoteName] = useState('Student 2');
  const [status, setStatus] = useState('Create a room or join with a room code');
  const [mediaNotice, setMediaNotice] = useState('');
  const [turnNotice, setTurnNotice] = useState('');
  const [iceSummary, setIceSummary] = useState(null);
  const [showIceDebug, setShowIceDebug] = useState(false);
  const [iceStates, setIceStates] = useState({
    iceConnectionState: 'new',
    connectionState: 'new',
    iceGatheringState: 'new',
    signalingState: 'stable',
  });
  const [localhostUrl, setLocalhostUrl] = useState('');
  const [httpsUrl, setHttpsUrl] = useState('');
  const [micOn, setMicOn] = useState(true);
  const [cameraOn, setCameraOn] = useState(true);
  const [hasLocalMedia, setHasLocalMedia] = useState(false);
  const [remoteAudioMuted, setRemoteAudioMuted] = useState(false);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const [remoteHasAudio, setRemoteHasAudio] = useState(false);
  const [remoteHasVideo, setRemoteHasVideo] = useState(false);
  const [copied, setCopied] = useState(false);
  const [peerCount, setPeerCount] = useState(1);
  const [messages, setMessages] = useState([]);
  const [chatInput, setChatInput] = useState('');
  const [isBusy, setIsBusy] = useState(false);

  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const remoteAudioRef = useRef(null);
  const localStreamRef = useRef(null);
  const remoteStreamRef = useRef(null);

  const pcRef = useRef(null);
  const dataChannelRef = useRef(null);
  const roleRef = useRef(null);
  const activeRoomRef = useRef('');
  const tabIdRef = useRef(null);
  const sessionIdRef = useRef(0);
  const pollTimerRef = useRef(null);
  const candidateFlushTimerRef = useRef(null);
  const iceRestartTimerRef = useRef(null);
  const outgoingCandidatesRef = useRef([]);
  const pendingRemoteCandidatesRef = useRef([]);
  const seenRemoteCandidateKeysRef = useRef(new Set());
  const seenRemoteCandidateCountRef = useRef(0);

  const currentOfferSeqRef = useRef(0);
  const handledOfferSeqRef = useRef(0);
  const appliedAnswerSeqRef = useRef(0);
  const handledRestartRequestRef = useRef(0);
  const iceRestartCountRef = useRef(0);
  const isRestartingIceRef = useRef(false);
  const hadGuestRef = useRef(false);
  const userMutedRemoteRef = useRef(false);
  const busyRef = useRef(false);

  const rtcConfigRef = useRef(FALLBACK_STUN_CONFIG);
  const turnMetaRef = useRef({ turnConfigured: false, expiresAt: 0, provider: 'stun-only' });

  useEffect(() => {
    if (!tabIdRef.current) {
      tabIdRef.current = `tab_${Math.random().toString(36).slice(2, 10)}`;
    }
  }, []);

  const stopTimers = useCallback(() => {
    if (pollTimerRef.current) {
      clearTimeout(pollTimerRef.current);
      pollTimerRef.current = null;
    }
    if (candidateFlushTimerRef.current) {
      clearTimeout(candidateFlushTimerRef.current);
      candidateFlushTimerRef.current = null;
    }
    if (iceRestartTimerRef.current) {
      clearTimeout(iceRestartTimerRef.current);
      iceRestartTimerRef.current = null;
    }
  }, []);

  const destroyPeerConnection = useCallback(() => {
    const dc = dataChannelRef.current;
    if (dc) {
      dc.onopen = null;
      dc.onmessage = null;
      dc.onclose = null;
      dc.onerror = null;
      try {
        dc.close();
      } catch {
        // ignore close error
      }
      dataChannelRef.current = null;
    }

    const pc = pcRef.current;
    if (pc) {
      pc.onicecandidate = null;
      pc.onicegatheringstatechange = null;
      pc.oniceconnectionstatechange = null;
      pc.onconnectionstatechange = null;
      pc.onsignalingstatechange = null;
      pc.ontrack = null;
      pc.ondatachannel = null;
      pc.onnegotiationneeded = null;
      try {
        pc.close();
      } catch {
        // ignore close error
      }
      pcRef.current = null;
    }

    outgoingCandidatesRef.current = [];
    pendingRemoteCandidatesRef.current = [];
    seenRemoteCandidateKeysRef.current = new Set();
    seenRemoteCandidateCountRef.current = 0;
    isRestartingIceRef.current = false;
  }, []);

  const postSignal = useCallback(async (payload) => {
    const res = await fetch('/api/rooms', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.message || 'Room signaling request failed.');
    }
    return data;
  }, []);

  const cleanupCall = useCallback(
    (nextStatus = 'Create a room or join with a room code', notifyServer = true) => {
      sessionIdRef.current += 1;
      stopTimers();

      const roomToLeave = activeRoomRef.current;
      const roleToLeave = roleRef.current;

      if (notifyServer && roomToLeave && roleToLeave) {
        fetch('/api/rooms', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'leave', code: roomToLeave, role: roleToLeave }),
          keepalive: true,
        }).catch(() => {});
      }

      destroyPeerConnection();

      localStreamRef.current?.getTracks().forEach((track) => track.stop());
      localStreamRef.current = null;
      remoteStreamRef.current = null;
      roleRef.current = null;
      activeRoomRef.current = '';
      currentOfferSeqRef.current = 0;
      handledOfferSeqRef.current = 0;
      appliedAnswerSeqRef.current = 0;
      handledRestartRequestRef.current = 0;
      iceRestartCountRef.current = 0;
      hadGuestRef.current = false;

      if (localVideoRef.current) localVideoRef.current.srcObject = null;
      if (remoteVideoRef.current) remoteVideoRef.current.srcObject = null;
      if (remoteAudioRef.current) remoteAudioRef.current.srcObject = null;

      setPeerCount(1);
      setRemoteName('Student 2');
      setMessages([]);
      setMediaNotice('');
      setTurnNotice('');
      setIceSummary(null);
      setShowIceDebug(false);
      setIceStates({
        iceConnectionState: 'new',
        connectionState: 'new',
        iceGatheringState: 'new',
        signalingState: 'stable',
      });
      setHasLocalMedia(false);
      setRemoteAudioMuted(false);
      setAutoplayBlocked(false);
      setRemoteHasAudio(false);
      setRemoteHasVideo(false);
      userMutedRemoteRef.current = false;
      setActiveRoom('');
      busyRef.current = false;
      setIsBusy(false);
      setStatus(nextStatus);
    },
    [destroyPeerConnection, stopTimers]
  );

  const mergeMessages = useCallback((incomingList) => {
    if (!Array.isArray(incomingList) || incomingList.length === 0) return;
    setMessages((prev) => {
      const seen = new Set(prev.map((m) => m.id));
      let changed = false;
      const next = [...prev];
      for (const item of incomingList) {
        if (item?.id && !seen.has(item.id)) {
          seen.add(item.id);
          next.push(item);
          changed = true;
        }
      }
      return changed ? next.slice(-100) : prev;
    });
  }, []);

  const syncRemoteMediaElements = useCallback(() => {
    const stream = remoteStreamRef.current;
    if (!stream) return;

    const videoTracks = stream.getVideoTracks().filter((t) => t.readyState !== 'ended');
    const audioTracks = stream.getAudioTracks().filter((t) => t.readyState !== 'ended');

    setRemoteHasVideo(videoTracks.length > 0);
    setRemoteHasAudio(audioTracks.length > 0);

    const videoEl = remoteVideoRef.current;
    if (videoEl) {
      if (videoEl.srcObject !== stream) {
        videoEl.srcObject = stream;
      }
      videoEl.playsInline = true;
      videoEl.muted = true;
      videoEl.play?.().catch(() => {});
    }

    const audioEl = remoteAudioRef.current;
    if (audioEl && audioTracks.length > 0) {
      const currentAudioIds = audioEl.srcObject
        ? audioEl.srcObject.getAudioTracks().map((t) => t.id).join(',')
        : '';
      const nextAudioIds = audioTracks.map((t) => t.id).join(',');
      if (currentAudioIds !== nextAudioIds) {
        audioEl.srcObject = new MediaStream(audioTracks);
      }
      audioEl.playsInline = true;
      audioEl.muted = userMutedRemoteRef.current;
      audioEl.volume = 1;
      if (!userMutedRemoteRef.current) {
        audioEl
          .play?.()
          .then(() => {
            setAutoplayBlocked(false);
          })
          .catch(() => {
            audioEl.muted = true;
            setAutoplayBlocked(true);
          });
      }
    }
  }, []);

  const unmuteRemoteAudio = useCallback(() => {
    userMutedRemoteRef.current = false;
    setRemoteAudioMuted(false);
    setAutoplayBlocked(false);
    const audioEl = remoteAudioRef.current;
    if (audioEl) {
      audioEl.muted = false;
      audioEl.volume = 1;
      audioEl.play?.().catch(() => {});
    }
  }, []);

  const toggleRemoteAudio = () => {
    const nextMuted = !remoteAudioMuted;
    userMutedRemoteRef.current = nextMuted;
    setRemoteAudioMuted(nextMuted);
    setAutoplayBlocked(false);
    const audioEl = remoteAudioRef.current;
    if (audioEl) {
      audioEl.muted = nextMuted;
      if (!nextMuted) {
        audioEl.volume = 1;
        audioEl.play?.().catch(() => {
          audioEl.muted = true;
          setAutoplayBlocked(true);
        });
      }
    }
  };

  useEffect(() => {
    if (!autoplayBlocked) return;
    const unlock = () => unmuteRemoteAudio();
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, [autoplayBlocked, unmuteRemoteAudio]);

  useEffect(() => {
    return () => cleanupCall('Create a room or join with a room code', true);
  }, [cleanupCall]);

  useEffect(() => {
    if (activeRoom && localVideoRef.current && localStreamRef.current) {
      if (localVideoRef.current.srcObject !== localStreamRef.current) {
        localVideoRef.current.srcObject = localStreamRef.current;
      }
      localVideoRef.current.playsInline = true;
      localVideoRef.current.muted = true;
      localVideoRef.current.play?.().catch(() => {});
    }
    if (activeRoom && remoteStreamRef.current) {
      syncRemoteMediaElements();
    }
  }, [activeRoom, hasLocalMedia, cameraOn, peerCount, syncRemoteMediaElements]);

  const fetchTurnConfig = useCallback(async (forceRefresh = false) => {
    const now = Date.now();
    if (
      !forceRefresh &&
      turnMetaRef.current.expiresAt &&
      turnMetaRef.current.expiresAt - now > 120000 &&
      rtcConfigRef.current?.iceServers?.length
    ) {
      return rtcConfigRef.current;
    }

    try {
      const res = await fetch('/api/turn-credentials', { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (Array.isArray(data.iceServers) && data.iceServers.length > 0) {
        rtcConfigRef.current = {
          iceServers: data.iceServers,
          iceCandidatePoolSize: data.iceCandidatePoolSize || 10,
        };
        turnMetaRef.current = {
          turnConfigured: Boolean(data.turnConfigured),
          provider: data.provider || 'stun-only',
          hasUdpTurn: Boolean(data.hasUdpTurn),
          hasTcpTurn: Boolean(data.hasTcpTurn),
          hasTlsTurn443: Boolean(data.hasTlsTurn443),
          expiresAt: data.expiresAt || now + 3600000,
        };
        if (!data.turnConfigured) {
          setTurnNotice(
            'STUN-only mode: Add server TURN credentials (Cloudflare, Metered, Twilio, or coturn) in environment variables for calls across mobile data / symmetric NAT networks.'
          );
        } else {
          setTurnNotice('');
        }
        return rtcConfigRef.current;
      }
    } catch (err) {
      console.warn('[LiveStudyRoom] Failed to load TURN config, using STUN fallback:', err);
    }

    rtcConfigRef.current = FALLBACK_STUN_CONFIG;
    turnMetaRef.current = { turnConfigured: false, expiresAt: 0, provider: 'stun-only' };
    return FALLBACK_STUN_CONFIG;
  }, []);

  const tryCreateLocalStream = useCallback(async () => {
    setMediaNotice('');
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      setCameraOn(false);
      setMicOn(false);
      setHasLocalMedia(false);
      if (window.location.protocol === 'http:') {
        const port = window.location.port ? `:${window.location.port}` : '';
        setLocalhostUrl(`http://localhost${port}${window.location.pathname}`);
        setHttpsUrl(`https://${window.location.hostname}:3443${window.location.pathname}`);
      }
      setMediaNotice(
        `Opened in Live Room + Chat mode (browsers block camera/mic on plain HTTP "${window.location.hostname}:${window.location.port || '80'}"). Use localhost or HTTPS for video & audio.`
      );
      return null;
    }

    const audioConstraints = {
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
    };

    const attempts = [
      {
        video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: audioConstraints,
      },
      {
        video: { facingMode: 'user' },
        audio: audioConstraints,
      },
      {
        video: true,
        audio: audioConstraints,
      },
    ];

    let lastError = null;
    for (const constraints of attempts) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia(constraints);
        localStreamRef.current = stream;
        setCameraOn(stream.getVideoTracks().length > 0);
        setMicOn(stream.getAudioTracks().length > 0);
        setHasLocalMedia(true);
        return stream;
      } catch (err) {
        lastError = err;
        if (err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError') {
          break;
        }
      }
    }

    // Video-only fallback
    try {
      const videoOnly = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false });
      localStreamRef.current = videoOnly;
      setCameraOn(true);
      setMicOn(false);
      setHasLocalMedia(true);
      setMediaNotice('Microphone unavailable — connected with camera & live chat.');
      return videoOnly;
    } catch {
      // Audio-only fallback
      try {
        const audioOnly = await navigator.mediaDevices.getUserMedia({ audio: audioConstraints, video: false });
        localStreamRef.current = audioOnly;
        setCameraOn(false);
        setMicOn(true);
        setHasLocalMedia(true);
        setMediaNotice('Camera unavailable — connected with microphone & live chat.');
        return audioOnly;
      } catch (fallbackErr) {
        setCameraOn(false);
        setMicOn(false);
        setHasLocalMedia(false);
        const errName = fallbackErr?.name || lastError?.name;
        if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
          setMediaNotice(
            'Camera/mic permission denied — allow access in your browser settings/address bar, then click Retry Camera.'
          );
        } else if (errName === 'NotReadableError' || errName === 'TrackStartError') {
          setMediaNotice('Camera is busy in another app/tab. Close it, then click Retry Camera.');
        } else {
          setMediaNotice(
            `No camera/mic active (${errName || 'unavailable'}) — opened in live chat / receive-only mode.`
          );
        }
        return null;
      }
    }
  }, []);

  const flushOutgoingCandidates = useCallback(
    async (code, role, sessionId) => {
      if (sessionIdRef.current !== sessionId) return;
      if (outgoingCandidatesRef.current.length === 0) return;

      const batch = outgoingCandidatesRef.current.splice(0, 30);
      try {
        await postSignal({
          action: 'candidate',
          code,
          role,
          candidates: batch,
        });
      } catch {
        // Re-queue failed candidates if session is still active
        if (sessionIdRef.current === sessionId) {
          outgoingCandidatesRef.current.unshift(...batch);
        }
      }
    },
    [postSignal]
  );

  const flushPendingRemoteCandidates = useCallback(async (pc) => {
    if (!pc || !pc.remoteDescription || !pc.remoteDescription.type) return;
    const queued = pendingRemoteCandidatesRef.current.splice(0);
    for (const item of queued) {
      const candidateInit = item?.candidate || item;
      try {
        await pc.addIceCandidate(new RTCIceCandidate(candidateInit));
      } catch {
        // Ignore stale candidates from prior ICE generations
      }
    }
  }, []);

  const enqueueOrAddRemoteCandidate = useCallback(
    async (pc, item) => {
      if (!pc || !item) return;
      const key = getCandidateKey(item);
      if (key && seenRemoteCandidateKeysRef.current.has(key)) return;
      if (key) seenRemoteCandidateKeysRef.current.add(key);

      if (item.offerSeq && currentOfferSeqRef.current && item.offerSeq < currentOfferSeqRef.current) {
        return;
      }

      if (!pc.remoteDescription || !pc.remoteDescription.type) {
        pendingRemoteCandidatesRef.current.push(item);
        return;
      }

      const candidateInit = item?.candidate || item;
      try {
        await pc.addIceCandidate(new RTCIceCandidate(candidateInit));
      } catch {
        // Ignore stale ICE candidates
      }
    },
    []
  );

  const inspectSelectedCandidatePair = useCallback(async (pc) => {
    if (!pc || typeof pc.getStats !== 'function') return;
    try {
      const stats = await pc.getStats();
      let selectedPair = null;
      const candidates = new Map();

      stats.forEach((report) => {
        if (report.type === 'local-candidate' || report.type === 'remote-candidate') {
          candidates.set(report.id, report);
        }
      });

      stats.forEach((report) => {
        if (report.type === 'transport' && report.selectedCandidatePairId) {
          const pair = stats.get(report.selectedCandidatePairId);
          if (pair) selectedPair = pair;
        }
      });

      if (!selectedPair) {
        stats.forEach((report) => {
          if (report.type === 'candidate-pair' && report.nominated && report.state === 'succeeded') {
            selectedPair = report;
          }
        });
      }

      if (selectedPair) {
        const local = candidates.get(selectedPair.localCandidateId);
        const remote = candidates.get(selectedPair.remoteCandidateId);
        const summary = {
          iceConnectionState: pc.iceConnectionState,
          connectionState: pc.connectionState,
          iceGatheringState: pc.iceGatheringState,
          signalingState: pc.signalingState,
          localType: local?.candidateType || 'unknown',
          remoteType: remote?.candidateType || 'unknown',
          localProtocol: local?.protocol || selectedPair.protocol || 'udp',
          remoteProtocol: remote?.protocol || selectedPair.protocol || 'udp',
          protocol: local?.protocol || selectedPair.protocol || 'udp',
          relayProtocol: local?.relayProtocol || null,
          localAddress: local?.address || local?.ip || null,
          localPort: local?.port || null,
          remoteAddress: remote?.address || remote?.ip || null,
          remotePort: remote?.port || null,
          bytesSent: selectedPair.bytesSent ?? 0,
          bytesReceived: selectedPair.bytesReceived ?? 0,
        };
        setIceSummary(summary);
        if (typeof window !== 'undefined') {
          window.__starfallWebRtcDebug = {
            ...summary,
            turnConfigured: turnMetaRef.current.turnConfigured,
            provider: turnMetaRef.current.provider,
          };
        }
        console.info('[LiveStudyRoom][ICE] Selected candidate pair:', {
          iceConnectionState: summary.iceConnectionState,
          connectionState: summary.connectionState,
          local: `${summary.localType}/${summary.localProtocol}${summary.relayProtocol ? `(${summary.relayProtocol})` : ''}`,
          remote: `${summary.remoteType}/${summary.remoteProtocol}`,
          provider: turnMetaRef.current.provider,
        });
      }
    } catch {
      // Ignore stats errors on closing connections
    }
  }, []);

  const wireDataChannel = useCallback(
    (dc, myName) => {
      if (!dc) return;
      if (dataChannelRef.current && dataChannelRef.current !== dc) {
        const prev = dataChannelRef.current;
        prev.onopen = null;
        prev.onmessage = null;
        prev.onclose = null;
        prev.onerror = null;
        try {
          prev.close();
        } catch {
          // ignore
        }
      }
      dataChannelRef.current = dc;

      dc.onopen = () => {
        try {
          dc.send(JSON.stringify({ type: 'hello', name: myName }));
        } catch {
          // ignore
        }
      };

      dc.onmessage = (event) => {
        try {
          const payload = JSON.parse(event.data);
          if (!payload || typeof payload !== 'object') return;
          if (payload.type === 'hello' && payload.name) {
            setRemoteName(payload.name);
            setPeerCount(2);
          } else if (payload.type === 'chat' && payload.message) {
            mergeMessages([payload.message]);
          } else if (payload.type === 'leave') {
            if (payload.role === 'host' && roleRef.current === 'guest') {
              cleanupCall('Host ended the study room.', false);
            }
          }
        } catch {
          // ignore malformed data channel packet
        }
      };

      dc.onclose = () => {
        if (dataChannelRef.current === dc) {
          dataChannelRef.current = null;
        }
      };

      dc.onerror = () => {
        // Chat still functions via signaling API fallback
      };
    },
    [cleanupCall, mergeMessages]
  );

  const attemptIceRestart = useCallback(
    async (sessionId) => {
      if (sessionIdRef.current !== sessionId) return;
      const pc = pcRef.current;
      const code = activeRoomRef.current;
      const role = roleRef.current;
      if (!pc || !code || !role || isRestartingIceRef.current) return;
      if (iceRestartCountRef.current >= MAX_ICE_RESTARTS) {
        setStatus(
          turnMetaRef.current.turnConfigured
            ? 'Connection failed across networks. Click Reconnect or verify TURN server reachability.'
            : 'Cross-network connection failed (no TURN relay configured). Configure TURN env vars or click Reconnect.'
        );
        return;
      }

      isRestartingIceRef.current = true;
      iceRestartCountRef.current += 1;
      setStatus(`Reconnecting peer (attempt ${iceRestartCountRef.current}/${MAX_ICE_RESTARTS})...`);

      try {
        const refreshedConfig = await fetchTurnConfig(true);
        if (sessionIdRef.current !== sessionId || pcRef.current !== pc) return;
        if (typeof pc.setConfiguration === 'function') {
          try {
            pc.setConfiguration(refreshedConfig);
          } catch {
            // Safari/older browsers may ignore setConfiguration if unchanged
          }
        }

        if (role === 'host') {
          const nextSeq = currentOfferSeqRef.current + 1;
          currentOfferSeqRef.current = nextSeq;
          const offer = await pc.createOffer({ iceRestart: true });
          await pc.setLocalDescription(offer);
          await postSignal({
            action: 'offer',
            code,
            offer: { type: offer.type, sdp: offer.sdp },
            offerSeq: nextSeq,
            resetCandidates: true,
          });
          seenRemoteCandidateCountRef.current = 0;
          seenRemoteCandidateKeysRef.current.clear();
          pendingRemoteCandidatesRef.current = [];
        } else {
          await postSignal({ action: 'restart-request', code, role: 'guest' });
        }
      } catch (err) {
        console.warn('[LiveStudyRoom] ICE restart failed:', err);
      } finally {
        isRestartingIceRef.current = false;
      }
    },
    [fetchTurnConfig, postSignal]
  );

  const createPeerConnection = useCallback(
    (rtcConfig, stream, code, role, myName, sessionId) => {
      destroyPeerConnection();

      const pc = new RTCPeerConnection(rtcConfig);
      pcRef.current = pc;
      remoteStreamRef.current = new MediaStream();

      if (stream) {
        const audioTracks = stream.getAudioTracks();
        const videoTracks = stream.getVideoTracks();
        if (audioTracks.length > 0) {
          audioTracks.forEach((track) => pc.addTrack(track, stream));
        } else {
          pc.addTransceiver('audio', { direction: 'recvonly' });
        }
        if (videoTracks.length > 0) {
          videoTracks.forEach((track) => pc.addTrack(track, stream));
        } else {
          pc.addTransceiver('video', { direction: 'recvonly' });
        }
      } else {
        pc.addTransceiver('audio', { direction: 'recvonly' });
        pc.addTransceiver('video', { direction: 'recvonly' });
      }

      if (role === 'host') {
        const dc = pc.createDataChannel('study-chat', { ordered: true });
        wireDataChannel(dc, myName);
      } else {
        pc.ondatachannel = (event) => {
          wireDataChannel(event.channel, myName);
        };
      }

      pc.ontrack = (event) => {
        if (sessionIdRef.current !== sessionId || pcRef.current !== pc) return;
        const targetStream = remoteStreamRef.current || new MediaStream();
        remoteStreamRef.current = targetStream;

        const track = event.track;
        if (track) {
          targetStream
            .getTracks()
            .filter((existing) => existing.kind === track.kind && existing.id !== track.id)
            .forEach((oldTrack) => targetStream.removeTrack(oldTrack));

          if (!targetStream.getTracks().some((t) => t.id === track.id)) {
            targetStream.addTrack(track);
          }

          track.onunmute = () => {
            if (sessionIdRef.current === sessionId) {
              syncRemoteMediaElements();
            }
          };
          track.onended = () => {
            if (sessionIdRef.current === sessionId) {
              syncRemoteMediaElements();
            }
          };
        }

        if (event.streams?.[0]) {
          event.streams[0].getTracks().forEach((streamTrack) => {
            if (!targetStream.getTracks().some((t) => t.id === streamTrack.id)) {
              targetStream.addTrack(streamTrack);
            }
          });
        }

        syncRemoteMediaElements();
        setPeerCount(2);
      };

      pc.onicecandidate = (event) => {
        if (sessionIdRef.current !== sessionId || pcRef.current !== pc) return;
        if (event.candidate) {
          outgoingCandidatesRef.current.push({
            candidate: event.candidate.toJSON(),
            offerSeq: currentOfferSeqRef.current || handledOfferSeqRef.current || 1,
          });
          if (!candidateFlushTimerRef.current) {
            candidateFlushTimerRef.current = setTimeout(() => {
              candidateFlushTimerRef.current = null;
              flushOutgoingCandidates(code, role, sessionId);
            }, 100);
          }
        } else {
          // End of candidate gathering
          if (candidateFlushTimerRef.current) {
            clearTimeout(candidateFlushTimerRef.current);
            candidateFlushTimerRef.current = null;
          }
          flushOutgoingCandidates(code, role, sessionId);
        }
      };

      const handleConnectivityChange = () => {
        if (sessionIdRef.current !== sessionId || pcRef.current !== pc) return;
        const iceState = pc.iceConnectionState;
        const connState = pc.connectionState;
        const gatheringState = pc.iceGatheringState;
        const sigState = pc.signalingState;

        setIceStates({
          iceConnectionState: iceState,
          connectionState: connState,
          iceGatheringState: gatheringState,
          signalingState: sigState,
        });
        console.info('[LiveStudyRoom][ICE] State change:', {
          role,
          iceConnectionState: iceState,
          connectionState: connState,
          iceGatheringState: gatheringState,
          signalingState: sigState,
          provider: turnMetaRef.current.provider,
        });

        if (iceState === 'connected' || iceState === 'completed' || connState === 'connected') {
          if (iceRestartTimerRef.current) {
            clearTimeout(iceRestartTimerRef.current);
            iceRestartTimerRef.current = null;
          }
          iceRestartCountRef.current = 0;
          setPeerCount(2);
          setStatus('Connected');
          inspectSelectedCandidatePair(pc);
        } else if (iceState === 'checking' || connState === 'connecting') {
          setStatus('Connecting across networks (ICE)...');
        } else if (iceState === 'disconnected') {
          setStatus('Connection interrupted. Trying to reconnect...');
          inspectSelectedCandidatePair(pc);
          if (!iceRestartTimerRef.current) {
            iceRestartTimerRef.current = setTimeout(() => {
              iceRestartTimerRef.current = null;
              if (
                pcRef.current === pc &&
                (pc.iceConnectionState === 'disconnected' || pc.iceConnectionState === 'failed')
              ) {
                attemptIceRestart(sessionId);
              }
            }, 3000);
          }
        } else if (iceState === 'failed' || connState === 'failed') {
          inspectSelectedCandidatePair(pc);
          if (iceRestartTimerRef.current) {
            clearTimeout(iceRestartTimerRef.current);
            iceRestartTimerRef.current = null;
          }
          attemptIceRestart(sessionId);
        }
      };

      pc.oniceconnectionstatechange = handleConnectivityChange;
      pc.onconnectionstatechange = handleConnectivityChange;
      pc.onicegatheringstatechange = handleConnectivityChange;
      pc.onsignalingstatechange = handleConnectivityChange;

      return pc;
    },
    [
      attemptIceRestart,
      destroyPeerConnection,
      flushOutgoingCandidates,
      inspectSelectedCandidatePair,
      syncRemoteMediaElements,
      wireDataChannel,
    ]
  );

  const startHostPolling = useCallback(
    (code, myName, sessionId) => {
      const poll = async () => {
        if (sessionIdRef.current !== sessionId) return;
        let nextDelay = 750;
        try {
          const res = await fetch(`/api/rooms?code=${encodeURIComponent(code)}`, { cache: 'no-store' });
          if (sessionIdRef.current !== sessionId) return;
          if (res.ok) {
            const { room } = await res.json();
            if (room) {
              if (Array.isArray(room.messages)) mergeMessages(room.messages);

              if (room.guestName) {
                hadGuestRef.current = true;
                setRemoteName(room.guestName);
                setPeerCount(2);
              } else if (hadGuestRef.current) {
                hadGuestRef.current = false;
                setPeerCount(1);
                setRemoteName('Student 2');
                setRemoteHasAudio(false);
                setRemoteHasVideo(false);
                setIceSummary(null);
                remoteStreamRef.current = new MediaStream();
                if (remoteVideoRef.current) remoteVideoRef.current.srcObject = null;
                if (remoteAudioRef.current) remoteAudioRef.current.srcObject = null;
                setStatus('Student left. Re-initializing room for next participant...');

                const pc = createPeerConnection(
                  rtcConfigRef.current,
                  localStreamRef.current,
                  code,
                  'host',
                  myName,
                  sessionId
                );
                const nextSeq = currentOfferSeqRef.current + 1;
                currentOfferSeqRef.current = nextSeq;
                appliedAnswerSeqRef.current = 0;
                seenRemoteCandidateCountRef.current = 0;
                const offer = await pc.createOffer();
                await pc.setLocalDescription(offer);
                await postSignal({
                  action: 'offer',
                  code,
                  offer: { type: offer.type, sdp: offer.sdp },
                  offerSeq: nextSeq,
                  resetCandidates: true,
                });
              }

              const pc = pcRef.current;
              if (pc) {
                if (
                  room.answer &&
                  room.answerSeq === currentOfferSeqRef.current &&
                  appliedAnswerSeqRef.current < room.answerSeq
                ) {
                  await pc.setRemoteDescription(new RTCSessionDescription(room.answer));
                  appliedAnswerSeqRef.current = room.answerSeq;
                  await flushPendingRemoteCandidates(pc);
                  if (pc.iceConnectionState !== 'connected' && pc.iceConnectionState !== 'completed') {
                    setStatus('Connecting peer...');
                  }
                }

                const remoteCandidates = Array.isArray(room.guestCandidates) ? room.guestCandidates : [];
                while (seenRemoteCandidateCountRef.current < remoteCandidates.length) {
                  const cand = remoteCandidates[seenRemoteCandidateCountRef.current];
                  seenRemoteCandidateCountRef.current += 1;
                  await enqueueOrAddRemoteCandidate(pc, cand);
                }

                if (
                  room.restartRequestedAt &&
                  room.restartRequestedAt > handledRestartRequestRef.current
                ) {
                  handledRestartRequestRef.current = room.restartRequestedAt;
                  await attemptIceRestart(sessionId);
                }

                if (pc.iceConnectionState === 'connected' || pc.iceConnectionState === 'completed') {
                  nextDelay = 1500;
                }
              }
            }
          }
        } catch {
          // Retry on next poll tick
        }

        if (sessionIdRef.current === sessionId) {
          pollTimerRef.current = setTimeout(poll, nextDelay);
        }
      };

      pollTimerRef.current = setTimeout(poll, 450);
    },
    [
      attemptIceRestart,
      createPeerConnection,
      enqueueOrAddRemoteCandidate,
      flushPendingRemoteCandidates,
      mergeMessages,
      postSignal,
    ]
  );

  const startGuestPolling = useCallback(
    (code, sessionId) => {
      let missCount = 0;
      const poll = async () => {
        if (sessionIdRef.current !== sessionId) return;
        let nextDelay = 650;
        try {
          const res = await fetch(`/api/rooms?code=${encodeURIComponent(code)}`, { cache: 'no-store' });
          if (sessionIdRef.current !== sessionId) return;

          if (res.status === 404) {
            missCount += 1;
            if (missCount >= 6) {
              cleanupCall('Host ended the study room.', false);
              return;
            }
          } else if (res.ok) {
            missCount = 0;
            const { room } = await res.json();
            if (room) {
              if (room.ended) {
                cleanupCall('Host ended the study room.', false);
                return;
              }
              if (Array.isArray(room.messages)) mergeMessages(room.messages);
              if (room.hostName) setRemoteName(room.hostName);

              const pc = pcRef.current;
              if (pc) {
                const offerSeq = Number(room.offerSeq) || (room.offer ? 1 : 0);
                if (room.offer && offerSeq > handledOfferSeqRef.current) {
                  handledOfferSeqRef.current = offerSeq;
                  currentOfferSeqRef.current = offerSeq;
                  await pc.setRemoteDescription(new RTCSessionDescription(room.offer));
                  await flushPendingRemoteCandidates(pc);

                  const answer = await pc.createAnswer();
                  await pc.setLocalDescription(answer);
                  await postSignal({
                    action: 'answer',
                    code,
                    answer: { type: answer.type, sdp: answer.sdp },
                    answerSeq: offerSeq,
                  });
                }

                const remoteCandidates = Array.isArray(room.hostCandidates) ? room.hostCandidates : [];
                while (seenRemoteCandidateCountRef.current < remoteCandidates.length) {
                  const cand = remoteCandidates[seenRemoteCandidateCountRef.current];
                  seenRemoteCandidateCountRef.current += 1;
                  await enqueueOrAddRemoteCandidate(pc, cand);
                }

                if (pc.iceConnectionState === 'connected' || pc.iceConnectionState === 'completed') {
                  nextDelay = 1500;
                }
              }
            }
          }
        } catch {
          // Retry on next tick
        }

        if (sessionIdRef.current === sessionId) {
          pollTimerRef.current = setTimeout(poll, nextDelay);
        }
      };

      pollTimerRef.current = setTimeout(poll, 250);
    },
    [
      cleanupCall,
      enqueueOrAddRemoteCandidate,
      flushPendingRemoteCandidates,
      mergeMessages,
      postSignal,
    ]
  );

  const startRoom = async () => {
    if (busyRef.current) return;
    busyRef.current = true;
    cleanupCall('Starting camera and study room...', false);
    const sessionId = sessionIdRef.current;
    busyRef.current = true;
    setIsBusy(true);

    try {
      const code = makeRoomCode();
      const [rtcConfig, stream] = await Promise.all([
        fetchTurnConfig(true),
        tryCreateLocalStream(),
      ]);
      if (sessionIdRef.current !== sessionId) return;

      const myName = user?.displayName || user?.email || 'Student 1';
      const createData = await postSignal({
        action: 'create',
        code,
        tabId: tabIdRef.current,
        hostName: myName,
      });
      if (sessionIdRef.current !== sessionId) return;

      if (createData?.isEphemeralServerless) {
        setTurnNotice((prev) =>
          prev
            ? `${prev} Also configure UPSTASH_REDIS_REST_URL & UPSTASH_REDIS_REST_TOKEN on Vercel for multi-instance room signaling.`
            : 'Configure UPSTASH_REDIS_REST_URL & UPSTASH_REDIS_REST_TOKEN on Vercel so rooms persist across serverless instances.'
        );
      }

      roleRef.current = 'host';
      activeRoomRef.current = code;
      currentOfferSeqRef.current = 1;
      appliedAnswerSeqRef.current = 0;

      const pc = createPeerConnection(rtcConfig, stream, code, 'host', myName, sessionId);
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      if (sessionIdRef.current !== sessionId) return;

      await postSignal({
        action: 'offer',
        code,
        offer: { type: offer.type, sdp: offer.sdp },
        offerSeq: 1,
      });

      setActiveRoom(code);
      setRoomCode(code);
      setStatus('Waiting for another student...');
      startHostPolling(code, myName, sessionId);
    } catch (err) {
      cleanupCall(err?.message || 'Unable to create study room.', false);
    } finally {
      busyRef.current = false;
      setIsBusy(false);
    }
  };

  const joinRoom = async () => {
    if (busyRef.current) return;
    const code = roomCode.trim().toUpperCase();
    if (!code || code.length < 4) {
      setStatus('Enter a valid room code to join.');
      return;
    }

    busyRef.current = true;
    cleanupCall('Connecting to study room...', false);
    const sessionId = sessionIdRef.current;
    busyRef.current = true;
    setIsBusy(true);

    try {
      const checkRes = await fetch(`/api/rooms?code=${encodeURIComponent(code)}`, { cache: 'no-store' });
      if (!checkRes.ok) {
        const errData = await checkRes.json().catch(() => ({}));
        throw new Error(errData.message || 'Room not found or expired.');
      }
      const { room: existingRoom } = await checkRes.json();
      if (existingRoom.hostTabId && existingRoom.hostTabId === tabIdRef.current) {
        throw new Error('You are already hosting this room in this tab.');
      }

      const [rtcConfig, stream] = await Promise.all([
        fetchTurnConfig(true),
        tryCreateLocalStream(),
      ]);
      if (sessionIdRef.current !== sessionId) return;

      const myName = user?.displayName || user?.email || 'Student 2';
      const joinData = await postSignal({
        action: 'join',
        code,
        tabId: tabIdRef.current,
        guestName: myName,
      });
      if (sessionIdRef.current !== sessionId) return;

      roleRef.current = 'guest';
      activeRoomRef.current = code;
      handledOfferSeqRef.current = 0;
      currentOfferSeqRef.current = 0;

      const pc = createPeerConnection(rtcConfig, stream, code, 'guest', myName, sessionId);
      setActiveRoom(code);
      setRemoteName(joinData?.room?.hostName || existingRoom.hostName || 'Host');
      setPeerCount(2);
      setStatus('Connecting to host...');

      if (Array.isArray(joinData?.room?.messages)) {
        mergeMessages(joinData.room.messages);
      }

      // Apply host offer right away if already available
      const initialRoom = joinData?.room;
      if (initialRoom?.offer) {
        const offerSeq = Number(initialRoom.offerSeq) || 1;
        handledOfferSeqRef.current = offerSeq;
        currentOfferSeqRef.current = offerSeq;
        await pc.setRemoteDescription(new RTCSessionDescription(initialRoom.offer));
        await flushPendingRemoteCandidates(pc);

        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        await postSignal({
          action: 'answer',
          code,
          answer: { type: answer.type, sdp: answer.sdp },
          answerSeq: offerSeq,
        });
      }

      const initialHostCandidates = Array.isArray(initialRoom?.hostCandidates)
        ? initialRoom.hostCandidates
        : [];
      while (seenRemoteCandidateCountRef.current < initialHostCandidates.length) {
        const cand = initialHostCandidates[seenRemoteCandidateCountRef.current];
        seenRemoteCandidateCountRef.current += 1;
        await enqueueOrAddRemoteCandidate(pc, cand);
      }

      startGuestPolling(code, sessionId);
    } catch (err) {
      cleanupCall(err?.message || 'Unable to join the room.', false);
    } finally {
      busyRef.current = false;
      setIsBusy(false);
    }
  };

  const retryMedia = async () => {
    localStreamRef.current?.getTracks().forEach((track) => track.stop());
    localStreamRef.current = null;
    const stream = await tryCreateLocalStream();
    const pc = pcRef.current;
    if (!stream || !pc) return;

    const transceivers = pc.getTransceivers();
    for (const track of stream.getTracks()) {
      const transceiver = transceivers.find(
        (t) =>
          t.sender?.track?.kind === track.kind ||
          t.receiver?.track?.kind === track.kind
      );
      if (transceiver?.sender) {
        await transceiver.sender.replaceTrack(track).catch(() => {});
        if (transceiver.direction === 'recvonly' || transceiver.direction === 'inactive') {
          transceiver.direction = 'sendrecv';
        }
      } else {
        pc.addTrack(track, stream);
      }
    }

    if (localVideoRef.current) {
      localVideoRef.current.srcObject = stream;
      localVideoRef.current.play?.().catch(() => {});
    }

    if (roleRef.current === 'host' && activeRoomRef.current) {
      const nextSeq = currentOfferSeqRef.current + 1;
      currentOfferSeqRef.current = nextSeq;
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      await postSignal({
        action: 'offer',
        code: activeRoomRef.current,
        offer: { type: offer.type, sdp: offer.sdp },
        offerSeq: nextSeq,
      }).catch(() => {});
    } else if (roleRef.current === 'guest' && activeRoomRef.current) {
      await postSignal({ action: 'restart-request', code: activeRoomRef.current, role: 'guest' }).catch(() => {});
    }
  };

  const manualReconnect = () => {
    iceRestartCountRef.current = 0;
    attemptIceRestart(sessionIdRef.current);
  };

  const sendMessage = async (e) => {
    e.preventDefault();
    const text = chatInput.trim();
    if (!text || !activeRoom) return;

    const msg = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      sender: user?.displayName || user?.email || (roleRef.current === 'host' ? 'Host' : 'Student'),
      text,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setChatInput('');
    mergeMessages([msg]);

    // Fast P2P path via RTCDataChannel
    if (dataChannelRef.current?.readyState === 'open') {
      try {
        dataChannelRef.current.send(JSON.stringify({ type: 'chat', message: msg }));
      } catch {
        // ignore and rely on signaling API sync below
      }
    }

    // Reliable signaling-backed delivery & persistence
    postSignal({
      action: 'message',
      code: activeRoom,
      id: msg.id,
      sender: msg.sender,
      text: msg.text,
      time: msg.time,
    }).catch(() => {});
  };

  const toggleMic = () => {
    if (!localStreamRef.current) return;
    const next = !micOn;
    localStreamRef.current.getAudioTracks().forEach((track) => {
      track.enabled = next;
    });
    setMicOn(next);
  };

  const toggleCamera = () => {
    if (!localStreamRef.current) return;
    const next = !cameraOn;
    localStreamRef.current.getVideoTracks().forEach((track) => {
      track.enabled = next;
    });
    setCameraOn(next);
  };

  const copyRoomCode = async () => {
    if (!activeRoom) return;
    await navigator.clipboard?.writeText(activeRoom);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div className="space-y-5">
      {!activeRoom ? (
        <>
          <div
            className={`grid grid-cols-1 md:grid-cols-2 gap-4 rounded-3xl border p-5 ${
              isDark ? 'border-slate-800 bg-slate-900/40' : 'border-slate-200 bg-white'
            }`}
          >
            <button
              onClick={startRoom}
              disabled={isBusy}
              className="min-h-36 p-6 rounded-2xl border border-indigo-500/30 bg-indigo-500/10 text-left hover:bg-indigo-500/15 transition-colors disabled:opacity-50"
            >
              <Video className="w-7 h-7 text-indigo-500 mb-4" />
              <span className="block text-lg font-bold">Create study room</span>
              <span className={`block text-sm mt-1 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                Start a private in-site video &amp; chat session.
              </span>
            </button>
            <div className={`p-6 rounded-2xl border ${isDark ? 'border-slate-800' : 'border-slate-200'}`}>
              <Users className="w-7 h-7 text-rose-500 mb-4" />
              <label className="block text-lg font-bold mb-3">Join with room code</label>
              <div className="flex gap-2">
                <input
                  value={roomCode}
                  onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                  placeholder="ABC234"
                  maxLength={6}
                  className={`min-w-0 flex-1 px-4 py-3 rounded-xl border outline-none focus:ring-2 focus:ring-indigo-500/40 ${
                    isDark ? 'bg-slate-950 text-white border-slate-700' : 'bg-white text-slate-900 border-slate-200'
                  }`}
                />
                <button
                  onClick={joinRoom}
                  disabled={roomCode.length < 6 || isBusy}
                  className="px-5 py-3 rounded-xl bg-rose-600 text-white font-bold disabled:opacity-40"
                >
                  Join
                </button>
              </div>
            </div>
          </div>

          {(localhostUrl || httpsUrl) && (
            <div className="flex flex-wrap items-center justify-center gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200">
              <span>To open camera &amp; mic on this device, use HTTPS or localhost:</span>
              {httpsUrl && (
                <a
                  href={httpsUrl}
                  className="inline-flex items-center gap-1 rounded-full bg-emerald-500 px-3 py-1 font-bold text-slate-950 hover:bg-emerald-400 transition-colors"
                >
                  Open HTTPS ({httpsUrl}) <ExternalLink className="w-3 h-3" />
                </a>
              )}
              {localhostUrl && (
                <a
                  href={localhostUrl}
                  className="inline-flex items-center gap-1 rounded-full bg-amber-500 px-3 py-1 font-bold text-slate-950 hover:bg-amber-400 transition-colors"
                >
                  Open {localhostUrl} <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          )}

          <p
            role="status"
            aria-live="polite"
            className={`text-center text-sm ${isDark ? 'text-slate-300' : 'text-slate-600'}`}
          >
            {status}
          </p>
        </>
      ) : (
        <div
          className={`rounded-3xl border p-4 md:p-5 ${
            isDark ? 'border-slate-800 bg-slate-950/60' : 'border-slate-200 bg-slate-950'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-slate-400">Room code</p>
              <button onClick={copyRoomCode} className="flex items-center gap-2 mt-1 text-xl font-black text-white">
                {activeRoom}
                {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4 text-slate-400" />}
              </button>
            </div>
            <div className="flex items-center gap-2 sm:gap-3 text-sm text-slate-300">
              {iceSummary && (
                <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-medium text-emerald-300">
                  {iceSummary.localType === 'relay' || iceSummary.remoteType === 'relay'
                    ? `TURN (${(iceSummary.relayProtocol || iceSummary.protocol || 'udp').toUpperCase()})`
                    : `Direct (${iceSummary.localType})`}
                </span>
              )}
              <button
                type="button"
                onClick={() => {
                  if (!showIceDebug && pcRef.current) {
                    inspectSelectedCandidatePair(pcRef.current);
                  }
                  setShowIceDebug((prev) => !prev);
                }}
                className="rounded-full border border-slate-700 bg-slate-900 px-2.5 py-0.5 text-[11px] font-medium text-slate-300 hover:border-indigo-500/50 hover:text-white transition-colors"
              >
                ICE: {iceStates.iceConnectionState}
              </button>
              <span className="inline-flex items-center gap-1.5">
                <Users className="w-4 h-4" /> {peerCount} participant{peerCount === 1 ? '' : 's'}
              </span>
            </div>
          </div>

          {showIceDebug && (
            <div className="mb-3 rounded-xl border border-slate-800 bg-slate-900/90 px-3.5 py-2.5 text-[11px] text-slate-300 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                <span>
                  <strong className="text-slate-400">ICE:</strong> {iceStates.iceConnectionState}
                </span>
                <span>
                  <strong className="text-slate-400">Conn:</strong> {iceStates.connectionState}
                </span>
                <span>
                  <strong className="text-slate-400">Gather:</strong> {iceStates.iceGatheringState}
                </span>
                <span>
                  <strong className="text-slate-400">Provider:</strong> {turnMetaRef.current.provider}
                </span>
                {iceSummary ? (
                  <span>
                    <strong className="text-slate-400">Pair:</strong> {iceSummary.localType}/{iceSummary.localProtocol}
                    {iceSummary.relayProtocol ? `(${iceSummary.relayProtocol})` : ''} → {iceSummary.remoteType}/
                    {iceSummary.remoteProtocol} ({Math.round((iceSummary.bytesSent + iceSummary.bytesReceived) / 1024)} KB)
                  </span>
                ) : (
                  <span className="text-slate-500">Pair: negotiating...</span>
                )}
              </div>
              <button
                type="button"
                onClick={() => pcRef.current && inspectSelectedCandidatePair(pcRef.current)}
                className="rounded-md bg-slate-800 px-2 py-1 text-[11px] font-semibold text-indigo-300 hover:bg-slate-700"
              >
                Refresh Stats
              </button>
            </div>
          )}

          {turnNotice && (
            <div className="mb-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2 text-xs text-amber-200">
              {turnNotice}
            </div>
          )}

          {mediaNotice && (
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2 text-xs text-amber-200">
              <span>{mediaNotice}</span>
              <div className="flex items-center gap-3">
                {typeof window !== 'undefined' && window.isSecureContext && (
                  <button
                    type="button"
                    onClick={retryMedia}
                    className="font-bold underline text-white hover:text-emerald-300"
                  >
                    Retry Camera
                  </button>
                )}
                {httpsUrl && (
                  <a href={httpsUrl} className="font-bold underline text-emerald-300">
                    Open HTTPS for Camera
                  </a>
                )}
                {localhostUrl && (
                  <a href={localhostUrl} className="font-bold underline text-amber-300">
                    Switch to localhost
                  </a>
                )}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
            <div className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="relative aspect-video rounded-2xl overflow-hidden bg-slate-900">
                <video
                  ref={remoteVideoRef}
                  autoPlay
                  muted
                  playsInline
                  webkit-playsinline="true"
                  className="w-full h-full object-cover"
                />
                {/* Keep audio element in DOM without display:none so iPhone Safari plays remote audio */}
                <audio ref={remoteAudioRef} autoPlay playsInline className="sr-only" />
                {!remoteHasVideo && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-xs text-slate-400 pointer-events-none">
                    <Video className="w-6 h-6 mb-1 opacity-50" />
                    {peerCount > 1 ? 'Waiting for partner video...' : 'Waiting for partner to join...'}
                  </div>
                )}
                {autoplayBlocked && (
                  <button
                    type="button"
                    onClick={unmuteRemoteAudio}
                    className="absolute top-3 right-3 inline-flex items-center gap-1.5 rounded-full bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950 shadow-lg hover:bg-amber-400 transition-colors"
                  >
                    <Volume2 className="w-3.5 h-3.5" /> Tap to unmute audio
                  </button>
                )}
                {!remoteHasAudio && peerCount > 1 && (
                  <span className="absolute top-3 left-3 inline-flex items-center gap-1 rounded-full bg-black/70 px-2.5 py-1 text-[11px] text-amber-300">
                    <MicOff className="w-3 h-3" /> Partner mic unavailable
                  </span>
                )}
                <span className="absolute bottom-3 left-3 px-2.5 py-1 rounded-lg bg-black/60 text-xs text-white">
                  {remoteName}
                </span>
              </div>
              <div className="relative aspect-video rounded-2xl overflow-hidden bg-slate-900">
                <video
                  ref={localVideoRef}
                  autoPlay
                  muted
                  playsInline
                  webkit-playsinline="true"
                  className="w-full h-full object-cover scale-x-[-1]"
                />
                {!cameraOn && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-xs text-slate-400">
                    <VideoOff className="w-6 h-6 mb-1 opacity-70" />
                    Camera off
                  </div>
                )}
                <span className="absolute bottom-3 left-3 px-2.5 py-1 rounded-lg bg-black/60 text-xs text-white">
                  You
                </span>
              </div>
            </div>

            {/* Live Study Room Chat */}
            <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-3 flex flex-col h-64 lg:h-auto lg:min-h-[220px]">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-400 pb-2 border-b border-slate-800">
                <MessageSquare className="w-3.5 h-3.5 text-indigo-400" /> Room Chat
              </div>
              <div className="flex-1 overflow-y-auto py-2 space-y-2 text-xs custom-scrollbar">
                {messages.length === 0 ? (
                  <p className="text-slate-500 italic">Say hi to your study partner...</p>
                ) : (
                  messages.map((m) => (
                    <div key={m.id} className="rounded-lg bg-slate-800/70 px-2.5 py-1.5 text-slate-200">
                      <span className="font-semibold text-indigo-300">{m.sender}</span>
                      <span className="text-[10px] text-slate-500 ml-1.5">{m.time}</span>
                      <p className="mt-0.5 break-words">{m.text}</p>
                    </div>
                  ))
                )}
              </div>
              <form onSubmit={sendMessage} className="flex gap-1.5 pt-2 border-t border-slate-800">
                <input
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder="Type a message..."
                  className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white outline-none focus:border-indigo-500"
                />
                <button
                  type="submit"
                  disabled={!chatInput.trim()}
                  className="px-2.5 py-1.5 rounded-lg bg-indigo-600 text-white disabled:opacity-40"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </form>
            </div>
          </div>

          <p className="text-center text-sm text-slate-300 mt-4">{status}</p>
          <div className="flex justify-center gap-3 mt-4">
            <button
              onClick={toggleMic}
              disabled={!hasLocalMedia}
              title={micOn ? 'Mute microphone' : 'Unmute microphone'}
              className={`w-12 h-12 rounded-full flex items-center justify-center disabled:opacity-40 ${
                micOn ? 'bg-slate-700 text-white' : 'bg-amber-500 text-slate-950'
              }`}
            >
              {micOn ? <Mic className="w-5 h-5" /> : <MicOff className="w-5 h-5" />}
            </button>
            <button
              onClick={toggleCamera}
              disabled={!hasLocalMedia}
              title={cameraOn ? 'Turn camera off' : 'Turn camera on'}
              className={`w-12 h-12 rounded-full flex items-center justify-center disabled:opacity-40 ${
                cameraOn ? 'bg-slate-700 text-white' : 'bg-amber-500 text-slate-950'
              }`}
            >
              {cameraOn ? <Video className="w-5 h-5" /> : <VideoOff className="w-5 h-5" />}
            </button>
            <button
              onClick={toggleRemoteAudio}
              title={remoteAudioMuted || autoplayBlocked ? 'Unmute partner audio' : 'Mute partner audio'}
              className={`w-12 h-12 rounded-full flex items-center justify-center ${
                remoteAudioMuted || autoplayBlocked ? 'bg-amber-500 text-slate-950' : 'bg-slate-700 text-white'
              }`}
            >
              {remoteAudioMuted || autoplayBlocked ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
            </button>
            <button
              onClick={manualReconnect}
              title="Reconnect peer connection"
              className="w-12 h-12 rounded-full flex items-center justify-center bg-slate-700 text-white hover:bg-slate-600 transition-colors"
            >
              <RefreshCw className="w-5 h-5" />
            </button>
            <button
              onClick={() => cleanupCall('Call ended', true)}
              title="Leave call"
              className="w-12 h-12 rounded-full flex items-center justify-center bg-rose-600 text-white"
            >
              <PhoneOff className="w-5 h-5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
