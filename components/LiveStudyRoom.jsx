"use client";

import React, { useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Video, VideoOff, PhoneOff, Copy, Check, Users, Send, MessageSquare, ExternalLink } from 'lucide-react';
import { ThemeContext } from './ThemeContext';
import { useAuth } from './AuthProvider';

const ICE_SERVERS = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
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

const makeRoomCode = () => Math.random().toString(36).slice(2, 8).toUpperCase();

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
  const [copied, setCopied] = useState(false);
  const [peerCount, setPeerCount] = useState(1);
  const [messages, setMessages] = useState([]);
  const [chatInput, setChatInput] = useState('');

  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const localStreamRef = useRef(null);
  const remoteStreamRef = useRef(null);
  const peerRef = useRef(null);
  const pollIntervalRef = useRef(null);
  const pendingCandidatesRef = useRef([]);
  const seenCandidateCountRef = useRef(0);
  const answerSentRef = useRef(false);
  const roleRef = useRef(null);
  const activeRoomRef = useRef('');
  const tabIdRef = useRef(null);

  useEffect(() => {
    if (!tabIdRef.current) {
      tabIdRef.current = `tab_${Math.random().toString(36).slice(2, 10)}`;
    }
  }, []);

  const stopPolling = useCallback(() => {
    if (pollIntervalRef.current) {
      clearInterval(pollIntervalRef.current);
      pollIntervalRef.current = null;
    }
  }, []);

  const leaveRoom = useCallback((cleanup = true) => {
    stopPolling();
    const roomToLeave = activeRoomRef.current;
    const roleToLeave = roleRef.current;
    if (cleanup && roomToLeave && roleToLeave) {
      fetch('/api/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'leave', code: roomToLeave, role: roleToLeave })
      }).catch(() => {});
    }
    pendingCandidatesRef.current = [];
    seenCandidateCountRef.current = 0;
    answerSentRef.current = false;
    roleRef.current = null;
    activeRoomRef.current = '';
    peerRef.current?.close();
    peerRef.current = null;
    localStreamRef.current?.getTracks().forEach(track => track.stop());
    localStreamRef.current = null;
    remoteStreamRef.current = null;
    if (localVideoRef.current) localVideoRef.current.srcObject = null;
    if (remoteVideoRef.current) remoteVideoRef.current.srcObject = null;
    setPeerCount(1);
    setRemoteName('Student 2');
    setMessages([]);
    setMediaNotice('');
    setHasLocalMedia(false);
    setActiveRoom('');
    setStatus(cleanup ? 'Call ended' : 'Create a room or join with a room code');
  }, [stopPolling]);

  useEffect(() => {
    return () => leaveRoom(false);
  }, [leaveRoom]);

  // Attach local & remote video previews once the active room UI mounts
  useEffect(() => {
    if (activeRoom && localVideoRef.current && localStreamRef.current) {
      localVideoRef.current.srcObject = localStreamRef.current;
      localVideoRef.current.play?.().catch(() => {});
    }
    if (activeRoom && remoteVideoRef.current && remoteStreamRef.current) {
      remoteVideoRef.current.srcObject = remoteStreamRef.current;
      remoteVideoRef.current.play?.().catch(() => {});
    }
  }, [activeRoom, hasLocalMedia, cameraOn, peerCount]);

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

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: true
      });
      localStreamRef.current = stream;
      setCameraOn(true);
      setMicOn(true);
      setHasLocalMedia(true);
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = stream;
        localVideoRef.current.play?.().catch(() => {});
      }
      return stream;
    } catch (error) {
      // Fallback 1: video-only (e.g., if microphone is missing or busy)
      try {
        const videoOnly = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        localStreamRef.current = videoOnly;
        setCameraOn(true);
        setMicOn(false);
        setHasLocalMedia(true);
        setMediaNotice('Microphone unavailable — connected with camera & live chat.');
        if (localVideoRef.current) {
          localVideoRef.current.srcObject = videoOnly;
          localVideoRef.current.play?.().catch(() => {});
        }
        return videoOnly;
      } catch {
        // Fallback 2: audio-only (e.g., if camera is missing or busy)
        try {
          const audioOnly = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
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
            setMediaNotice('Camera/mic permission denied — click the lock/camera icon in your browser address bar to allow access, then click Retry Camera.');
          } else if (errName === 'NotReadableError' || errName === 'TrackStartError') {
            setMediaNotice('Camera is busy in another app or tab. Close the other app/tab using the camera, then click Retry Camera.');
          } else {
            setMediaNotice(`No camera/mic active (${errName || 'unavailable'}) — opened room in live chat / receive-only mode.`);
          }
          return null;
        }
      }
    }
  };

  const addRemoteCandidate = async (peer, candidate) => {
    if (!peer.remoteDescription) {
      pendingCandidatesRef.current.push(candidate);
      return;
    }
    try {
      await peer.addIceCandidate(new RTCIceCandidate(candidate));
    } catch {
      // Ignore stale ICE candidates
    }
  };

  const flushPendingCandidates = async (peer) => {
    if (!peer.remoteDescription) return;
    const candidates = pendingCandidatesRef.current.splice(0);
    for (const candidate of candidates) {
      try {
        await peer.addIceCandidate(new RTCIceCandidate(candidate));
      } catch {
        // Ignore stale ICE candidates
      }
    }
  };

  const createPeer = (stream) => {
    if (peerRef.current) peerRef.current.close();
    const peer = new RTCPeerConnection(ICE_SERVERS);
    peerRef.current = peer;

    if (stream) {
      stream.getTracks().forEach(track => peer.addTrack(track, stream));
    } else {
      // Allow receiving video/audio from the peer even when this device has no local media on HTTP LAN
      peer.addTransceiver('video', { direction: 'recvonly' });
      peer.addTransceiver('audio', { direction: 'recvonly' });
    }

    peer.ontrack = (event) => {
      const incoming = event.streams?.[0] || remoteStreamRef.current || new MediaStream();
      if (!event.streams?.[0] && event.track) {
        incoming.addTrack(event.track);
      }
      remoteStreamRef.current = incoming;
      if (remoteVideoRef.current) {
        remoteVideoRef.current.srcObject = incoming;
        remoteVideoRef.current.play?.().catch(() => {
          // If browser blocks unmuted autoplay, mute remote element so video still renders
          if (remoteVideoRef.current) {
            remoteVideoRef.current.muted = true;
            remoteVideoRef.current.play?.().catch(() => {});
          }
        });
      }
      setPeerCount(2);
      setStatus('Connected');
    };
    peer.oniceconnectionstatechange = () => {
      if (peer.iceConnectionState === 'connected' || peer.iceConnectionState === 'completed') {
        setPeerCount(2);
        setStatus('Connected');
      }
    };
    peer.onconnectionstatechange = () => {
      if (peer.connectionState === 'connected') {
        setPeerCount(2);
        setStatus('Connected');
      } else if (peer.connectionState === 'disconnected') {
        setPeerCount(1);
        setStatus('Connection interrupted. Trying to reconnect...');
      }
    };
    return peer;
  };

  const postSignal = async (payload) => {
    const res = await fetch('/api/rooms', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.message || 'Room signaling request failed.');
    }
    return data;
  };

  const startRoom = async () => {
    pendingCandidatesRef.current = [];
    seenCandidateCountRef.current = 0;
    answerSentRef.current = false;
    setStatus('Creating study room...');
    try {
      const code = makeRoomCode();
      const stream = await tryCreateLocalStream();

      const hostName = user?.displayName || user?.email || 'Student 1';
      await postSignal({
        action: 'create',
        code,
        tabId: tabIdRef.current,
        hostName
      });

      const peer = createPeer(stream);
      roleRef.current = 'host';
      activeRoomRef.current = code;
      setActiveRoom(code);
      setRoomCode(code);
      setStatus('Waiting for another student...');

      peer.onicecandidate = (event) => {
        if (!event.candidate) return;
        postSignal({
          action: 'candidate',
          code,
          role: 'host',
          candidate: event.candidate.toJSON()
        }).catch(() => {});
      };

      const offer = await peer.createOffer();
      await peer.setLocalDescription(offer);
      await postSignal({
        action: 'offer',
        code,
        offer: { type: offer.type, sdp: offer.sdp }
      });

      stopPolling();
      pollIntervalRef.current = setInterval(async () => {
        try {
          const res = await fetch(`/api/rooms?code=${encodeURIComponent(code)}`);
          if (!res.ok) return;
          const { room } = await res.json();
          if (!room) return;

          if (Array.isArray(room.messages)) setMessages(room.messages);
          if (room.guestName) {
            setRemoteName(room.guestName);
            setPeerCount(2);
          }

          if (room.answer && !peer.currentRemoteDescription) {
            await peer.setRemoteDescription(new RTCSessionDescription(room.answer));
            await flushPendingCandidates(peer);
            setStatus(room.status === 'connected' ? 'Connected' : 'Connecting peer...');
          }

          const remoteCandidates = room.guestCandidates || [];
          while (seenCandidateCountRef.current < remoteCandidates.length) {
            const candidate = remoteCandidates[seenCandidateCountRef.current];
            seenCandidateCountRef.current += 1;
            await addRemoteCandidate(peer, candidate);
          }
        } catch {
          // Retry on next poll tick
        }
      }, 750);
    } catch (error) {
      leaveRoom(false);
      setStatus(error?.message || 'Unable to start the room.');
    }
  };

  const joinRoom = async () => {
    const code = roomCode.trim().toUpperCase();
    if (!code) {
      setStatus('Enter a room code to join.');
      return;
    }
    pendingCandidatesRef.current = [];
    seenCandidateCountRef.current = 0;
    answerSentRef.current = false;
    setStatus('Joining room...');

    try {
      const checkRes = await fetch(`/api/rooms?code=${encodeURIComponent(code)}`);
      if (!checkRes.ok) {
        const errData = await checkRes.json().catch(() => ({}));
        setStatus(errData.message || 'Room not found.');
        return;
      }
      const { room: existingRoom } = await checkRes.json();
      if (existingRoom.hostTabId && existingRoom.hostTabId === tabIdRef.current) {
        setStatus('You are already hosting this room in this tab.');
        setActiveRoom(code);
        return;
      }

      const stream = await tryCreateLocalStream();

      const guestName = user?.displayName || user?.email || 'Student 2';
      await postSignal({
        action: 'join',
        code,
        tabId: tabIdRef.current,
        guestName
      });

      const peer = createPeer(stream);
      roleRef.current = 'guest';
      activeRoomRef.current = code;
      setRemoteName(existingRoom.hostName || 'Host');
      setPeerCount(2);
      setActiveRoom(code);
      setStatus('Connected to room');

      peer.onicecandidate = (event) => {
        if (!event.candidate) return;
        postSignal({
          action: 'candidate',
          code,
          role: 'guest',
          candidate: event.candidate.toJSON()
        }).catch(() => {});
      };

      let missCount = 0;
      const syncRoomState = async () => {
        try {
          const res = await fetch(`/api/rooms?code=${encodeURIComponent(code)}`);
          if (!res.ok) {
            if (res.status === 404) {
              missCount += 1;
              if (missCount >= 4) {
                leaveRoom(false);
                setStatus('Host ended the study room.');
              }
            }
            return;
          }
          missCount = 0;
          const { room } = await res.json();
          if (!room) return;
          if (room.ended) {
            leaveRoom(false);
            setStatus('Host ended the study room.');
            return;
          }

          if (Array.isArray(room.messages)) setMessages(room.messages);

          if (room.offer && !peer.currentRemoteDescription) {
            await peer.setRemoteDescription(new RTCSessionDescription(room.offer));
            await flushPendingCandidates(peer);
            if (!answerSentRef.current) {
              answerSentRef.current = true;
              const answer = await peer.createAnswer();
              await peer.setLocalDescription(answer);
              await postSignal({
                action: 'answer',
                code,
                answer: { type: answer.type, sdp: answer.sdp }
              });
            }
          }

          const remoteCandidates = room.hostCandidates || [];
          while (seenCandidateCountRef.current < remoteCandidates.length) {
            const candidate = remoteCandidates[seenCandidateCountRef.current];
            seenCandidateCountRef.current += 1;
            await addRemoteCandidate(peer, candidate);
          }
        } catch {
          // Retry on next poll tick
        }
      };

      await syncRoomState();
      stopPolling();
      pollIntervalRef.current = setInterval(syncRoomState, 750);
    } catch (error) {
      leaveRoom(false);
      setStatus(error?.message || 'Unable to join the room.');
    }
  };

  const sendMessage = async (e) => {
    e.preventDefault();
    const text = chatInput.trim();
    if (!text || !activeRoom) return;
    setChatInput('');
    try {
      const sender = user?.displayName || user?.email || (roleRef.current === 'host' ? 'Host' : 'Student');
      const { message } = await postSignal({
        action: 'message',
        code: activeRoom,
        sender,
        text
      });
      if (message) {
        setMessages(prev => [...prev, message]);
      }
    } catch {
      // ignore transient error
    }
  };

  const retryMedia = async () => {
    localStreamRef.current?.getTracks().forEach(track => track.stop());
    localStreamRef.current = null;
    const stream = await tryCreateLocalStream();
    if (stream && peerRef.current) {
      const senders = peerRef.current.getSenders();
      stream.getTracks().forEach(track => {
        const existingSender = senders.find(s => s.track?.kind === track.kind || (!s.track && s));
        if (existingSender) {
          existingSender.replaceTrack(track).catch(() => {});
        } else {
          peerRef.current.addTrack(track, stream);
        }
      });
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
                <input value={roomCode} onChange={e => setRoomCode(e.target.value.toUpperCase())} placeholder="ABC123" maxLength={6} className={`min-w-0 flex-1 px-4 py-3 rounded-xl border outline-none focus:ring-2 focus:ring-indigo-500/40 ${isDark ? 'bg-slate-950 text-white border-slate-700' : 'bg-white text-slate-900 border-slate-200'}`} />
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
                <video ref={remoteVideoRef} autoPlay playsInline className="w-full h-full object-cover" />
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

            {/* Live Study Room Chat (works across all ports/HTTP/HTTPS) */}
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
            <button onClick={() => leaveRoom(true)} title="Leave call" className="w-12 h-12 rounded-full flex items-center justify-center bg-rose-600 text-white">
              <PhoneOff className="w-5 h-5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
