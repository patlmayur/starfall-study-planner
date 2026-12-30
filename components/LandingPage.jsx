"use client";

import React, { useEffect, useRef, useState } from 'react';
import {
  Sparkles, Brain, BookOpen, Clock, ArrowUpRight,
  BarChart3, MessageSquare, FileText, Zap, Video, LayoutDashboard,
  LogOut, Flame, Trophy
} from 'lucide-react';
import { signOut } from 'firebase/auth';
import { auth } from '../lib/firebase';
import { useAuth } from './AuthProvider';
import RadialOrbitalTimeline from './ui/radial-orbital-timeline';
import './LandingPage.css';

const FOLDER_CARDS = [
  {
    id: 'overview',
    tab: 'overview',
    icon: LayoutDashboard,
    tag: 'Command Center',
    title: 'Academic Dashboard',
    desc: 'Monitor your study velocity, task completion, and predicted exam readiness in one view.',
    highlights: ['Live Velocity Metrics', 'Exam Readiness Forecast', 'One-Click Quick Actions'],
    color: '#818cf8',
    col: -2,
    row: 0,
    mcol: 0,
    mrow: 0
  },
  {
    id: 'planner',
    tab: 'planner',
    icon: Brain,
    tag: 'Smart Scheduling',
    title: 'AI Study Architect',
    desc: 'Build balanced daily study roadmaps tailored to your subjects, hours, and exam dates.',
    highlights: ['Spaced Repetition Plans', 'Daily Hour Caps', 'Subject Balancing'],
    color: '#4f6dff',
    col: -1,
    row: 0,
    mcol: 1,
    mrow: 0
  },
  {
    id: 'analyzer',
    tab: 'analyzer',
    icon: FileText,
    tag: 'Document AI',
    title: 'Material Intelligence',
    desc: 'Extract executive summaries and critical revision points from PDFs and lecture notes.',
    highlights: ['PDF & Note Parsing', 'Key Revision Bullets', 'PDF & Word Export'],
    color: '#10b981',
    col: 0,
    row: 0,
    mcol: 2,
    mrow: 0
  },
  {
    id: 'quiz',
    tab: 'quiz',
    icon: Zap,
    tag: 'Active Recall',
    title: 'Dynamic Quiz Engine',
    desc: 'Test retention with instant AI-generated quizzes and detailed answer explanations.',
    highlights: ['5-Question Adaptive Sets', 'Instant Answer Review', 'Concept Explanations'],
    color: '#f59e0b',
    col: 1,
    row: 0,
    mcol: 0,
    mrow: 1
  },
  {
    id: 'doubts',
    tab: 'doubts',
    icon: MessageSquare,
    tag: '24/7 AI Tutor',
    title: 'Neuro-Chat Tutor',
    desc: 'Ask any study question and get clear, structured explanations in under a second.',
    highlights: ['Sub-Second Replies', 'Code & Concept Breakdown', 'Formatted Study Answers'],
    color: '#38bdf8',
    col: 2,
    row: 0,
    mcol: 1,
    mrow: 1
  },
  {
    id: 'analytics',
    tab: 'analytics',
    icon: BarChart3,
    tag: 'Insights & Forecast',
    title: 'Progress Analytics',
    desc: 'Track study volume, completion curves, and neural score forecasts over time.',
    highlights: ['Completion Velocity Charts', 'Weak-Subject Detection', 'Neural Grade Predictor'],
    color: '#b265e8',
    col: -1.5,
    row: 1,
    mcol: 2,
    mrow: 1
  },
  {
    id: 'notes',
    tab: 'notes',
    icon: BookOpen,
    tag: 'Board-Style Ink',
    title: 'Handwritten Notes',
    desc: 'Generate board-aligned professor-style notes with customizable handwriting fonts.',
    highlights: ['7 Handwriting Fonts', 'SSC / HSC / CBSE / JEE', 'Printable Notebook Layout'],
    color: '#fbbf24',
    col: -0.5,
    row: 1,
    mcol: 0,
    mrow: 2
  },
  {
    id: 'live',
    tab: 'live',
    icon: Video,
    tag: 'Peer Collaboration',
    title: 'Live Study Room',
    desc: 'Host or join private peer-to-peer WebRTC study rooms right inside Starfall.',
    highlights: ['Private Room Codes', 'HD Video & Audio', 'Instant Peer Sync'],
    color: '#f43f5e',
    col: 0.5,
    row: 1,
    mcol: 1,
    mrow: 2
  },
  {
    id: 'timer',
    tab: 'timer',
    icon: Clock,
    tag: 'Focus Sprints',
    title: 'Deep Work Timer',
    desc: 'Run focused Pomodoro sprints and recovery breaks without leaving your study flow.',
    highlights: ['25/5 Pomodoro Cycles', 'Visual Progress Ring', 'Zero-Distraction Mode'],
    color: '#e0649f',
    col: 1.5,
    row: 1,
    mcol: 2,
    mrow: 2
  }
];

const TIMELINE_DATA = [
  {
    id: 1,
    title: 'AI Study Architect',
    date: 'Step 1',
    content: 'Define subjects, deadlines, and daily hours to generate a balanced study schedule.',
    category: 'Planning',
    icon: Brain,
    relatedIds: [2, 3],
    status: 'completed',
    energy: 95
  },
  {
    id: 2,
    title: 'Material & Notes',
    date: 'Step 2',
    content: 'Analyze PDFs and generate board-ready handwritten notes for rapid understanding.',
    category: 'Comprehension',
    icon: BookOpen,
    relatedIds: [1, 3, 4],
    status: 'completed',
    energy: 88
  },
  {
    id: 3,
    title: 'Neuro-Chat & Quiz',
    date: 'Step 3',
    content: 'Resolve doubts immediately and test recall with adaptive multiple-choice quizzes.',
    category: 'Active Recall',
    icon: Zap,
    relatedIds: [2, 4],
    status: 'in-progress',
    energy: 80
  },
  {
    id: 4,
    title: 'Live Study & Focus',
    date: 'Step 4',
    content: 'Run Pomodoro sprints and join peer study rooms with progress analytics tracking.',
    category: 'Mastery',
    icon: Video,
    relatedIds: [1, 3],
    status: 'pending',
    energy: 72
  }
];

const VOICES_ROW = [
  { quote: 'The AI planner organized my entire 14-day exam prep in seconds.', author: 'Aarav · Engineering', color: '#4f6dff' },
  { quote: 'Handwritten notes in Kalam font feel just like topper class notebooks.', author: 'Sneha · HSC Science', color: '#b265e8' },
  { quote: 'Neuro-Chat explains tough C++ and calculus doubts right away.', author: 'Rohan · CS Undergrad', color: '#e0649f' },
  { quote: 'Live study rooms + Pomodoro sprints kept our whole group consistent.', author: 'Meera · NEET Prep', color: '#ff6a4d' }
];

export default function LandingPage({ onLaunch, stats }) {
  const { user } = useAuth();
  const rootRef = useRef(null);
  const canvasRef = useRef(null);
  const folderRef = useRef(null);
  const stageRef = useRef(null);
  const infoRef = useRef(null);

  const [folderOpen, setFolderOpen] = useState(false);
  const [selectedCard, setSelectedCard] = useState(0);
  const [autoCycle, setAutoCycle] = useState(true);

  const handleSignOut = async () => {
    if (!auth) return;
    try {
      await signOut(auth);
    } catch (err) {
      console.error('Sign out failed:', err);
    }
  };

  // Particle Canvas + IntersectionObserver + 3D Tilt Effects
  useEffect(() => {
    const root = rootRef.current;
    const c = canvasRef.current;
    if (!root || !c) return;

    root.classList.add('js');
    const x = c.getContext('2d');
    const S = [...root.querySelectorAll('section[data-s]')];
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const N = window.innerWidth < 700 ? 4000 : 9000;
    const T = Math.PI * 2;
    const P = Array.from({ length: N }, (_, i) => ({
      a: Math.random(),
      b: Math.random(),
      c: Math.random(),
      i: i / N
    }));

    let W = window.innerWidth;
    let H = window.innerHeight;
    let mx = 0;
    let my = 0;
    let pos = 0;
    let wave = null;
    let px = -999;
    let py = -999;
    let last = window.scrollY;
    let burst = 0;
    let start = 0;
    let rafId = 0;

    const dots = ['#4f6dff', '#7b62ff', '#b265e8', '#e0649f', '#ff6a4d'].map((k) => {
      const d = document.createElement('canvas');
      d.width = d.height = 24;
      const g = d.getContext('2d');
      const q = g.createRadialGradient(12, 12, 0, 12, 12, 12);
      q.addColorStop(0, '#fff');
      q.addColorStop(0.18, k);
      q.addColorStop(1, 'transparent');
      g.fillStyle = q;
      g.fillRect(0, 0, 24, 24);
      return d;
    });

    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.target.classList.toggle('on', e.isIntersecting)),
      { threshold: 0.1 }
    );
    S.forEach((el) => io.observe(el));

    const size = () => {
      const d = Math.min(window.devicePixelRatio || 1, 2);
      W = window.innerWidth;
      H = window.innerHeight;
      c.width = W * d;
      c.height = H * d;
      x.setTransform(d, 0, 0, d, 0, 0);
    };
    size();

    const onPointerDown = (e) => {
      if (!still) wave = { x: e.clientX, y: e.clientY, t: performance.now() };
    };
    const onPointerMove = (e) => {
      px = e.clientX;
      py = e.clientY;
      mx = e.clientX / (W || 1) - 0.5;
      my = e.clientY / (H || 1) - 0.5;
    };

    window.addEventListener('resize', size);
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);

    const shapes = [
      (p, t) => {
        const l = (p.b * 28) | 0;
        const g = p.a * T;
        const w =
          Math.sin(g * 5 + t * 1.6 + l * 0.16) * 0.05 +
          Math.sin(g * 9 - t * 2 + l * 0.1) * 0.035 +
          Math.sin(g * 2 + t) * 0.03;
        const r = Math.min(W * 0.47, H * 0.44) * (0.9 + l * 0.007 + w);
        return [
          W / 2 + Math.cos(g) * r,
          H / 2 + Math.sin(g) * r,
          ((1 + Math.sin(g - 0.5 + t * 0.2) * -Math.cos(g)) / 2) * 0.3 + (1 - Math.cos(g - 0.8)) * 0.35
        ];
      },
      (p, t) => {
        const y = 1 - ((p.a + 1 - ((t * 0.09) % 1)) % 1);
        const g = p.b * T + t * 1.3 + y * 7;
        const r = Math.min(W, H) * (0.14 + 0.06 * Math.sin(y * 7 + t)) * Math.sqrt(p.c);
        return [W / 2 + Math.cos(g) * r * 1.4, y * H, (Math.cos(g) + 1) / 2];
      },
      (p, t) => {
        const g = p.a * T + t * 0.15;
        const R = Math.max(W, H) * (0.45 + p.b * 0.3);
        return [W / 2 + Math.cos(g) * R, H / 2 + Math.sin(g) * R * 0.8, p.c];
      },
      (p, t) => {
        const v = ((p.b * 24) | 0) / 24;
        const u = ((p.a * 160) | 0) / 160;
        const y =
          H * (0.74 + v * 0.3) -
          Math.sin(u * Math.PI) * H * 0.09 +
          (Math.sin(u * 14 + t * 1.8 + v * 6) * 26 + Math.sin(u * 31 - t * 2.4 + v * 11) * 10) * (1 - v * 0.5);
        return [u * W, y, u];
      },
      (p, t) => {
        const arm = p.i < 0.5 ? 0 : Math.PI;
        const core = p.c < 0.2;
        const r = core ? p.a * p.a * 0.18 : p.a;
        const g = arm + r * 7 + t * 0.8 + (p.b - 0.5) * (core ? 6 : 0.35);
        const R = Math.min(W * 0.46, H * 0.7);
        return [W / 2 + Math.cos(g) * r * R, H * 0.53 + Math.sin(g) * r * R * 0.28, 1 - r * 0.7];
      },
      (p, t) => {
        const z = (p.a + t * 0.16) % 1;
        const g = p.b * T + t * 0.25;
        const r = Math.min(W, H) * 0.14 + z * z * Math.max(W, H) * 0.7;
        return [W / 2 + Math.cos(g) * r, H / 2 + Math.sin(g) * r, 0.45 + p.c * 0.35];
      }
    ];

    const draw = (ms) => {
      if (S.length < 2) return;
      const t = still ? 0 : ms / 1000;
      const mid = window.scrollY + H / 2;
      let k = 0;
      while (k < S.length - 1 && mid > S[k + 1].offsetTop + S[k + 1].offsetHeight / 2) k++;
      const a = S[k];
      const n = S[k + 1];
      const ca = a.offsetTop + a.offsetHeight / 2;
      const goal = k + (n ? Math.max(0, Math.min(1, (mid - ca) / (n.offsetTop + n.offsetHeight / 2 - ca || 1))) : 0);
      pos = still ? goal : pos + (goal - pos) * 0.08;
      const i = Math.min(Math.floor(pos), S.length - 2);
      const f = pos - i;
      const e = f * f * (3 - 2 * f);

      x.globalCompositeOperation = 'source-over';
      x.globalAlpha = 1;
      x.fillStyle = still ? '#000' : 'rgba(0,0,0,.4)';
      x.fillRect(0, 0, W, H);
      x.globalCompositeOperation = 'lighter';

      start = start || ms;
      const intro = still ? 0 : Math.pow(Math.max(0, 1 - (ms - start) / 3200), 3);
      burst = still ? 0 : burst * 0.9 + Math.abs(window.scrollY - last) * 0.1;
      last = window.scrollY;

      const sA = Number(S[i].dataset.s || 0);
      const sB = Number(S[i + 1].dataset.s || 0);
      const core = sA === 4 ? 1 - f : sB === 4 ? f : 0;
      if (core) {
        const R = Math.min(W, H) * (0.2 + 0.015 * Math.sin(t * 3));
        const q = x.createRadialGradient(W / 2, H * 0.53, 0, W / 2, H * 0.53, R);
        q.addColorStop(0, `rgba(255,225,230,${core * 0.45})`);
        q.addColorStop(0.3, `rgba(255,80,110,${core * 0.16})`);
        q.addColorStop(1, 'transparent');
        x.fillStyle = q;
        x.fillRect(0, 0, W, H);
      }

      for (const p of P) {
        const A = shapes[sA](p, t);
        const B = shapes[sB](p, t);
        const m = Math.sin(f * Math.PI) * 90 + Math.min(burst, 60);
        let X = A[0] + (B[0] - A[0]) * e + Math.cos(p.a * 40 + t) * m * p.c + mx * p.c * 30;
        let Y = A[1] + (B[1] - A[1]) * e + Math.sin(p.b * 40 + t) * m * p.c + my * p.c * 30;
        if (intro) {
          const I = shapes[5](p, t * 4);
          X += (I[0] - X) * intro;
          Y += (I[1] - Y) * intro;
        }
        if (wave) {
          const wx = X - wave.x;
          const wy = Y - wave.y;
          const wd = Math.hypot(wx, wy) || 1;
          const g = ms - wave.t;
          const near = Math.max(0, 1 - Math.abs(wd - g * 0.7) / 90) * Math.max(0, 1 - g / 1500);
          X += (wx / wd) * near * 60;
          Y += (wy / wd) * near * 60;
        }
        const dx = X - px;
        const dy = Y - py;
        const d = Math.hypot(dx, dy);
        if (d < 110 && d > 0) {
          const push = ((110 - d) * 0.5) / d;
          X += dx * push;
          Y += dy * push;
        }
        const z = p.c > 0.985 ? 14 : p.c > 0.9 ? 8 : 4.5;
        x.globalAlpha = 0.35 + 0.55 * Math.abs(Math.sin(p.a * 30 + t * (1 + p.b)));
        x.drawImage(dots[Math.max(0, Math.min(4, ((A[2] + (B[2] - A[2]) * e) * 5) | 0))], X - z / 2, Y - z / 2, z, z);
      }

      if (!still) {
        x.globalAlpha = 1;
        if (px > -999) {
          const q = x.createRadialGradient(px, py, 0, px, py, 180);
          q.addColorStop(0, 'rgba(140,110,255,.16)');
          q.addColorStop(1, 'transparent');
          x.fillStyle = q;
          x.fillRect(px - 180, py - 180, 360, 360);
        }
        const s = (t % 3.5) / 0.9;
        if (s < 1) {
          const nStar = Math.floor(t / 3.5);
          const sx = W * ((nStar * 0.37) % 1);
          const sy = H * ((nStar * 0.23) % 0.5);
          const hx = sx + s * 380;
          const hy = sy + s * 170;
          const q = x.createLinearGradient(hx - 140, hy - 63, hx, hy);
          q.addColorStop(0, 'transparent');
          q.addColorStop(1, `rgba(220,210,255,${1 - s})`);
          x.strokeStyle = q;
          x.lineWidth = 2;
          x.beginPath();
          x.moveTo(hx - 140, hy - 63);
          x.lineTo(hx, hy);
          x.stroke();
        }
      }

      x.globalAlpha = 1;
      if (!still) rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);

    const onScrollStill = () => {
      if (still) rafId = requestAnimationFrame(draw);
    };
    window.addEventListener('scroll', onScrollStill);

    // Pricing 3D tilt & spotlight
    const pricingCards = [...root.querySelectorAll('#pricing .sf-card')];
    const cleanPricing = pricingCards.map((el) => {
      const move = (e) => {
        if (still || e.pointerType !== 'mouse') return;
        const q = el.getBoundingClientRect();
        const u = (e.clientX - q.left) / q.width;
        const v = (e.clientY - q.top) / q.height;
        el.style.setProperty('--ry', `${(u - 0.5) * 18}deg`);
        el.style.setProperty('--rx', `${(0.5 - v) * 14}deg`);
        el.style.setProperty('--gx', `${u * 100}%`);
        el.style.setProperty('--gy', `${v * 100}%`);
      };
      const leave = () => {
        ['--ry', '--rx', '--gx', '--gy'].forEach((k) => el.style.removeProperty(k));
      };
      el.addEventListener('pointermove', move);
      el.addEventListener('pointerleave', leave);

      return () => {
        el.removeEventListener('pointermove', move);
        el.removeEventListener('pointerleave', leave);
      };
    });

    // Escape closes folder
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setFolderOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);

    // Open folder automatically when scrolled into view
    let seen = false;
    const stageObserver = stageRef.current
      ? new IntersectionObserver(
          ([entry]) => {
            if (entry.isIntersecting && !seen) {
              seen = true;
              setFolderOpen(true);
            }
          },
          { threshold: 0.55 }
        )
      : null;
    if (stageObserver && stageRef.current) stageObserver.observe(stageRef.current);

    return () => {
      cancelAnimationFrame(rafId);
      io.disconnect();
      stageObserver?.disconnect();
      window.removeEventListener('resize', size);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('scroll', onScrollStill);
      window.removeEventListener('keydown', onKeyDown);
      cleanPricing.forEach((fn) => fn());
    };
  }, []);

  // Auto-cycle folder cards when open
  useEffect(() => {
    if (!folderOpen || !autoCycle) return;
    const id = setInterval(() => {
      setSelectedCard((prev) => (prev + 1) % FOLDER_CARDS.length);
    }, 3500);

    return () => clearInterval(id);
  }, [folderOpen, autoCycle]);

  // Restart bar fill animation when selectedCard changes
  useEffect(() => {
    const el = infoRef.current;
    if (!el) return;
    el.classList.remove('go');
    void el.offsetWidth;
    if (autoCycle) el.classList.add('go');
  }, [selectedCard, autoCycle]);

  const handleStagePointerMove = (e) => {
    if (e.pointerType !== 'mouse' || !folderRef.current) return;
    const q = e.currentTarget.getBoundingClientRect();
    folderRef.current.style.setProperty('--ry', `${((e.clientX - q.left) / q.width - 0.5) * 14}deg`);
    folderRef.current.style.setProperty('--rx', `${(0.5 - (e.clientY - q.top) / q.height) * 12}deg`);
  };

  const activeFolderCard = FOLDER_CARDS[selectedCard];

  const ActiveIcon = activeFolderCard.icon;

  return (
    <div ref={rootRef} className="sf-landing">
      <canvas ref={canvasRef} className="sf-canvas" aria-hidden="true" />

      {/* Floating Pill Navbar */}
      <nav className="sf-nav">
        <a href="#start" className="font-medium tracking-tight">
          <Sparkles className="w-4 h-4 text-indigo-400" />
          <span>Starfall Study</span>
        </a>

        <div className="sf-nav-links sf-hide-sm">
          <a href="#features">Features</a>
          <a href="#pricing">Pricing</a>
          <a href="#faq">FAQ</a>
        </div>

        <div className="sf-nav-links">
          <span className="sf-hide-sm text-xs text-slate-400 px-2 inline-flex items-center gap-2">
            <Flame className="w-3.5 h-3.5 text-orange-400" /> {stats?.streak ?? 0}d
            <Trophy className="w-3.5 h-3.5 text-amber-400 ml-1" /> {stats?.points ?? 0}
          </span>
          <button
            type="button"
            className="sf-nav-btn sf-nav-cta"
            onClick={() => onLaunch('overview')}
          >
            Workspace <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
          {user && (
            <button
              type="button"
              onClick={handleSignOut}
              title={`Sign out (${user.displayName || user.email || 'Account'})`}
              aria-label="Sign out"
              className="sf-nav-btn"
            >
              <LogOut className="w-4 h-4 text-slate-300" />
            </button>
          )}
        </div>
      </nav>

      <main>
        {/* 0: Particle Ring Hero */}
        <section id="start" data-s="0" className="sf-sec">
          <span className="sf-pill sf-reveal">
            <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
            Starfall Study · Neural Learning OS
          </span>
          <h1 className="sf-h sf-reveal sf-delay-1">Ideas that transform how you learn</h1>
          <p className="sf-p sf-reveal sf-delay-2">
            Adaptive AI study plans, PDF intelligence, handwritten notes, live peer study rooms, and instant tutoring connected inside one workspace.
          </p>
          <div className="sf-btns sf-reveal sf-delay-3">
            <button type="button" className="sf-btn main" onClick={() => onLaunch('overview')}>
              Launch Workspace ↗
            </button>
            <a className="sf-btn" href="#features">
              Explore Features
            </a>
          </div>
        </section>

        {/* 1: Particle Column Results */}
        <section id="results" data-s="1" className="sf-sec">
          <h2 className="sf-h sf-reveal">Results you can measure</h2>
          <div className="sf-cards">
            <button
              type="button"
              onClick={() => onLaunch('planner')}
              className="sf-card sf-reveal text-left cursor-pointer"
            >
              <b className="sf-stat">3×</b>
              <h3>Faster study planning</h3>
              <p>Generate balanced daily roadmaps with spaced repetition in seconds.</p>
            </button>
            <button
              type="button"
              onClick={() => onLaunch('quiz')}
              className="sf-card sf-reveal sf-delay-1 text-left cursor-pointer"
            >
              <b className="sf-stat">98%</b>
              <h3>Stronger recall</h3>
              <p>Combine PDF summaries, handwritten notes, and adaptive AI quizzes.</p>
            </button>
            <button
              type="button"
              onClick={() => onLaunch('doubts')}
              className="sf-card sf-reveal sf-delay-2 text-left cursor-pointer"
            >
              <b className="sf-stat">24/7</b>
              <h3>Instant AI tutor</h3>
              <p>Neuro-Chat answers doubts in under a second whenever you get stuck.</p>
            </button>
          </div>
        </section>

        {/* 2: Interactive 3D Folder (All 9 Modules) */}
        <section id="features" data-s="2" className="sf-sec">
          <h2 className="sf-h sf-reveal">Everything you need, in one folder</h2>
          <p className="sf-p sf-reveal sf-delay-1">Open the folder to explore all 9 Starfall modules—click any card to preview or launch it.</p>
          <div className="sf-stage" ref={stageRef} onPointerMove={handleStagePointerMove}>
            <div
              className={`sf-folder ${folderOpen ? 'open' : ''}`}
              ref={folderRef}
              onClick={() => setFolderOpen((o) => !o)}
            >
              <div className="back" />
              {FOLDER_CARDS.map((card, i) => {
                const Icon = card.icon;
                return (
                  <div
                    key={card.id}
                    tabIndex={0}
                    role="button"
                    aria-label={card.title}
                    className={`sf-print ${selectedCard === i ? 'sel' : ''}`}
                    style={{
                      '--i': i,
                      '--col': card.col,
                      '--row': card.row,
                      '--mcol': card.mcol,
                      '--mrow': card.mrow,
                      '--a': card.color
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      setAutoCycle(false);
                      setFolderOpen(true);
                      setSelectedCard(i);
                    }}
                    onDoubleClick={(e) => {
                      e.stopPropagation();
                      onLaunch(card.tab);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        e.stopPropagation();
                        setAutoCycle(false);
                        setFolderOpen(true);
                        setSelectedCard(i);
                      }
                    }}
                  >
                    <i>
                      <Icon />
                    </i>
                    <b>{card.title}</b>
                  </div>
                );
              })}
              <div className="cover">
                <div className="sf-book-spine" aria-hidden="true" />
                <div className="sf-book-top">
                  <span className="sf-book-code">FILE 01</span>
                  <span className="sf-book-badge">
                    <Sparkles className="w-3 h-3" /> AI OS
                  </span>
                </div>

                <div className="sf-book-emblem" aria-hidden="true">
                  <span className="sf-emblem-ring r1" />
                  <span className="sf-emblem-ring r2" />
                  <div className="sf-emblem-core">
                    <BookOpen className="w-8 h-8 text-cyan-200" />
                    <Sparkles className="w-4 h-4 text-indigo-300 sf-emblem-star" />
                  </div>
                </div>

                <div className="sf-book-title">
                  <strong>STARFALL</strong>
                  <span>ALL 9 MODULES</span>
                </div>

                <div className="sf-book-symbols" aria-hidden="true">
                  <span><Brain className="w-3.5 h-3.5 text-indigo-300" /></span>
                  <span><FileText className="w-3.5 h-3.5 text-emerald-300" /></span>
                  <span><Zap className="w-3.5 h-3.5 text-amber-300" /></span>
                  <span><MessageSquare className="w-3.5 h-3.5 text-sky-300" /></span>
                  <span><Video className="w-3.5 h-3.5 text-rose-300" /></span>
                  <span><Clock className="w-3.5 h-3.5 text-pink-300" /></span>
                </div>

                <div className="sf-book-hint">
                  ✦ Click book to open
                </div>
              </div>
              <div className="clip">
                <span className="sf-clip-gem" aria-hidden="true" />
              </div>
            </div>
          </div>

          <button
            className="sf-toggle"
            type="button"
            aria-expanded={folderOpen}
            onClick={() => setFolderOpen((o) => !o)}
          >
            {folderOpen ? 'Close file' : 'Open file'}
          </button>

          <div ref={infoRef} className="sf-info sf-info-card" style={{ '--a': activeFolderCard.color }} aria-live="polite">
            <div className="sf-info-head">
              <div className="sf-info-icon">
                <ActiveIcon className="w-7 h-7 text-white" />
              </div>
              <div className="text-left min-w-0 flex-1">
                <span className="sf-info-tag">
                  Module {selectedCard + 1} of {FOLDER_CARDS.length} · {activeFolderCard.tag}
                </span>
                <h3>{activeFolderCard.title}</h3>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  aria-label="Previous module"
                  className="sf-step-btn"
                  onClick={() => {
                    setAutoCycle(false);
                    setFolderOpen(true);
                    setSelectedCard((prev) => (prev - 1 + FOLDER_CARDS.length) % FOLDER_CARDS.length);
                  }}
                >
                  ←
                </button>
                <button
                  type="button"
                  aria-label="Next module"
                  className="sf-step-btn"
                  onClick={() => {
                    setAutoCycle(false);
                    setFolderOpen(true);
                    setSelectedCard((prev) => (prev + 1) % FOLDER_CARDS.length);
                  }}
                >
                  →
                </button>
              </div>
            </div>

            <p className="sf-info-desc">{activeFolderCard.desc}</p>

            <div className="sf-info-highlights">
              {activeFolderCard.highlights.map((item) => (
                <span key={item} className="sf-highlight-chip">
                  ✦ {item}
                </span>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 w-full pt-2">
              <div className="flex items-center gap-1.5">
                {FOLDER_CARDS.map((c, idx) => (
                  <button
                    key={c.id}
                    type="button"
                    aria-label={`Select ${c.title}`}
                    onClick={() => {
                      setAutoCycle(false);
                      setFolderOpen(true);
                      setSelectedCard(idx);
                    }}
                    className={`sf-dot ${selectedCard === idx ? 'active' : ''}`}
                    style={{ '--dc': c.color }}
                  />
                ))}
              </div>
              <button
                type="button"
                className="sf-btn main"
                onClick={() => onLaunch(activeFolderCard.tab)}
              >
                Launch {activeFolderCard.title} ↗
              </button>
            </div>
            <span className="sf-bar" />
          </div>
        </section>

        {/* 2d: Student Voices Marquee */}
        <section id="voices" data-s="2" className="sf-sec">
          <h2 className="sf-h sf-reveal">What students say</h2>
          <div className="sf-marquee">
            <div>
              {[...VOICES_ROW, ...VOICES_ROW].map((item, idx) => (
                <figure key={`r1-${idx}`} style={{ '--k': item.color }}>
                  {item.quote}
                  <figcaption>{item.author}</figcaption>
                </figure>
              ))}
            </div>
          </div>
          <div className="sf-marquee rev" aria-hidden="true">
            <div>
              {[...VOICES_ROW, ...VOICES_ROW].map((item, idx) => (
                <figure key={`r2-${idx}`} style={{ '--k': item.color }}>
                  {item.quote}
                  <figcaption>{item.author}</figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>

        {/* 1b: 3D Perspective Cards / Access Tiers */}
        <section id="pricing" data-s="1" className="sf-sec sf-pricing">
          <h2 className="sf-h sf-reveal">Choose how you study</h2>
          <div className="sf-cards">
            <div className="sf-card sf-reveal" style={{ '--k': '#4f6dff', '--s': '14deg' }}>
              <h3>Starter</h3>
              <p>For daily study planning.</p>
              <b className="sf-price">₹0</b>
              <ul>
                <li>AI Study Architect</li>
                <li>Deep Work Pomodoro Timer</li>
                <li>Neuro-Chat Tutor</li>
              </ul>
              <button type="button" className="sf-btn w-full" onClick={() => onLaunch('overview')}>
                Open Dashboard
              </button>
            </div>

            <div className="sf-card pop sf-reveal sf-delay-1" style={{ '--k': '#b265e8', '--s': '0deg' }}>
              <em className="sf-badge">Full Toolkit</em>
              <h3>Scholar</h3>
              <p>All AI tools connected.</p>
              <b className="sf-price">All-in-1</b>
              <ul>
                <li>Material PDF Intelligence</li>
                <li>Handwritten Board Notes</li>
                <li>Adaptive Quiz Engine</li>
                <li>Neural Score Predictor</li>
              </ul>
              <button type="button" className="sf-btn main w-full" onClick={() => onLaunch('planner')}>
                Launch AI Planner
              </button>
            </div>

            <div className="sf-card sf-reveal sf-delay-2" style={{ '--k': '#ff6a4d', '--s': '-14deg' }}>
              <h3>Cohort</h3>
              <p>For study groups & peers.</p>
              <b className="sf-price">Live</b>
              <ul>
                <li>Private WebRTC Video Rooms</li>
                <li>Shared Room Codes</li>
                <li>Live Skill Sessions</li>
              </ul>
              <button type="button" className="sf-btn w-full" onClick={() => onLaunch('live')}>
                Open Live Room
              </button>
            </div>
          </div>
        </section>

        {/* 2e: FAQ */}
        <section id="faq" data-s="2" className="sf-sec">
          <h2 className="sf-h sf-reveal">Questions</h2>
          <div className="sf-faq">
            <details>
              <summary>How do I generate a personalized study plan?</summary>
              <p>Open the AI Study Architect, enter your subjects, start date, total days, and daily hour limit—Starfall builds a balanced schedule with spaced repetition.</p>
            </details>
            <details>
              <summary>Can I generate board-style handwritten notes?</summary>
              <p>Yes. Select Handwritten Notes in the Live Studio or workspace, pick your board (SSC, HSC, CBSE, ICSE, University, JEE/NEET), font style, and topic.</p>
            </details>
            <details>
              <summary>How do Live Study Rooms work?</summary>
              <p>Sign in with your account, create a private study room to get a room code, and share it with a study partner to start a peer-to-peer video session.</p>
            </details>
          </div>
        </section>

        {/* 3: Split Growth Section */}
        <section id="growth" data-s="3" className="sf-sec sf-split">
          <div>
            <h2 className="sf-h sf-reveal">Everything turns around one thing: your mastery</h2>
            <aside className="sf-reveal sf-delay-1">
              <p className="sf-p">
                Syllabi, lecture PDFs, quizzes, focus sprints, and analytics—turned into one clear next step for every study session.
              </p>
              <div className="sf-btns">
                <button type="button" className="sf-btn main" onClick={() => onLaunch('planner')}>
                  Build Study Plan ↗
                </button>
                <button type="button" className="sf-btn" onClick={() => onLaunch('analytics')}>
                  View Analytics
                </button>
              </div>
            </aside>
          </div>
        </section>

        {/* 4: Particle Galaxy Ecosystem */}
        <section id="ecosystem" data-s="4" className="sf-sec sf-galaxy">
          <div>
            <span className="sf-pill sf-reveal">Our Ecosystem</span>
            <h2 className="sf-h sf-reveal sf-delay-1" style={{ margin: '20px auto 0' }}>
              A world of study tools, already moving
            </h2>
          </div>

          <div className="w-full max-w-4xl flex justify-center z-10">
            <RadialOrbitalTimeline timelineData={TIMELINE_DATA} />
          </div>

          <p className="sf-p sf-reveal sf-delay-2">
            More than one tool: your learning goal sits at the centre, with planners, notes, quizzes, and live rooms orbiting around it.
          </p>
        </section>

        {/* 5: Tunnel CTA */}
        <section id="next" data-s="5" className="sf-sec">
          <h2 className="sf-h sf-reveal">Step inside Starfall</h2>
          <div className="sf-btns sf-reveal sf-delay-1">
            <button type="button" className="sf-btn main" onClick={() => onLaunch('overview')}>
              Open Full Workspace ↗
            </button>
            <a className="sf-btn" href="#start">
              Back to top ↑
            </a>
          </div>
        </section>
      </main>

      <footer className="sf-footer">
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <span>© 2026 Starfall Study Planner. All tools connected.</span>
          <div className="flex flex-wrap justify-center gap-4">
            {FOLDER_CARDS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => onLaunch(t.id)}
                className="text-slate-400 hover:text-white transition-colors cursor-pointer bg-transparent border-0 p-0 text-xs"
              >
                {t.title}
              </button>
            ))}
          </div>
        </div>
      </footer>
    </div>
  );
}
