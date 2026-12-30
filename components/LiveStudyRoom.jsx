"use client";

import React, { useContext, useEffect, useRef, useState } from 'react';
import {
  addDoc,
  collection,
  doc,
  getDoc,
  onSnapshot,
  setDoc,
  updateDoc
} from 'firebase/firestore';
import { Mic, MicOff, Video, VideoOff, PhoneOff, Copy, Check, Users } from 'lucide-react';
import { db } from '../lib/firebase';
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
  const [status, setStatus] = useState('Create a room or join with a room code');
  const [micOn, setMicOn] = useState(true);
  const [cameraOn, setCameraOn] = useState(true);
  const [copied, setCopied] = useState(false);
  const [peerCount, setPeerCount] = useState(1);

  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const localStreamRef = useRef(null);
  const peerRef = useRef(null);
  const unsubscribersRef = useRef([]);
  const pendingCandidatesRef = useRef([]);
  const answerSentRef = useRef(false);

  useEffect(() => {
    return () => leaveRoom(false);
  }, []);

  const addListener = (unsubscribe) => {
    unsubscribersRef.current.push(unsubscribe);
  };

  const createLocalStream = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error('Camera and microphone access is not supported in this browser.');
    }
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' },
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
    });
    localStreamRef.current = stream;
    if (localVideoRef.current) localVideoRef.current.srcObject = stream;
    return stream;
  };

  const createPeer = (stream) => {
    if (peerRef.current) peerRef.current.close();
    const peer = new RTCPeerConnection(ICE_SERVERS);
    peerRef.current = peer;

    stream.getTracks().forEach(track => peer.addTrack(track, stream));
    peer.ontrack = (event) => {
      if (remoteVideoRef.current) {
        remoteVideoRef.current.srcObject = event.streams[0];
        remoteVideoRef.current.play?.().catch(() => {});
      }
      setPeerCount(2);
      setStatus('Connected');
    };
    peer.onconnectionstatechange = () => {
      if (peer.connectionState === 'connected') setStatus('Connected');
      if (peer.connectionState === 'disconnected' || peer.connectionState === 'failed') setStatus('Call disconnected');
    };
    return peer;
  };

  const addRemoteCandidate = async (peer, candidate) => {
    if (!peer.remoteDescription) {
      pendingCandidatesRef.current.push(candidate);
      return;
    }
    await peer.addIceCandidate(new RTCIceCandidate(candidate));
  };

  const flushPendingCandidates = async (peer) => {
    if (!peer.remoteDescription) return;
    const candidates = pendingCandidatesRef.current.splice(0);
    for (const candidate of candidates) {
      await peer.addIceCandidate(new RTCIceCandidate(candidate));
    }
  };

  const startRoom = async () => {
    if (!user || !db) return;
    pendingCandidatesRef.current = [];
    answerSentRef.current = false;
    setStatus('Starting camera and room...');
    try {
      const code = makeRoomCode();
      const stream = await createLocalStream();
      const peer = createPeer(stream);
      const roomRef = doc(db, 'studyRooms', code);
      await setDoc(roomRef, {
        hostUid: user.uid,
        hostName: user.displayName || user.email || 'Student',
        createdAt: Date.now(),
        status: 'waiting'
      });

      setActiveRoom(code);
      setRoomCode(code);
      setStatus('Waiting for another student...');

      peer.onicecandidate = async (event) => {
        if (!event.candidate) return;
        await addDoc(collection(roomRef, 'hostCandidates'), event.candidate.toJSON());
      };

      const offer = await peer.createOffer();
      await peer.setLocalDescription(offer);
      await updateDoc(roomRef, { offer: { type: offer.type, sdp: offer.sdp } });

      addListener(onSnapshot(roomRef, async (snapshot) => {
        const room = snapshot.data();
        if (room?.answer && !peer.currentRemoteDescription) {
          await peer.setRemoteDescription(new RTCSessionDescription(room.answer));
          await flushPendingCandidates(peer);
        }
      }));

      addListener(onSnapshot(collection(roomRef, 'guestCandidates'), (snapshot) => {
        snapshot.docChanges().forEach(async (change) => {
          if (change.type === 'added') await addRemoteCandidate(peer, change.doc.data());
        });
      }));
    } catch (error) {
      setStatus(error.message || 'Unable to start the room.');
    }
  };

  const joinRoom = async () => {
    if (!user || !db || !roomCode.trim()) return;
    const code = roomCode.trim().toUpperCase();
    pendingCandidatesRef.current = [];
    answerSentRef.current = false;
    setStatus('Joining room...');
    try {
      const roomRef = doc(db, 'studyRooms', code);
      const roomSnap = await getDoc(roomRef);
      if (!roomSnap.exists()) {
        setStatus('Room not found.');
        return;
      }
      const room = roomSnap.data();
      if (room.hostUid === user.uid) {
        setStatus('You are already the host of this room.');
        setActiveRoom(code);
        return;
      }

      const stream = await createLocalStream();
      const peer = createPeer(stream);
      setActiveRoom(code);
      await updateDoc(roomRef, {
        guestUid: user.uid,
        guestName: user.displayName || user.email || 'Student',
        status: 'connected'
      });

      peer.onicecandidate = async (event) => {
        if (!event.candidate) return;
        await addDoc(collection(roomRef, 'guestCandidates'), event.candidate.toJSON());
      };

      addListener(onSnapshot(roomRef, async (snapshot) => {
        const current = snapshot.data();
        if (!current?.offer || peer.signalingState !== 'stable') return;
        if (!peer.currentRemoteDescription) {
          await peer.setRemoteDescription(new RTCSessionDescription(current.offer));
          await flushPendingCandidates(peer);
          if (!answerSentRef.current) {
            answerSentRef.current = true;
            const answer = await peer.createAnswer();
            await peer.setLocalDescription(answer);
            await updateDoc(roomRef, { answer: { type: answer.type, sdp: answer.sdp } });
          }
        }
      }));

      addListener(onSnapshot(collection(roomRef, 'hostCandidates'), (snapshot) => {
        snapshot.docChanges().forEach(async (change) => {
          if (change.type === 'added') await addRemoteCandidate(peer, change.doc.data());
        });
      }));
    } catch (error) {
      setStatus(error.message || 'Unable to join the room.');
    }
  };

  const leaveRoom = async (cleanup = true) => {
    unsubscribersRef.current.forEach(unsubscribe => unsubscribe());
    unsubscribersRef.current = [];
    pendingCandidatesRef.current = [];
    answerSentRef.current = false;
    peerRef.current?.close();
    peerRef.current = null;
    localStreamRef.current?.getTracks().forEach(track => track.stop());
    localStreamRef.current = null;
    if (localVideoRef.current) localVideoRef.current.srcObject = null;
    if (remoteVideoRef.current) remoteVideoRef.current.srcObject = null;
    setPeerCount(1);
    setActiveRoom('');
    setStatus(cleanup ? 'Call ended' : 'Create a room or join with a room code');
  };

  const toggleMic = () => {
    const next = !micOn;
    localStreamRef.current?.getAudioTracks().forEach(track => { track.enabled = next; });
    setMicOn(next);
  };

  const toggleCamera = () => {
    const next = !cameraOn;
    localStreamRef.current?.getVideoTracks().forEach(track => { track.enabled = next; });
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
        <div className={`grid grid-cols-1 md:grid-cols-2 gap-4 rounded-3xl border p-5 ${isDark ? 'border-slate-800 bg-slate-900/40' : 'border-slate-200 bg-white'}`}>
          <button onClick={startRoom} className="min-h-36 p-6 rounded-2xl border border-indigo-500/30 bg-indigo-500/10 text-left hover:bg-indigo-500/15 transition-colors">
            <Video className="w-7 h-7 text-indigo-500 mb-4" />
            <span className="block text-lg font-bold">Create study room</span>
            <span className={`block text-sm mt-1 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Start a private in-site video call.</span>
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

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="relative aspect-video rounded-2xl overflow-hidden bg-slate-900">
              <video ref={remoteVideoRef} autoPlay playsInline className="w-full h-full object-cover" />
              <span className="absolute bottom-3 left-3 px-2.5 py-1 rounded-lg bg-black/60 text-xs text-white">Student 2</span>
            </div>
            <div className="relative aspect-video rounded-2xl overflow-hidden bg-slate-900">
              <video ref={localVideoRef} autoPlay muted playsInline className="w-full h-full object-cover" />
              <span className="absolute bottom-3 left-3 px-2.5 py-1 rounded-lg bg-black/60 text-xs text-white">You</span>
            </div>
          </div>

          <p className="text-center text-sm text-slate-300 mt-4">{status}</p>
          <div className="flex justify-center gap-3 mt-4">
            <button onClick={toggleMic} title={micOn ? 'Mute microphone' : 'Unmute microphone'} className={`w-12 h-12 rounded-full flex items-center justify-center ${micOn ? 'bg-slate-700 text-white' : 'bg-amber-500 text-slate-950'}`}>
              {micOn ? <Mic className="w-5 h-5" /> : <MicOff className="w-5 h-5" />}
            </button>
            <button onClick={toggleCamera} title={cameraOn ? 'Turn camera off' : 'Turn camera on'} className={`w-12 h-12 rounded-full flex items-center justify-center ${cameraOn ? 'bg-slate-700 text-white' : 'bg-amber-500 text-slate-950'}`}>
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
