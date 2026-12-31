"use client";

import React, { useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Video, VideoOff, PhoneOff, Copy, Check, Users, Send, MessageSquare, ExternalLink, Volume2, VolumeX } from 'lucide-react';
import { ThemeContext } from './ThemeContext';
import { useAuth } from './AuthProvider';

const ICE_SERVERS = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
    ...(process.env.NEXT_PUBLIC_TURN_URL
      ? [{
          urls: process.env.NEXT_PUBLIC_TURN_URL,
          username: process.env.NEXT_PUBLIC_TURN_USERNAME || undefined,
          credential: process.env.NEXT_PUBLIC_TURN_CREDENTIAL || undefined
        }]
      : [])
  ],
  iceCandidatePoolSize: 10
};

// Avoid ambiguous characters like 0/O and 1/I
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const makeRoomCode = () => Array.from({ length: 6 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join('');
const toPeerId = (code) => `starfall-study-room-${code}`;

function createEmptyMediaStream() {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 16;
    canvas.height = 16;
    const ctx = canvas.getContext('2d');
    ctx?.fillRect(0, 0, 16, 16);
    const stream = canvas.captureStream(1);
    return stream;
  } catch {
    return new MediaStream();
  }
}

export default function LiveStudyRoom() {
  const { isDark } = useContext(ThemeContext);
  const { user } = useAuth();
  const [roomCode, setRoomCode] = useState('');
  const [activeRoom, setActiveRoom] = useState('');
  const [remoteName, setRemoteName] = useState('Student 2');
  const [status, setStatus] = useState('Create a room or join with a room code');
  const [mediaNotice, setMediaNotice] = useState('');
  const [localhostUrl, setLocalhostUrl] = useState('');
  const [httpsUrl, setHttpsUrl] = useState('');
  const [micOn, setMicOn] = useState(true);
  const [cameraOn, setCameraOn] = useState(true);
  const [hasLocalMedia, setHasLocalMedia] = useState(false);
  const [remoteAudioMuted, setRemoteAudioMuted] = useState(false);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const [remoteHasAudio, setRemoteHasAudio] = useState(true);
  const [copied, setCopied] = useState(false);
  const [peerCount, setPeerCount] = useState(1);
  const [messages, setMessages] = useState([]);
  const [chatInput, setChatInput] = useState('');

  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const remoteAudioRef = useRef(null);
  const localStreamRef = useRef(null);
  const remoteStreamRef = useRef(null);
  const peerRef = useRef(null);
  const callRef = useRef(null);
  const dataConnRef = useRef(null);
  const roleRef = useRef(null);
  const userMutedRemoteRef = useRef(false);

  const cleanupCall = useCallback((nextStatus = 'Create a room or join with a room code') => {
    try {
      if (dataConnRef.current?.open) {
        dataConnRef.current.send({ type: 'leave', role: roleRef.current });
      }
    } catch {
      // ignore send error on teardown
    }
    dataConnRef.current?.close();
    dataConnRef.current = null;
    callRef.current?.close();
    callRef.current = null;
    peerRef.current?.destroy();
    peerRef.current = null;

    localStreamRef.current?.getTracks().forEach(track => track.stop());
    localStreamRef.current = null;
    remoteStreamRef.current = null;
    roleRef.current = null;

    if (localVideoRef.current) localVideoRef.current.srcObject = null;
    if (remoteVideoRef.current) remoteVideoRef.current.srcObject = null;
    if (remoteAudioRef.current) remoteAudioRef.current.srcObject = null;

    setPeerCount(1);
    setRemoteName('Student 2');
    setMessages([]);
    setMediaNotice('');
    setHasLocalMedia(false);
    setRemoteAudioMuted(false);
    setAutoplayBlocked(false);
    setRemoteHasAudio(true);
    userMutedRemoteRef.current = false;
    setActiveRoom('');
    setStatus(nextStatus);
  }, []);

  const playRemoteElement = useCallback((videoEl, stream) => {
    if (!stream) return;
    if (videoEl) {
      if (videoEl.srcObject !== stream) {
        videoEl.srcObject = stream;
      }
      videoEl.muted = true;
      videoEl.play?.().catch(() => {});
    }

    const audioTracks = stream.getAudioTracks();
    setRemoteHasAudio(audioTracks.length > 0);
    const audioEl = remoteAudioRef.current;
    if (audioEl && audioTracks.length > 0) {
      const audioStream = new MediaStream(audioTracks);
      audioEl.srcObject = audioStream;
      audioEl.muted = userMutedRemoteRef.current;
      audioEl.volume = 1;
      audioEl.play?.()
        .then(() => {
          if (!userMutedRemoteRef.current) {
            setAutoplayBlocked(false);
          }
        })
        .catch(() => {
          audioEl.muted = true;
          setAutoplayBlocked(true);
        });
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
    return () => cleanupCall('Create a room or join with a room code');
  }, [cleanupCall]);

  // Attach local & remote video streams whenever the room UI mounts or updates
  useEffect(() => {
    if (activeRoom && localVideoRef.current && localStreamRef.current) {
      if (localVideoRef.current.srcObject !== localStreamRef.current) {
        localVideoRef.current.srcObject = localStreamRef.current;
      }
      localVideoRef.current.play?.().catch(() => {});
    }
    if (activeRoom && remoteVideoRef.current && remoteStreamRef.current) {
      playRemoteElement(remoteVideoRef.current, remoteStreamRef.current);
    }
  }, [activeRoom, hasLocalMedia, cameraOn, peerCount, playRemoteElement]);

  const tryCreateLocalStream = async () => {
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
      autoGainControl: true
    };

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: audioConstraints });
      localStreamRef.current = stream;
      setCameraOn(true);
      setMicOn(true);
      setHasLocalMedia(true);
      return stream;
    } catch (error) {
      try {
        const videoOnly = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        localStreamRef.current = videoOnly;
        setCameraOn(true);
        setMicOn(false);
        setHasLocalMedia(true);
        setMediaNotice('Microphone unavailable — connected with camera & live chat.');
        return videoOnly;
      } catch {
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
          const errName = fallbackErr?.name || error?.name;
          if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
            setMediaNotice('Camera/mic permission denied — allow access in your browser address bar, then click Retry Camera.');
          } else if (errName === 'NotReadableError' || errName === 'TrackStartError') {
            setMediaNotice('Camera is busy in another app/tab. Close it, then click Retry Camera.');
          } else {
            setMediaNotice(`No camera/mic active (${errName || 'unavailable'}) — opened in live chat / receive-only mode.`);
          }
          return null;
        }
      }
    }
  };

  const attachRemoteStream = useCallback((stream) => {
    remoteStreamRef.current = stream;
    if (remoteVideoRef.current) {
      playRemoteElement(remoteVideoRef.current, stream);
    }
    setPeerCount(2);
    setStatus('Connected');
  }, [playRemoteElement]);

  const wireMediaCall = useCallback((call) => {
    callRef.current = call;
    call.on('stream', (remoteStream) => {
      attachRemoteStream(remoteStream);
    });
    call.on('close', () => {
      remoteStreamRef.current = null;
      if (remoteVideoRef.current) remoteVideoRef.current.srcObject = null;
      if (roleRef.current === 'host') {
        setPeerCount(1);
        setRemoteName('Student 2');
        setStatus('Student left. Waiting for another student...');
      }
    });
    call.on('error', (err) => {
      console.error('Call error:', err);
    });
  }, [attachRemoteStream]);

  const wireDataConnection = useCallback((conn, myName) => {
    dataConnRef.current = conn;
    conn.on('open', () => {
      setPeerCount(2);
      setStatus('Connected');
      conn.send({ type: 'hello', name: myName });
    });
    conn.on('data', (payload) => {
      if (!payload || typeof payload !== 'object') return;
      if (payload.type === 'hello' && payload.name) {
        setRemoteName(payload.name);
        setPeerCount(2);
      } else if (payload.type === 'chat' && payload.message) {
        setMessages(prev => [...prev, payload.message]);
      } else if (payload.type === 'leave') {
        if (payload.role === 'host' && roleRef.current === 'guest') {
          cleanupCall('Host ended the study room.');
        } else if (roleRef.current === 'host') {
          remoteStreamRef.current = null;
          if (remoteVideoRef.current) remoteVideoRef.current.srcObject = null;
          setPeerCount(1);
          setRemoteName('Student 2');
          setStatus('Student left. Waiting for another student...');
        }
      }
    });
    conn.on('close', () => {
      if (roleRef.current === 'host') {
        setPeerCount(1);
        setStatus('Student disconnected. Waiting...');
      }
    });
  }, [cleanupCall]);

  const startRoom = async () => {
    setStatus('Starting camera and study room...');
    try {
      const { Peer } = await import('peerjs');
      const stream = await tryCreateLocalStream();
      const myName = user?.displayName || user?.email || 'Student 1';
      const code = makeRoomCode();

      const peer = new Peer(toPeerId(code), {
        config: ICE_SERVERS,
        debug: 1
      });
      peerRef.current = peer;
      roleRef.current = 'host';

      peer.on('open', () => {
        setActiveRoom(code);
        setRoomCode(code);
        setStatus('Waiting for another student...');
      });

      peer.on('connection', (conn) => {
        wireDataConnection(conn, myName);
      });

      peer.on('call', (incomingCall) => {
        const answerStream = localStreamRef.current || createEmptyMediaStream();
        incomingCall.answer(answerStream);
        wireMediaCall(incomingCall);
      });

      peer.on('error', (err) => {
        console.error('Host Peer error:', err);
        if (err.type === 'unavailable-id') {
          cleanupCall('Room ID conflict. Click Create study room again.');
        } else {
          setStatus(err.message || 'Signaling error. Check your internet connection.');
        }
      });

      // Keep reference to stream if peer opens after
      if (stream) localStreamRef.current = stream;
    } catch (err) {
      cleanupCall(err?.message || 'Unable to create study room.');
    }
  };

  const joinRoom = async () => {
    const code = roomCode.trim().toUpperCase();
    if (!code || code.length < 4) {
      setStatus('Enter a valid room code to join.');
      return;
    }
    setStatus('Connecting to study room...');
    try {
      const { Peer } = await import('peerjs');
      const stream = await tryCreateLocalStream();
      const myName = user?.displayName || user?.email || 'Student 2';

      const peer = new Peer({
        config: ICE_SERVERS,
        debug: 1
      });
      peerRef.current = peer;
      roleRef.current = 'guest';

      peer.on('open', () => {
        const hostPeerId = toPeerId(code);
        setActiveRoom(code);
        setRemoteName('Host');
        setStatus('Connecting to host...');

        const conn = peer.connect(hostPeerId, { reliable: true });
        wireDataConnection(conn, myName);

        const outboundStream = stream || createEmptyMediaStream();
        const mediaCall = peer.call(hostPeerId, outboundStream);
        if (mediaCall) {
          wireMediaCall(mediaCall);
        }
      });

      peer.on('error', (err) => {
        console.error('Guest Peer error:', err);
        if (err.type === 'peer-unavailable') {
          cleanupCall('Room not found or host is offline. Check the room code and try again.');
        } else {
          setStatus(err.message || 'Unable to connect to the room.');
        }
      });
    } catch (err) {
      cleanupCall(err?.message || 'Unable to join the room.');
    }
  };

  const retryMedia = async () => {
    localStreamRef.current?.getTracks().forEach(track => track.stop());
    localStreamRef.current = null;
    const stream = await tryCreateLocalStream();
    if (stream && callRef.current?.peerConnection) {
      const pc = callRef.current.peerConnection;
      const senders = pc.getSenders();
      stream.getTracks().forEach(track => {
        const existingSender = senders.find(s => s.track?.kind === track.kind || !s.track);
        if (existingSender) {
          existingSender.replaceTrack(track).catch(() => {});
        } else {
          pc.addTrack(track, stream);
        }
      });
    }
  };

  const sendMessage = (e) => {
    e.preventDefault();
    const text = chatInput.trim();
    if (!text || !activeRoom) return;
    const msg = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      sender: user?.displayName || user?.email || (roleRef.current === 'host' ? 'Host' : 'Student'),
      text,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };
    setChatInput('');
    setMessages(prev => [...prev, msg]);
    if (dataConnRef.current?.open) {
      dataConnRef.current.send({ type: 'chat', message: msg });
    }
  };

  const toggleMic = () => {
    if (!localStreamRef.current) return;
    const next = !micOn;
    localStreamRef.current.getAudioTracks().forEach(track => { track.enabled = next; });
    setMicOn(next);
  };

  const toggleCamera = () => {
    if (!localStreamRef.current) return;
    const next = !cameraOn;
    localStreamRef.current.getVideoTracks().forEach(track => { track.enabled = next; });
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
          <div className={`grid grid-cols-1 md:grid-cols-2 gap-4 rounded-3xl border p-5 ${isDark ? 'border-slate-800 bg-slate-900/40' : 'border-slate-200 bg-white'}`}>
            <button onClick={startRoom} className="min-h-36 p-6 rounded-2xl border border-indigo-500/30 bg-indigo-500/10 text-left hover:bg-indigo-500/15 transition-colors">
              <Video className="w-7 h-7 text-indigo-500 mb-4" />
              <span className="block text-lg font-bold">Create study room</span>
              <span className={`block text-sm mt-1 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Start a private in-site video &amp; chat session.</span>
            </button>
            <div className={`p-6 rounded-2xl border ${isDark ? 'border-slate-800' : 'border-slate-200'}`}>
              <Users className="w-7 h-7 text-rose-500 mb-4" />
              <label className="block text-lg font-bold mb-3">Join with room code</label>
              <div className="flex gap-2">
                <input value={roomCode} onChange={e => setRoomCode(e.target.value.toUpperCase())} placeholder="ABC234" maxLength={6} className={`min-w-0 flex-1 px-4 py-3 rounded-xl border outline-none focus:ring-2 focus:ring-indigo-500/40 ${isDark ? 'bg-slate-950 text-white border-slate-700' : 'bg-white text-slate-900 border-slate-200'}`} />
                <button onClick={joinRoom} disabled={roomCode.length < 6} className="px-5 py-3 rounded-xl bg-rose-600 text-white font-bold disabled:opacity-40">Join</button>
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

          <p role="status" aria-live="polite" className={`text-center text-sm ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
            {status}
          </p>
        </>
      ) : (
        <div className={`rounded-3xl border p-4 md:p-5 ${isDark ? 'border-slate-800 bg-slate-950/60' : 'border-slate-200 bg-slate-950'}`}>
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-slate-400">Room code</p>
              <button onClick={copyRoomCode} className="flex items-center gap-2 mt-1 text-xl font-black text-white">
                {activeRoom}
                {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4 text-slate-400" />}
              </button>
            </div>
            <div className="flex items-center gap-2 text-sm text-slate-300">
              <Users className="w-4 h-4" /> {peerCount} participant{peerCount === 1 ? '' : 's'}
            </div>
          </div>

          {mediaNotice && (
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2 text-xs text-amber-200">
              <span>{mediaNotice}</span>
              <div className="flex items-center gap-3">
                {window.isSecureContext && (
                  <button type="button" onClick={retryMedia} className="font-bold underline text-white hover:text-emerald-300">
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
                <video ref={remoteVideoRef} autoPlay muted playsInline className="w-full h-full object-cover" />
                <audio ref={remoteAudioRef} autoPlay playsInline className="hidden" />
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
                <span className="absolute bottom-3 left-3 px-2.5 py-1 rounded-lg bg-black/60 text-xs text-white">{remoteName}</span>
              </div>
              <div className="relative aspect-video rounded-2xl overflow-hidden bg-slate-900">
                <video ref={localVideoRef} autoPlay muted playsInline className="w-full h-full object-cover scale-x-[-1]" />
                {!cameraOn && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-xs text-slate-400">
                    <VideoOff className="w-6 h-6 mb-1 opacity-70" />
                    Camera off
                  </div>
                )}
                <span className="absolute bottom-3 left-3 px-2.5 py-1 rounded-lg bg-black/60 text-xs text-white">You</span>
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
                  messages.map(m => (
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
                  onChange={e => setChatInput(e.target.value)}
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
            <button onClick={toggleMic} disabled={!hasLocalMedia} title={micOn ? 'Mute microphone' : 'Unmute microphone'} className={`w-12 h-12 rounded-full flex items-center justify-center disabled:opacity-40 ${micOn ? 'bg-slate-700 text-white' : 'bg-amber-500 text-slate-950'}`}>
              {micOn ? <Mic className="w-5 h-5" /> : <MicOff className="w-5 h-5" />}
            </button>
            <button onClick={toggleCamera} disabled={!hasLocalMedia} title={cameraOn ? 'Turn camera off' : 'Turn camera on'} className={`w-12 h-12 rounded-full flex items-center justify-center disabled:opacity-40 ${cameraOn ? 'bg-slate-700 text-white' : 'bg-amber-500 text-slate-950'}`}>
              {cameraOn ? <Video className="w-5 h-5" /> : <VideoOff className="w-5 h-5" />}
            </button>
            <button onClick={toggleRemoteAudio} title={remoteAudioMuted || autoplayBlocked ? 'Unmute partner audio' : 'Mute partner audio'} className={`w-12 h-12 rounded-full flex items-center justify-center ${remoteAudioMuted || autoplayBlocked ? 'bg-amber-500 text-slate-950' : 'bg-slate-700 text-white'}`}>
              {remoteAudioMuted || autoplayBlocked ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
            </button>
            <button onClick={() => cleanupCall('Call ended')} title="Leave call" className="w-12 h-12 rounded-full flex items-center justify-center bg-rose-600 text-white">
              <PhoneOff className="w-5 h-5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
