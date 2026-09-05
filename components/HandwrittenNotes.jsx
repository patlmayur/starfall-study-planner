"use client";

import React, { useState, useEffect, useContext } from 'react';
import { ThemeContext } from './ThemeContext';
import {
  Sparkles, PenLine, Trash2, ChevronDown, ChevronUp,
  Loader2, AlertCircle, Printer, BookOpen, GraduationCap,
  FileText, Zap, X, Search, Check, Copy, Sliders, Type,
  BookmarkCheck, Award, HelpCircle, Lightbulb, Compass,
  Eye, Activity, Layers, ArrowRight, RefreshCw, Send, MessageCircle
} from 'lucide-react';

// ─────────────────────────────────────────────────────────────────
// Educational Boards & Standards (SSC, HSC, CBSE, ICSE, University, etc.)
// ─────────────────────────────────────────────────────────────────
const BOARDS = [
  { id: 'ssc_10', name: 'SSC (Class 10)', category: 'School Boards', desc: 'State Board 10th (Balbharati / All State SSC)', icon: '🏫', badge: 'SSC' },
  { id: 'hsc_12_sci', name: 'HSC (Class 12 - Science)', category: 'School Boards', desc: '12th Board Science (PCB / PCM / Balbharati)', icon: '🔬', badge: 'HSC Science' },
  { id: 'hsc_12_com', name: 'HSC (Class 12 - Commerce)', category: 'School Boards', desc: '12th Board Commerce (BK, SP, OCM, Eco)', icon: '📈', badge: 'HSC Commerce' },
  { id: 'hsc_12_arts', name: 'HSC (Class 12 - Arts)', category: 'School Boards', desc: '12th Board Arts & Humanities', icon: '🎨', badge: 'HSC Arts' },
  { id: 'cbse_10', name: 'CBSE (Class 10)', category: 'CBSE / NCERT', desc: 'CBSE Class 10 Board (NCERT Pattern)', icon: '📘', badge: 'CBSE 10' },
  { id: 'cbse_12', name: 'CBSE (Class 12)', category: 'CBSE / NCERT', desc: 'CBSE Class 12 Board (NCERT Science/Comm/Arts)', icon: '📚', badge: 'CBSE 12' },
  { id: 'icse_10', name: 'ICSE (Class 10)', category: 'CISCE', desc: 'ICSE Class 10 Board Exam', icon: '🏛️', badge: 'ICSE 10' },
  { id: 'isc_12', name: 'ISC (Class 12)', category: 'CISCE', desc: 'ISC Class 12 Board Exam', icon: '📜', badge: 'ISC 12' },
  { id: 'state_other', name: 'State Board (Other States)', category: 'School Boards', desc: 'UP, Bihar, Karnataka, MP, TN, Gujarat Boards', icon: '🗺️', badge: 'State Board' },
  { id: 'univ_engg', name: 'Engineering (B.Tech / B.E. / Diploma)', category: 'University / Degree', desc: 'SPPU, Mumbai Univ, VTU, Anna Univ, RTU, etc.', icon: '⚙️', badge: 'Engineering' },
  { id: 'univ_med', name: 'Medical / MBBS / Allied', category: 'University / Degree', desc: 'MBBS, BDS, BAMS, BHMS, Pharmacy, Nursing', icon: '🏥', badge: 'Medical' },
  { id: 'univ_comm', name: 'Commerce & CA / CS / CMA', category: 'University / Degree', desc: 'B.Com, BBA, CA Foundation/Inter, MBA', icon: '🧾', badge: 'Commerce / CA' },
  { id: 'univ_cs_sci', name: 'Computer Science / IT / BSc / BCA', category: 'University / Degree', desc: 'BSc IT, BCA, MCA, Software Engineering', icon: '💻', badge: 'CS / IT' },
  { id: 'univ_law_arts', name: 'Law / LLB / Humanities', category: 'University / Degree', desc: 'LLB, BA, Civil Services Foundation', icon: '⚖️', badge: 'Law / Arts' },
  { id: 'competitive_jee_neet', name: 'Competitive (JEE / NEET / MHT-CET)', category: 'Competitive Exams', desc: 'IIT-JEE, NEET-UG, MHT-CET, State Entrance', icon: '🎯', badge: 'JEE / NEET' },
  { id: 'competitive_govt', name: 'Govt / Civil Exams (UPSC / MPSC / SSC)', category: 'Competitive Exams', desc: 'UPSC, MPSC, SSC CGL, Banking Exams', icon: '🎖️', badge: 'Govt / Civil' },
  { id: 'custom_board', name: 'Other / Custom Board', category: 'Custom', desc: 'Specify your own custom board or university', icon: '✏️', badge: 'Custom' },
];

// ─────────────────────────────────────────────────────────────────
// Font Styles Available
// ─────────────────────────────────────────────────────────────────
const FONT_STYLES = [
  { id: 'caveat', name: 'Caveat', family: "'Caveat', cursive", desc: 'Natural flowing cursive handwriting', preview: 'Handwritten notes with natural cursive flow' },
  { id: 'kalam', name: 'Kalam', family: "'Kalam', cursive", desc: 'Authentic Indian board topper script', preview: 'Perfect for SSC, HSC & CBSE neat notebook style' },
  { id: 'patrick', name: 'Patrick Hand', family: "'Patrick Hand', cursive", desc: 'Neat, ultra-readable school print', preview: 'Clean, legible student classroom handwriting' },
  { id: 'indie', name: 'Indie Flower', family: "'Indie Flower', cursive", desc: 'Friendly, bubbly & aesthetic script', preview: 'Relaxed, creative study revision notes' },
  { id: 'architect', name: 'Architects Daughter', family: "'Architects Daughter', cursive", desc: 'Sharp technical architectural hand', preview: 'Formulas, equations & crisp technical style' },
  { id: 'shadows', name: 'Shadows Into Light', family: "'Shadows Into Light', cursive", desc: 'Fast, sharp personal notebook handwriting', preview: 'Quick recall points and high-speed notes' },
  { id: 'inter', name: 'Inter Clean', family: "'Inter', sans-serif", desc: 'Modern high-clarity textbook print', preview: 'Structured, distraction-free modern typography' },
];

// ─────────────────────────────────────────────────────────────────
// Font Sizes Available
// ─────────────────────────────────────────────────────────────────
const FONT_SIZES = [
  { id: 'compact', label: 'Compact', size: '15px', lineHeight: '28px', desc: 'Best for long notes & dense pages' },
  { id: 'standard', label: 'Standard', size: '18px', lineHeight: '32px', desc: 'Classic notebook ruled-page size' },
  { id: 'large', label: 'Large', size: '21px', lineHeight: '36px', desc: 'Comfortable reading & high legibility' },
  { id: 'xlarge', label: 'Extra Large', size: '25px', lineHeight: '42px', desc: 'Big text for board revision & presentations' },
];

// ─────────────────────────────────────────────────────────────────
// Education fields with icons
// ─────────────────────────────────────────────────────────────────
const EDUCATION_FIELDS = [
  { id: 'physics', label: 'Physics / Physical Sci', icon: '⚡', color: '#3b82f6' },
  { id: 'chemistry', label: 'Chemistry (Org/Inorg)', icon: '🧪', color: '#ec4899' },
  { id: 'biology', label: 'Biology / Zoology / Botany', icon: '🧬', color: '#10b981' },
  { id: 'mathematics', label: 'Mathematics / Statistics', icon: '➗', color: '#f59e0b' },
  { id: 'engineering', label: 'Engineering (Core/IT)', icon: '⚙️', color: '#0ea5e9' },
  { id: 'medical', label: 'Medical / Anatomy / Pharma', icon: '🏥', color: '#ef4444' },
  { id: 'commerce', label: 'Accountancy / BK / Commerce', icon: '📈', color: '#14b8a6' },
  { id: 'economics', label: 'Economics', icon: '📊', color: '#8b5cf6' },
  { id: 'cs', label: 'Computer Sci / Programming', icon: '💻', color: '#06b6d4' },
  { id: 'history', label: 'History / Social Studies', icon: '📜', color: '#a78bfa' },
  { id: 'geography', label: 'Geography / Environmental', icon: '🌍', color: '#22c55e' },
  { id: 'law', label: 'Law / Civics / Constitution', icon: '⚖️', color: '#6366f1' },
  { id: 'english', label: 'English & Literature', icon: '📖', color: '#fb7185' },
  { id: 'custom', label: 'Other / Custom Field', icon: '✏️', color: '#94a3b8' },
];

const NOTE_STYLES = [
  {
    id: 'indepth',
    label: '🏆 In-Depth Masterclass (ChatGPT/Google Caliber)',
    desc: 'Exhaustive notes with Theory, Derivations, PYQs & Board Marking Scheme',
    detail: 'Full textbook deep-dive: Clear definitions, rigorous theory, step-by-step solved numericals, diagram blueprints, examiner keywords, common pitfalls, and previous board exam questions.',
  },
  {
    id: 'detailed',
    label: '📚 Detailed Textbook Notes',
    desc: 'Balanced theory, concepts & solved examples',
    detail: 'Comprehensive chapter notes with key concepts, boxed formulas, core explanations, and review questions.',
  },
  {
    id: 'short',
    label: '⚡ High-Yield Short Notes',
    desc: 'Bullet points, definitions & formulas only',
    detail: 'Concise bullet points for quick recap. Essential laws, definitions, formulas, and high-frequency exam points.',
  },
  {
    id: 'revision',
    label: '🔁 One-Page Board Revision Sheet',
    desc: 'Ultra-condensed exam night summary',
    detail: 'Crucial formulas, mnemonics, dates, and examiner alert points designed to fit on a single page before entering the exam.',
  },
];

// ─────────────────────────────────────────────
// Print helper with custom font & size
// ─────────────────────────────────────────────
function handlePrint(note) {
  const fontObj = FONT_STYLES.find(f => f.id === note.fontStyle) || FONT_STYLES[0];
  const sizeObj = FONT_SIZES.find(s => s.id === note.fontSize) || FONT_SIZES[1];

  const win = window.open('', '_blank');
  win.document.write(`
    <!DOCTYPE html>
    <html><head>
      <title>${note.title} - ${note.boardName || 'Handwritten Notes'}</title>
      <link rel="preconnect" href="https://fonts.googleapis.com">
      <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
      <link href="https://fonts.googleapis.com/css2?family=Architects+Daughter&family=Caveat:wght@400;600;700&family=Indie+Flower&family=Inter:wght@400;500;600;700&family=Kalam:wght@400;700&family=Patrick+Hand&family=Shadows+Into+Light&display=swap" rel="stylesheet">
      <style>
        * { box-sizing: border-box; }
        body {
          background: #fef9c3;
          font-family: ${fontObj.family};
          font-size: ${sizeObj.size};
          line-height: ${sizeObj.lineHeight};
          margin: 0;
          padding: 2.5rem 3.5rem;
          background-image: repeating-linear-gradient(
            transparent, transparent calc(${sizeObj.lineHeight} - 1px),
            rgba(180,150,80,0.25) calc(${sizeObj.lineHeight} - 1px), rgba(180,150,80,0.25) ${sizeObj.lineHeight}
          );
          background-position: 0 24px;
        }
        .wrapper { border-left: 3px solid rgba(220,80,80,0.38); padding-left: 2rem; }
        .badge { font-size:0.75rem; background:#fbbf24; color:#1c1917; border-radius:999px; padding:3px 12px; display:inline-block; margin-bottom:0.5rem; font-family: Arial, sans-serif; font-weight: bold; letter-spacing: 0.08em; text-transform: uppercase; }
        .board-badge { font-size:0.75rem; background:#3b82f6; color:#ffffff; border-radius:999px; padding:3px 12px; display:inline-block; margin-bottom:0.5rem; margin-right: 0.5rem; font-family: Arial, sans-serif; font-weight: bold; letter-spacing: 0.08em; }
        h1 { font-size: 2.2rem; color: #1c1917; border-bottom: 2px solid #fbbf24; padding-bottom: 0.5rem; margin-top: 0.5rem; font-family: ${fontObj.family}; }
        h2 { color: #1d4ed8; font-size: 1.55rem; text-decoration: underline; margin-top: 1.2rem; font-family: ${fontObj.family}; }
        h3 { color: #b45309; font-size: 1.3rem; margin-top: 0.9rem; font-family: ${fontObj.family}; }
        strong { color: #dc2626; }
        p { margin: 0.35rem 0; }
        ul, ol { padding-left: 1.6rem; margin: 0.3rem 0; }
        li { margin: 0.25rem 0; }
        table { border-collapse: collapse; width: 100%; margin: 10px 0; font-family: ${fontObj.family}; }
        th, td { border: 1px solid rgba(180,150,80,0.4); padding: 6px 10px; text-align: left; }
        th { background: rgba(251,191,36,0.3); font-weight: bold; }
        @media print {
          @page { margin: 1cm; size: A4; }
          body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        }
      </style>
    </head><body>
      <div class="wrapper">
        <span class="board-badge">🎓 ${note.boardName || 'General Board'}</span>
        <span class="badge">${note.field} › ${note.subject}</span>
        <h1>${note.title}</h1>
        <div>${note.htmlContent}</div>
      </div>
    </body></html>
  `);
  win.document.close();
  win.print();
}

// ─────────────────────────────────────────────
// Note Card – paper-like rendering with dynamic font & size
// ─────────────────────────────────────────────
const NoteCard = ({ note, onDelete, onUpdateNote, isDark }) => {
  const [expanded, setExpanded] = useState(true);
  const [copied, setCopied] = useState(false);
  const [currentFont, setCurrentFont] = useState(note.fontStyle || 'caveat');
  const [currentSize, setCurrentSize] = useState(note.fontSize || 'standard');
  const [showFontMenu, setShowFontMenu] = useState(false);

  const fontObj = FONT_STYLES.find(f => f.id === currentFont) || FONT_STYLES[0];
  const sizeObj = FONT_SIZES.find(s => s.id === currentSize) || FONT_SIZES[1];

  const changeFont = (newFontId) => {
    setCurrentFont(newFontId);
    onUpdateNote(note.id, { fontStyle: newFontId });
    setShowFontMenu(false);
  };

  const changeSize = (newSizeId) => {
    setCurrentSize(newSizeId);
    onUpdateNote(note.id, { fontSize: newSizeId });
  };

  const stepSize = (direction) => {
    const idx = FONT_SIZES.findIndex(s => s.id === currentSize);
    if (direction === 'up' && idx < FONT_SIZES.length - 1) {
      changeSize(FONT_SIZES[idx + 1].id);
    } else if (direction === 'down' && idx > 0) {
      changeSize(FONT_SIZES[idx - 1].id);
    }
  };

  const [visualContent, setVisualContent] = useState(note.visualExplainer || null);
  const [isExplaining, setIsExplaining] = useState(false);
  const [explainOpen, setExplainOpen] = useState(false);
  const [explainError, setExplainError] = useState(null);
  const [doubtQuestion, setDoubtQuestion] = useState('');
  const [doubtAnswer, setDoubtAnswer] = useState('');
  const [isAskingDoubt, setIsAskingDoubt] = useState(false);

  useEffect(() => {
    if (note.visualExplainer) {
      setVisualContent(note.visualExplainer);
    }
  }, [note.visualExplainer]);

  const handleGenerateVisualExplainer = async (forceRegenerate = false) => {
    if (visualContent && !forceRegenerate) {
      setExplainOpen(!explainOpen);
      return;
    }

    setIsExplaining(true);
    setExplainError(null);
    setExplainOpen(true);

    const explainerPrompt = `You are the world's most intuitive, crystal-clear science & academic communicator (like 3Blue1Brown, Richard Feynman, and Khan Academy).
A student read the notes for "${note.title}" (${note.boardName} - ${note.field} ${note.subject ? ' - ' + note.subject : ''}) but DID NOT UNDERSTAND IT.

YOUR MISSION:
Demystify and explain "${note.title}" using CONCRETE REAL-LIFE SCENARIOS, A RICH VISUAL GRAPH (INLINE SVG), AN ILLUSTRATED CONCEPT SCHEMATIC (INLINE SVG), and RELATABLE EVERYDAY EXAMPLES so that ANY student can instantly say "Aha! Now I truly understand!"

GENERATE RAW HTML WITH THESE 6 DISTINCT, VISUALLY STUNNING SECTIONS (Output ONLY clean raw HTML with inline styling, NO markdown fences):

1. <div style="background:rgba(59,130,246,0.08);border-left:4px solid #3b82f6;border-radius:12px;padding:16px;margin:14px 0;">
   <h3 style="color:#1d4ed8;margin:0 0 8px 0;font-size:1.25rem;">👶 1. Explain Like I'm 10 (Zero-Jargon Intuition)</h3>
   <p style="margin:0;line-height:1.6;font-size:1rem;color:#1e293b;">[Explain the core principle in 2-3 friendly, human sentences without technical jargon. What does it actually mean in simple terms?]</p>
</div>

2. <div style="background:rgba(16,185,129,0.08);border-left:4px solid #10b981;border-radius:12px;padding:16px;margin:14px 0;">
   <h3 style="color:#047857;margin:0 0 8px 0;font-size:1.25rem;">🌍 2. Concrete Everyday Life Scenarios & Stories</h3>
   <div style="margin-bottom:12px;">
     <strong style="color:#065f46;font-size:1.05rem;">🚗 Scenario A (Everyday Life Situation):</strong>
     <p style="margin:4px 0 0 0;line-height:1.6;">[Walk through a vivid scenario like driving a bike, boiling tea, pouring water, tossing a coin, mobile battery, or social media algorithm. Explain step-by-step what happens and why.]</p>
   </div>
   <div>
     <strong style="color:#065f46;font-size:1.05rem;">🏏 Scenario B (Action & Real-World Impact):</strong>
     <p style="margin:4px 0 0 0;line-height:1.6;">[A second scenario showing cause and effect in action with recognizable objects or daily choices.]</p>
   </div>
</div>

3. <div style="background:#0f172a;border:1px solid #334155;border-radius:16px;padding:20px;margin:16px 0;color:#f8fafc;box-shadow:0 10px 30px rgba(0,0,0,0.25);">
   <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px;flex-wrap:wrap;gap:8px;">
     <h3 style="color:#38bdf8;margin:0;font-size:1.25rem;">📊 3. Visual Concept Graph (Axes, Curves & Insights)</h3>
     <span style="font-size:0.75rem;background:#0369a1;color:#fff;padding:3px 10px;border-radius:999px;font-family:sans-serif;font-weight:bold;">Interactive Vector SVG</span>
   </div>
   <p style="color:#94a3b8;font-size:0.88rem;margin:0 0 12px 0;">See how variables behave and change visually:</p>
   
   [GENERATE A FULL, CLEAN, RESPONSIVE INLINE SVG GRAPH:
    <svg viewBox="0 0 520 280" style="width:100%;max-width:520px;display:block;margin:0 auto;background:#1e293b;border-radius:10px;" xmlns="http://www.w3.org/2000/svg">
      - Axes with arrowheads (X and Y with axis titles and units)
      - Subtle grid lines (stroke="#334155" stroke-dasharray="3,3")
      - Plotted curve(s) with smooth path (stroke="#38bdf8" or "#f59e0b", stroke-width="3")
      - Marked key points (circles with fill="#ec4899", r="5" and text callouts like "Peak", "Threshold", "Equilibrium")
      - Clean legend (rectangles/dots with text)
    </svg>
   ]
   
   <div style="background:rgba(56,189,248,0.1);border-radius:8px;padding:10px 14px;margin-top:12px;border:1px solid rgba(56,189,248,0.25);">
     <strong style="color:#38bdf8;font-size:0.88rem;">👁️ What this graph tells your brain:</strong>
     <p style="margin:4px 0 0 0;font-size:0.85rem;color:#cbd5e1;line-height:1.5;">[1-2 sentences explaining what the curve slope, peak, or direction means in real life]</p>
   </div>
</div>

4. <div style="background:rgba(245,158,11,0.08);border-left:4px solid #f59e0b;border-radius:12px;padding:16px;margin:14px 0;">
   <h3 style="color:#b45309;margin:0 0 8px 0;font-size:1.25rem;">🖼️ 4. Visual Concept Flow & Schematic Diagram</h3>
   <p style="margin:0 0 10px 0;line-height:1.6;">A visual walkthrough of the mechanism:</p>
   
   [GENERATE AN INLINE SVG SCHEMATIC OR ILLUSTRATED STEP-BY-STEP DIAGRAM:
    <svg viewBox="0 0 520 180" style="width:100%;max-width:520px;display:block;margin:0 auto;background:#1e293b;border-radius:10px;" xmlns="http://www.w3.org/2000/svg">
      - 3 or 4 connected boxes / circles showing Input -> Core Mechanism -> Real-World Output
      - Arrows connecting them (stroke="#f59e0b" stroke-width="2")
      - Clear labels and icons or symbols
    </svg>
   ]
</div>

5. <div style="background:rgba(139,92,246,0.08);border-left:4px solid #8b5cf6;border-radius:12px;padding:16px;margin:14px 0;">
   <h3 style="color:#6d28d9;margin:0 0 8px 0;font-size:1.25rem;">🧪 5. Interactive "What If?" Scenario Explorer</h3>
   <ul style="margin:0;padding-left:20px;line-height:1.6;">
     <li style="margin:6px 0;"><strong>What if you DOUBLE variable X?</strong> ➔ [Direct physical effect and what you observe in reality]</li>
     <li style="margin:6px 0;"><strong>What if variable Y goes to ZERO?</strong> ➔ [What breaks or stops working in the real world]</li>
     <li style="margin:6px 0;"><strong>Extreme Limit:</strong> ➔ [What happens at infinite or zero scale]</li>
   </ul>
</div>

6. <div style="background:rgba(236,72,153,0.08);border-left:4px solid #ec4899;border-radius:12px;padding:16px;margin:14px 0;">
   <h3 style="color:#be185d;margin:0 0 8px 0;font-size:1.25rem;">🚀 6. Where Is This Used In Real Life? (Industry & Modern Tech)</h3>
   <p style="margin:0;line-height:1.6;">[Real examples of how SpaceX, Tesla, doctors in MRI scans, smartphone chip designers, or financial banks use this exact principle to solve multi-million dollar problems.]</p>
</div>

7. <div style="background:linear-gradient(135deg, rgba(251,191,36,0.2), rgba(245,158,11,0.1));border:2px dashed #f59e0b;border-radius:12px;padding:14px 18px;margin:14px 0;text-align:center;">
   <span style="font-size:1.5rem;">💡</span>
   <strong style="display:block;color:#92400e;font-size:1.1rem;margin-top:4px;">The 1-Line Golden Analogy</strong>
   <p style="margin:6px 0 0 0;font-size:1rem;color:#78350f;font-style:italic;">[One unforgettable analogy that completely cements this concept in memory]</p>
</div>

CRITICAL FORMATTING:
- Use clear SVG tags that render properly in HTML.
- Output ONLY clean raw HTML without markdown code blocks.`;

    try {
      const res = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'explainVisually', prompt: explainerPrompt }),
      });

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.message || errData.error || `HTTP ${res.status}`);
      }

      const data = await res.json();
      const htmlResult = data.resultHTML || data.notesHTML || '<p>Could not generate visual explanation.</p>';

      setVisualContent(htmlResult);
      onUpdateNote(note.id, { visualExplainer: htmlResult });
    } catch (err) {
      console.error("Visual explainer generation error:", err);
      setExplainError(err.message || 'Failed to generate visual explanation. Please try again.');
    } finally {
      setIsExplaining(false);
    }
  };

  const handleAskDoubt = async (e) => {
    if (e) e.preventDefault();
    if (!doubtQuestion.trim()) return;

    setIsAskingDoubt(true);
    const doubtPrompt = `A student studying "${note.title}" (${note.boardName} - ${note.field}) has this specific doubt:
"${doubtQuestion.trim()}".

Please explain the answer simply and intuitively using:
1. A direct, clear 1-sentence answer (No jargon).
2. A concrete everyday life analogy (like cars, cooking, mobile phones, cricket, or games).
3. "Why this happens" step-by-step logic.
Output ONLY clean raw HTML with inline styling.`;

    try {
      const res = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'explainVisually', prompt: doubtPrompt }),
      });
      if (res.ok) {
        const data = await res.json();
        const ansHtml = data.resultHTML || data.notesHTML || '<p>Unable to answer doubt.</p>';
        setDoubtAnswer(ansHtml);
      }
    } catch (err) {
      console.error("Doubt solver error:", err);
    } finally {
      setIsAskingDoubt(false);
    }
  };

  const handleCopyText = async () => {
    try {
      // Clean HTML to text for clipboard
      const tempDiv = document.createElement('div');
      tempDiv.innerHTML = note.htmlContent;
      const text = `${note.title}\nBoard: ${note.boardName}\nField: ${note.field} - ${note.subject}\n\n${tempDiv.innerText}`;
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch (err) {
      console.error("Copy failed", err);
    }
  };

  return (
    <div className="relative group animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Stacked paper shadow effect */}
      <div
        className="absolute inset-0 translate-x-2 translate-y-2 rounded-2xl opacity-30"
        style={{ background: isDark ? '#a16207' : '#fbbf24', filter: 'blur(4px)' }}
      />
      <div
        className="absolute inset-0 translate-x-1 translate-y-1 rounded-2xl opacity-40"
        style={{ background: isDark ? '#92400e' : '#fef08a' }}
      />

      {/* Main paper */}
      <div
        className="relative rounded-2xl overflow-hidden shadow-2xl transition-all"
        style={{
          border: isDark ? '1px solid rgba(180,130,20,0.35)' : '1px solid rgba(180,150,80,0.5)',
          background: isDark
            ? 'linear-gradient(170deg, #1e1b08 0%, #191700 100%)'
            : 'linear-gradient(170deg, #fefce8 0%, #fef9c3 50%, #fefce8 100%)',
        }}
      >
        {/* Ruled lines overlay that adjusts dynamically to font line height */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            backgroundImage: isDark
              ? `repeating-linear-gradient(transparent, transparent calc(${sizeObj.lineHeight} - 1px), rgba(120,100,30,0.16) calc(${sizeObj.lineHeight} - 1px), rgba(120,100,30,0.16) ${sizeObj.lineHeight})`
              : `repeating-linear-gradient(transparent, transparent calc(${sizeObj.lineHeight} - 1px), rgba(160,130,60,0.16) calc(${sizeObj.lineHeight} - 1px), rgba(160,130,60,0.16) ${sizeObj.lineHeight})`,
            backgroundPosition: '0 62px',
          }}
        />

        {/* Red notebook margin */}
        <div
          className="absolute top-0 bottom-0 pointer-events-none"
          style={{ left: '72px', width: '1.5px', background: isDark ? 'rgba(220,60,60,0.28)' : 'rgba(220,60,60,0.35)' }}
        />

        {/* Spiral binding holes */}
        <div className="absolute top-0 bottom-0 left-0 flex flex-col justify-start pt-8 gap-[32px] pointer-events-none" style={{ paddingLeft: '14px' }}>
          {Array.from({ length: 24 }).map((_, i) => (
            <div
              key={i}
              className="w-[18px] h-[18px] rounded-full border-[1.5px] transition-colors"
              style={{
                borderColor: isDark ? 'rgba(120,100,30,0.4)' : 'rgba(160,130,60,0.35)',
                background: isDark ? '#191700' : '#fef9c3',
              }}
            />
          ))}
        </div>

        {/* ── Header Toolbar ── */}
        <div
          className="relative pl-[88px] pr-5 pt-5 pb-4 flex flex-col sm:flex-row sm:items-start justify-between gap-4"
          style={{
            borderBottom: isDark ? '1px solid rgba(120,100,30,0.3)' : '1px solid rgba(160,130,60,0.25)',
            background: isDark
              ? 'linear-gradient(90deg, rgba(40,35,0,0.8) 0%, transparent 100%)'
              : 'linear-gradient(90deg, rgba(254,240,138,0.6) 0%, transparent 100%)',
          }}
        >
          <div>
            {/* Board + Field + Style badges */}
            <div className="flex flex-wrap items-center gap-2 mb-2">
              {/* Board Badge */}
              <span
                className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider px-3 py-1 rounded-full shadow-sm"
                style={{
                  background: isDark ? 'rgba(59,130,246,0.2)' : 'rgba(59,130,246,0.15)',
                  color: isDark ? '#93c5fd' : '#1d4ed8',
                  border: isDark ? '1px solid rgba(59,130,246,0.4)' : '1px solid rgba(59,130,246,0.3)',
                  fontFamily: 'Inter, sans-serif',
                }}
              >
                🎓 {note.boardName || 'All Boards'}
              </span>

              {/* Field Badge */}
              <span
                className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider px-3 py-1 rounded-full"
                style={{
                  background: isDark ? 'rgba(245,158,11,0.18)' : 'rgba(245,158,11,0.2)',
                  color: isDark ? '#fde68a' : '#92400e',
                  border: '1px solid rgba(245,158,11,0.3)',
                  fontFamily: 'Inter, sans-serif',
                }}
              >
                📚 {note.field} {note.subject ? `› ${note.subject}` : ''}
              </span>

              {/* Note Style Badge */}
              <span
                className="text-[10px] font-bold uppercase tracking-widest px-2.5 py-0.5 rounded-full"
                style={{
                  background: note.style === 'indepth' ? '#dcfce7' : note.style === 'short' ? '#fef3c7' : note.style === 'revision' ? '#ede9fe' : '#dbeafe',
                  color: note.style === 'indepth' ? '#15803d' : note.style === 'short' ? '#b45309' : note.style === 'revision' ? '#7c3aed' : '#1d4ed8',
                  fontFamily: 'Inter, sans-serif',
                }}
              >
                {note.style === 'indepth' ? '🏆 In-Depth Masterclass' : note.style === 'short' ? '⚡ Short Notes' : note.style === 'revision' ? '🔁 Revision' : '📚 Detailed'}
              </span>
            </div>

            {/* Note Title */}
            <h2
              style={{
                fontFamily: fontObj.family,
                fontSize: '1.85rem',
                fontWeight: 700,
                color: isDark ? '#fde68a' : '#1c1917',
                lineHeight: 1.25,
              }}
            >
              {note.title}
            </h2>
          </div>

          {/* Interactive Tool Actions */}
          <div className="flex items-center flex-wrap gap-1.5 shrink-0 pt-1">
            {/* Font Selector Dropdown */}
            <div className="relative">
              <button
                onClick={() => setShowFontMenu(!showFontMenu)}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-xs font-semibold transition-all hover:scale-105"
                style={{
                  borderColor: isDark ? 'rgba(180,130,20,0.35)' : 'rgba(180,150,80,0.4)',
                  background: isDark ? 'rgba(254,243,199,0.06)' : 'rgba(254,243,199,0.7)',
                  color: isDark ? '#fde68a' : '#92400e',
                  fontFamily: 'Inter, sans-serif',
                }}
                title="Change handwriting font style"
              >
                <Type className="w-3.5 h-3.5 text-amber-500" />
                <span>{fontObj.name}</span>
                <ChevronDown className="w-3 h-3 opacity-60" />
              </button>

              {showFontMenu && (
                <div
                  className="absolute right-0 top-full mt-1.5 w-52 rounded-xl shadow-2xl border py-1.5 z-40 animate-in fade-in zoom-in-95 duration-150"
                  style={{
                    background: isDark ? '#1c1917' : '#fffbeb',
                    borderColor: isDark ? 'rgba(180,130,20,0.4)' : 'rgba(180,150,80,0.4)',
                  }}
                >
                  <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-amber-500" style={{ fontFamily: 'Inter, sans-serif' }}>
                    Choose Font Style
                  </div>
                  {FONT_STYLES.map(f => (
                    <button
                      key={f.id}
                      onClick={() => changeFont(f.id)}
                      className="w-full text-left px-3 py-1.5 flex items-center justify-between text-xs transition-colors hover:bg-amber-400/20"
                      style={{
                        fontFamily: f.family,
                        color: isDark ? '#fef08a' : '#1c1917',
                        fontSize: '1rem',
                        fontWeight: currentFont === f.id ? 700 : 400,
                      }}
                    >
                      <span>{f.name}</span>
                      {currentFont === f.id && <Check className="w-3.5 h-3.5 text-amber-500" />}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Font Size Stepper (A- / A+) */}
            <div
              className="flex items-center rounded-xl border px-1 py-0.5 text-xs font-semibold"
              style={{
                borderColor: isDark ? 'rgba(180,130,20,0.35)' : 'rgba(180,150,80,0.4)',
                background: isDark ? 'rgba(254,243,199,0.06)' : 'rgba(254,243,199,0.7)',
                color: isDark ? '#fde68a' : '#92400e',
                fontFamily: 'Inter, sans-serif',
              }}
            >
              <button
                onClick={() => stepSize('down')}
                className="px-1.5 py-1 rounded hover:bg-amber-400/20 font-bold"
                title="Decrease font size (A-)"
              >
                A-
              </button>
              <span className="px-1 text-[11px] opacity-70 border-x border-amber-500/20">
                {sizeObj.label}
              </span>
              <button
                onClick={() => stepSize('up')}
                className="px-1.5 py-1 rounded hover:bg-amber-400/20 font-bold"
                title="Increase font size (A+)"
              >
                A+
              </button>
            </div>

            {/* Copy Button */}
            <button
              onClick={handleCopyText}
              className="p-2 rounded-xl transition-all hover:scale-110"
              style={{ color: copied ? '#10b981' : isDark ? '#a16207' : '#92400e' }}
              title={copied ? 'Copied to clipboard!' : 'Copy note text'}
            >
              {copied ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
            </button>

            {/* Print Button */}
            <button
              onClick={() => handlePrint({ ...note, fontStyle: currentFont, fontSize: currentSize })}
              className="p-2 rounded-xl transition-all hover:scale-110"
              style={{ color: isDark ? '#a16207' : '#92400e' }}
              title="Print note / Save as PDF"
            >
              <Printer className="w-4 h-4" />
            </button>

            {/* Collapse/Expand Button */}
            <button
              onClick={() => setExpanded(!expanded)}
              className="p-2 rounded-xl transition-all hover:scale-110"
              style={{ color: isDark ? '#a16207' : '#92400e' }}
              title={expanded ? 'Collapse note' : 'Expand note'}
            >
              {expanded ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
            </button>

            {/* Delete Button */}
            <button
              onClick={() => onDelete(note.id)}
              className="p-2 rounded-xl transition-all hover:scale-110 text-red-500 opacity-80 hover:opacity-100"
              title="Delete note"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* ── Content ── */}
        {expanded && (
          <div className="pl-[88px] pr-6 py-6">
            <div
              className="handwritten-note-content select-text"
              style={{
                fontFamily: fontObj.family,
                fontSize: sizeObj.size,
                lineHeight: sizeObj.lineHeight,
                color: isDark ? '#d6c87a' : '#1c1917',
              }}
              dangerouslySetInnerHTML={{ __html: note.htmlContent }}
            />
          </div>
        )}

        {/* ── CONCEPT CLARITY LAB: Real-Life Scenarios, Graphs & Visuals ("Don't Understand?") ── */}
        {expanded && (
          <div className="pl-[88px] pr-6 pb-6 space-y-4">
            {/* Explainer Toggle Banner */}
            <div
              className="rounded-2xl p-4 border transition-all"
              style={{
                borderColor: explainOpen
                  ? (isDark ? 'rgba(56,189,248,0.4)' : 'rgba(14,165,233,0.4)')
                  : (isDark ? 'rgba(245,158,11,0.25)' : 'rgba(245,158,11,0.35)'),
                background: explainOpen
                  ? (isDark ? 'linear-gradient(135deg, rgba(15,23,42,0.8), rgba(30,41,59,0.7))' : 'linear-gradient(135deg, #f0f9ff, #e0f2fe)')
                  : (isDark ? 'linear-gradient(135deg, rgba(245,158,11,0.06), rgba(217,119,6,0.04))' : 'linear-gradient(135deg, rgba(254,243,199,0.7), rgba(254,249,195,0.5))'),
                boxShadow: explainOpen ? '0 8px 30px rgba(14,165,233,0.12)' : 'none',
              }}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div
                    className="p-2.5 rounded-xl text-xl shrink-0"
                    style={{
                      background: isDark ? 'rgba(245,158,11,0.15)' : '#fef3c7',
                      color: '#f59e0b',
                    }}
                  >
                    💡
                  </div>
                  <div>
                    <h4
                      className="font-bold text-sm md:text-base flex items-center gap-2"
                      style={{
                        fontFamily: 'Inter, sans-serif',
                        color: isDark ? '#fde68a' : '#1c1917',
                      }}
                    >
                      <span>Didn't understand this concept?</span>
                      <span
                        className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full"
                        style={{
                          background: isDark ? 'rgba(56,189,248,0.2)' : '#dbeafe',
                          color: isDark ? '#38bdf8' : '#0284c7',
                        }}
                      >
                        Visual Clarity Lab
                      </span>
                    </h4>
                    <p
                      className="text-xs mt-0.5"
                      style={{
                        fontFamily: 'Inter, sans-serif',
                        color: isDark ? '#cbd5e1' : '#64748b',
                      }}
                    >
                      Understand this note through <strong>Everyday Life Stories</strong>, an <strong>Interactive Vector SVG Graph</strong>, and <strong>Relatable Scenarios</strong>!
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => handleGenerateVisualExplainer(false)}
                    disabled={isExplaining}
                    className="px-4 py-2.5 rounded-xl font-bold text-xs md:text-sm flex items-center gap-2 transition-all hover:scale-105 active:scale-95 shadow-md disabled:opacity-50"
                    style={{
                      background: explainOpen
                        ? (isDark ? 'rgba(255,255,255,0.1)' : '#cbd5e1')
                        : 'linear-gradient(135deg, #0ea5e9, #2563eb)',
                      color: explainOpen ? (isDark ? '#f8fafc' : '#1e293b') : '#ffffff',
                      fontFamily: 'Inter, sans-serif',
                    }}
                  >
                    {isExplaining ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Plotting Graphs & Stories...</span>
                      </>
                    ) : explainOpen ? (
                      <>
                        <ChevronUp className="w-4 h-4" />
                        <span>Collapse Visual Lab</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4" />
                        <span>{visualContent ? 'Open Visual Lab & Graph' : 'Explain With Graphs & Scenarios'}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* ── EXPANDED VISUAL CLARITY LAB ── */}
              {explainOpen && (
                <div className="mt-4 pt-4 border-t border-sky-500/20 animate-in fade-in slide-in-from-top-2 duration-300">
                  {/* Loading indicator */}
                  {isExplaining && (
                    <div className="py-8 text-center space-y-3">
                      <div className="inline-flex p-3 rounded-2xl bg-sky-500/10 text-sky-500 animate-bounce">
                        <Activity className="w-6 h-6" />
                      </div>
                      <h5 className="font-bold text-sm" style={{ color: isDark ? '#fde68a' : '#1c1917', fontFamily: 'Inter, sans-serif' }}>
                        Transforming Textbook Jargon into Real-World Visuals...
                      </h5>
                      <div className="flex flex-wrap items-center justify-center gap-2 text-xs opacity-75" style={{ color: isDark ? '#94a3b8' : '#64748b' }}>
                        <span>🚗 Cooking everyday scenarios</span>
                        <span>•</span>
                        <span>📊 Plotting vector SVG coordinate curves</span>
                        <span>•</span>
                        <span>🖼️ Drawing flow diagrams</span>
                      </div>
                    </div>
                  )}

                  {/* Error state */}
                  {explainError && !isExplaining && (
                    <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-500 text-xs flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{explainError}</span>
                      <button
                        onClick={() => handleGenerateVisualExplainer(true)}
                        className="ml-auto underline font-bold"
                      >
                        Try Again
                      </button>
                    </div>
                  )}

                  {/* Visual content loaded */}
                  {visualContent && !isExplaining && (
                    <div className="space-y-4">
                      {/* Top Action Bar */}
                      <div className="flex items-center justify-between flex-wrap gap-2 text-xs pb-2 border-b border-sky-500/15">
                        <div className="flex items-center gap-1.5 font-semibold text-sky-500">
                          <Eye className="w-4 h-4" />
                          <span>Concept Visualized for {note.boardName || 'Your Board'}</span>
                        </div>
                        <button
                          onClick={() => handleGenerateVisualExplainer(true)}
                          className="flex items-center gap-1 px-2.5 py-1 rounded-lg border border-sky-500/30 text-[11px] font-medium transition-all hover:bg-sky-500/10"
                          style={{ color: isDark ? '#38bdf8' : '#0284c7' }}
                          title="Generate fresh alternative real-world analogies"
                        >
                          <RefreshCw className="w-3 h-3" />
                          <span>Alternative Scenario</span>
                        </button>
                      </div>

                      {/* Rendered Visual HTML (Contains SVG graphs, scenarios, diagrams, what-if) */}
                      <div
                        className="visual-explainer-content leading-relaxed"
                        style={{
                          fontFamily: 'Inter, sans-serif',
                          fontSize: '0.94rem',
                          color: isDark ? '#e2e8f0' : '#1e293b',
                        }}
                        dangerouslySetInnerHTML={{ __html: visualContent }}
                      />

                      {/* ── INTERACTIVE DOUBT SOLVER MINI-CHAT ── */}
                      <div
                        className="mt-6 pt-4 border-t border-sky-500/20"
                        style={{ fontFamily: 'Inter, sans-serif' }}
                      >
                        <div className="flex items-center gap-2 mb-2">
                          <MessageCircle className="w-4 h-4 text-sky-500" />
                          <span className="font-bold text-xs uppercase tracking-wider" style={{ color: isDark ? '#fde68a' : '#1c1917' }}>
                            Still Have a Specific Doubt on this Topic?
                          </span>
                        </div>

                        <form onSubmit={handleAskDoubt} className="flex gap-2">
                          <input
                            type="text"
                            placeholder="e.g. Why does pressure decrease when velocity increases? Or explain with cricket..."
                            value={doubtQuestion}
                            onChange={e => setDoubtQuestion(e.target.value)}
                            className="flex-1 px-3.5 py-2 rounded-xl border text-xs focus:outline-none focus:ring-2 focus:ring-sky-400/50 transition-all"
                            style={{
                              background: isDark ? 'rgba(15,23,42,0.6)' : '#ffffff',
                              borderColor: isDark ? 'rgba(56,189,248,0.25)' : 'rgba(14,165,233,0.3)',
                              color: isDark ? '#f8fafc' : '#0f172a',
                            }}
                          />
                          <button
                            type="submit"
                            disabled={isAskingDoubt || !doubtQuestion.trim()}
                            className="px-4 py-2 rounded-xl font-bold text-xs flex items-center gap-1.5 transition-all hover:scale-105 active:scale-95 disabled:opacity-40"
                            style={{
                              background: 'linear-gradient(135deg, #0ea5e9, #2563eb)',
                              color: '#ffffff',
                            }}
                          >
                            {isAskingDoubt ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Send className="w-3.5 h-3.5" />
                            )}
                            <span>Ask Tutor</span>
                          </button>
                        </form>

                        {/* Doubt Answer Box */}
                        {doubtAnswer && (
                          <div
                            className="mt-3 p-3.5 rounded-xl border animate-in fade-in"
                            style={{
                              background: isDark ? 'rgba(15,23,42,0.85)' : '#f0fdf4',
                              borderColor: isDark ? 'rgba(34,197,94,0.3)' : 'rgba(34,197,94,0.4)',
                            }}
                          >
                            <div className="flex items-center gap-1.5 text-emerald-500 font-bold text-xs mb-1.5">
                              <Check className="w-3.5 h-3.5" />
                              <span>Instant Tutor Explanation:</span>
                            </div>
                            <div
                              className="text-xs leading-relaxed"
                              style={{ color: isDark ? '#e2e8f0' : '#14532d' }}
                              dangerouslySetInnerHTML={{ __html: doubtAnswer }}
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ── Footer ── */}
        <div
          className="pl-[88px] pr-5 py-3 flex items-center justify-between text-xs flex-wrap gap-2"
          style={{
            borderTop: isDark ? '1px solid rgba(120,100,30,0.25)' : '1px solid rgba(160,130,60,0.2)',
            fontFamily: 'Inter, sans-serif',
            color: isDark ? '#78716c' : '#a8a29e',
          }}
        >
          <div className="flex items-center gap-2">
            <span>🎓 <strong>{note.boardName || 'All Boards'}</strong></span>
            <span>•</span>
            <span>Font: <em>{fontObj.name}</em> ({sizeObj.label})</span>
          </div>
          <span>
            {new Date(note.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
          </span>
        </div>
      </div>
    </div>
  );
};

// ─────────────────────────────────────────────
// Board Picker with Categories & Search
// ─────────────────────────────────────────────
const BoardPicker = ({ selectedBoard, onSelectBoard, customBoard, setCustomBoard, isDark }) => {
  const [boardSearch, setBoardSearch] = useState('');

  const filtered = BOARDS.filter(b =>
    b.name.toLowerCase().includes(boardSearch.toLowerCase()) ||
    b.desc.toLowerCase().includes(boardSearch.toLowerCase()) ||
    b.badge.toLowerCase().includes(boardSearch.toLowerCase())
  );

  return (
    <div>
      {/* Search board */}
      <div className="relative mb-3">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 opacity-40" style={{ color: isDark ? '#fde68a' : '#1c1917' }} />
        <input
          type="text"
          placeholder="Search SSC, HSC, CBSE, ICSE, Engineering, Medical, University..."
          value={boardSearch}
          onChange={e => setBoardSearch(e.target.value)}
          className="w-full pl-9 pr-4 py-2.5 rounded-xl border focus:outline-none focus:ring-2 focus:ring-amber-400/50 text-sm transition-all"
          style={{
            fontFamily: 'Inter, sans-serif',
            fontSize: '0.92rem',
            background: isDark ? 'rgba(254,243,199,0.05)' : 'rgba(254,243,199,0.6)',
            borderColor: isDark ? 'rgba(180,130,20,0.3)' : 'rgba(180,150,80,0.4)',
            color: isDark ? '#fde68a' : '#1c1917',
          }}
        />
      </div>

      {/* Grid of Boards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5 max-h-56 overflow-y-auto pr-1 custom-scrollbar">
        {filtered.map(b => {
          const isSelected = selectedBoard?.id === b.id;
          return (
            <button
              key={b.id}
              type="button"
              onClick={() => onSelectBoard(b)}
              className="flex items-start gap-2.5 p-2.5 rounded-xl text-left transition-all hover:scale-[1.02] border-2"
              style={{
                borderColor: isSelected ? '#3b82f6' : isDark ? 'rgba(180,130,20,0.18)' : 'rgba(180,150,80,0.25)',
                background: isSelected
                  ? isDark ? 'rgba(59,130,246,0.2)' : 'rgba(219,234,254,0.7)'
                  : isDark ? 'rgba(254,243,199,0.03)' : 'rgba(254,243,199,0.4)',
                boxShadow: isSelected ? '0 0 0 1px #3b82f6' : 'none',
              }}
            >
              <span className="text-xl shrink-0 mt-0.5">{b.icon}</span>
              <div className="min-w-0">
                <div
                  className="font-bold text-sm leading-snug truncate"
                  style={{
                    fontFamily: 'Inter, sans-serif',
                    color: isSelected ? (isDark ? '#93c5fd' : '#1d4ed8') : (isDark ? '#fde68a' : '#1c1917'),
                  }}
                >
                  {b.name}
                </div>
                <div
                  className="text-[11px] leading-tight line-clamp-1 opacity-80 mt-0.5"
                  style={{ fontFamily: 'Inter, sans-serif', color: isDark ? '#a16207' : '#92400e' }}
                >
                  {b.desc}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Custom Board Input */}
      {selectedBoard?.id === 'custom_board' && (
        <div className="mt-3 animate-in fade-in">
          <input
            type="text"
            placeholder="Type your Board / University (e.g. Pune University SPPU, Delhi University, Cambridge...)"
            value={customBoard}
            onChange={e => setCustomBoard(e.target.value)}
            className="w-full px-4 py-2.5 rounded-xl border focus:outline-none focus:ring-2 focus:ring-amber-400/50 text-sm transition-all"
            style={{
              fontFamily: 'Inter, sans-serif',
              background: isDark ? 'rgba(254,243,199,0.05)' : 'rgba(254,243,199,0.6)',
              borderColor: isDark ? 'rgba(180,130,20,0.3)' : 'rgba(180,150,80,0.4)',
              color: isDark ? '#fde68a' : '#1c1917',
            }}
          />
        </div>
      )}
    </div>
  );
};

// ─────────────────────────────────────────────
// Field Picker grid
// ─────────────────────────────────────────────
const FieldPicker = ({ selected, onSelect, isDark }) => {
  const [search, setSearch] = useState('');
  const filtered = EDUCATION_FIELDS.filter(f =>
    f.label.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div>
      <div className="relative mb-3">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 opacity-40" style={{ color: isDark ? '#fde68a' : '#1c1917' }} />
        <input
          type="text"
          placeholder="Search stream or field..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="w-full pl-9 pr-4 py-2 rounded-xl border focus:outline-none focus:ring-2 focus:ring-amber-400/50 text-sm transition-all"
          style={{
            fontFamily: 'Inter, sans-serif',
            fontSize: '0.9rem',
            background: isDark ? 'rgba(254,243,199,0.05)' : 'rgba(254,243,199,0.6)',
            borderColor: isDark ? 'rgba(180,130,20,0.3)' : 'rgba(180,150,80,0.4)',
            color: isDark ? '#fde68a' : '#1c1917',
          }}
        />
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 max-h-44 overflow-y-auto pr-1 custom-scrollbar">
        {filtered.map(f => (
          <button
            key={f.id}
            type="button"
            onClick={() => onSelect(f)}
            className="flex items-center gap-2 px-3 py-2 rounded-xl text-left transition-all hover:scale-[1.02] border-2"
            style={{
              borderColor: selected?.id === f.id ? f.color : isDark ? 'rgba(180,130,20,0.15)' : 'rgba(180,150,80,0.25)',
              background: selected?.id === f.id
                ? f.color + '18'
                : isDark ? 'rgba(254,243,199,0.03)' : 'rgba(254,243,199,0.45)',
              boxShadow: selected?.id === f.id ? `0 0 0 1px ${f.color}44` : 'none',
            }}
          >
            <span className="text-base">{f.icon}</span>
            <span
              className="truncate text-xs font-semibold"
              style={{
                fontFamily: 'Inter, sans-serif',
                color: selected?.id === f.id ? f.color : isDark ? '#fde68a' : '#1c1917',
              }}
            >
              {f.label}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
};

// ─────────────────────────────────────────────
// Main Component
// ─────────────────────────────────────────────
const HandwrittenNotes = () => {
  const { isDark } = useContext(ThemeContext);

  // Stored notes with persistence
  const [notes, setNotes] = useState(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('starfall_handwritten_notes');
        if (saved) return JSON.parse(saved);
      } catch (e) {
        console.error("Failed to load notes from localStorage", e);
      }
    }
    return [];
  });

  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState(null);
  const [showForm, setShowForm] = useState(false);

  // Form states
  const [selectedBoard, setSelectedBoard] = useState(BOARDS[0]); // Default to SSC 10th
  const [customBoard, setCustomBoard] = useState('');
  const [selectedField, setSelectedField] = useState(EDUCATION_FIELDS[0]);
  const [customField, setCustomField] = useState('');
  const [subject, setSubject] = useState('');
  const [topic, setTopic] = useState('');
  const [noteStyle, setNoteStyle] = useState('indepth'); // Default to in-depth ChatGPT/Google quality
  const [fontStyle, setFontStyle] = useState('caveat');
  const [fontSize, setFontSize] = useState('standard');

  // Save notes to localStorage
  useEffect(() => {
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('starfall_handwritten_notes', JSON.stringify(notes));
      } catch (e) {
        console.error("Failed to persist notes to localStorage", e);
      }
    }
  }, [notes]);

  const effectiveBoard = selectedBoard?.id === 'custom_board'
    ? (customBoard.trim() || 'Custom Board / University')
    : (selectedBoard?.name || 'All Boards');

  const effectiveField = selectedField?.id === 'custom'
    ? (customField.trim() || 'General')
    : (selectedField?.label || '');

  const canGenerate = topic.trim() && selectedBoard && selectedField;

  // ── High-Caliber Prompt Builder (ChatGPT & Google Gemini In-Depth Caliber) ──
  const buildPrompt = () => {
    const boardName = effectiveBoard;
    const fieldName = effectiveField;
    const subjectLine = subject.trim() ? `Subject / Paper: ${subject.trim()}` : '';

    return `You are a legendary Professor, Senior Board Paper Setter, and Academic Specialist with exhaustive mastery over the ${boardName} syllabus and textbook curriculum.
A student preparing for ${boardName} needs an AUTHORITATIVE, DEEP, MASTER-LEVEL study note on the topic "${topic.trim()}".

EDUCATIONAL CONTEXT:
• Education Board / Level: ${boardName} (Strictly adhere to the standard textbook conventions, e.g. Balbharati for SSC/HSC Maharashtra State Board, NCERT for CBSE, standard university syllabi).
• Academic Field / Stream: ${fieldName}
• ${subjectLine}
• Topic / Chapter: ${topic.trim()}
• Note Depth: ${noteStyle === 'indepth' ? 'IN-DEPTH MASTERCLASS (EXHAUSTIVE & COMPLETE)' : noteStyle === 'short' ? 'HIGH-YIELD SHORT RECAP' : noteStyle === 'revision' ? 'RAPID ONE-PAGE REVISION' : 'DETAILED TEXTBOOK NOTES'}

GOAL: Provide a rich, master-class academic study note equivalent in depth, rigor, and thoroughness to ChatGPT Plus (GPT-4o) and Google Gemini Advanced. DO NOT give a superficial 2-paragraph summary. Treat this as the definitive reference guide that will guarantee the student full marks in their ${boardName} examination.

STRUCTURE YOUR STUDY NOTE WITH THESE EXACT HTML SECTIONS (Output ONLY clean, raw HTML):

1. <h2>📌 1. Master Overview & Board Syllabus Context</h2>
   - Clear textbook definition of "${topic.trim()}" according to ${boardName} standards.
   - Relevance, chapter context, and typical marks weightage in ${boardName} board exams.

2. <h2>🧠 2. Deep-Dive Conceptual Theory & Mechanisms</h2>
   - Thorough, step-by-step breakdown of core concepts, underlying physics/chemistry/logic/theorems.
   - Include intuitive real-world analogies and clear principles so the concept is unforgettable.
   - Use subheadings (<h3>) for each key sub-concept.

3. <h2>📐 3. Standard Definitions, Laws & Boxed Formulas</h2>
   - Word-for-word standard definitions and laws that examiners expect.
   - ALL mathematical formulas, chemical equations, or rules formatted inside highlight formula boxes.
   - For every formula: Define every symbol with its SI units and boundary conditions.

4. <h2>🔬 4. Diagram Blueprint / Visual Schematic</h2>
   - Step-by-step instructions and schematic breakdown showing how the student must draw the diagram/flowchart in their answer sheet to score full marks.

5. <h2>💡 5. Step-by-Step Solved Exemplar Numerical / Case Study</h2>
   - A high-frequency exam problem solved with standard board layout:
     • Given Data
     • To Find / Objective
     • Formula Applied
     • Step-by-Step Calculation
     • Final Answer in a Box with Units.

6. <h2>🏆 6. Board Exam Corner (${boardName} PYQ Focus)</h2>
   - 1-Mark / VSA / MCQ expected questions with answers.
   - 2 or 3-Mark "Give Reasons" or conceptual questions.
   - 4 or 5-Mark Long Answer blueprint (point-wise structure to get 5/5).

7. <h2>🎯 7. Examiner's Secret Marking Scheme & Keywords</h2>
   - Crucial keywords and underlined terms the paper evaluator looks for to award marks.
   - ⚠️ Common Pitfalls: Where students typically lose marks and how to prevent it.

8. <h2>🧠 8. Mnemonic / Memory Shortcuts & 60-Second Recap</h2>
   - Clever memory trick or acronym to memorize key points.
   - 5 high-speed bullet points for exam-day morning revision.

CRITICAL HTML FORMATTING RULES (Output ONLY raw HTML, NO markdown fences \`\`\`html):
• Section Headings: <h2 style="color:#1d4ed8;text-decoration:underline;font-size:1.45rem;margin-top:1.2rem;margin-bottom:0.4rem;">
• Sub-Headings: <h3 style="color:#b45309;font-size:1.25rem;margin-top:0.9rem;margin-bottom:0.3rem;">
• Body text: <p style="margin:0.35rem 0;">
• KEY Terms & Laws: <strong style="color:#dc2626;">
• Formula / Definition Boxes: <div style="border:2px solid #fbbf24;padding:10px 16px;border-radius:10px;background:rgba(254,243,199,0.55);margin:10px 0;box-shadow:0 2px 8px rgba(251,191,36,0.15);">
• Important Callouts: <div style="background:rgba(147,197,253,0.22);border-left:4px solid #3b82f6;padding:10px 14px;margin:10px 0;border-radius:0 10px 10px 0;">
• Examiner Secrets / Tips: <div style="background:rgba(134,239,172,0.22);border-left:4px solid #22c55e;padding:10px 14px;margin:10px 0;border-radius:0 10px 10px 0;">
• Caution / Pitfalls: <div style="background:rgba(252,165,165,0.25);border-left:4px solid #ef4444;padding:10px 14px;margin:10px 0;border-radius:0 10px 10px 0;">
• Comparison Tables: <table style="width:100%;border-collapse:collapse;margin:12px 0;"> with <th> and <td> styled cleanly with borders.
• Bullet lists: <ul style="padding-left:1.6rem;list-style:disc;margin:0.35rem 0;"> and <li style="margin:4px 0;">

Write with academic excellence, clarity, and the natural authority of a veteran professor.
Output ONLY raw HTML. No preamble, no closing chatter.`;
  };

  // ── Generate Notes Handler ──
  const handleGenerate = async () => {
    if (!canGenerate) return;
    setIsGenerating(true);
    setError(null);

    try {
      const res = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'fetchResources', prompt: buildPrompt() }),
      });

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.message || errData.error || `HTTP ${res.status}`);
      }

      const data = await res.json();
      const htmlContent = data.notesHTML || data.resultHTML || '<p>Could not generate notes. Please try again.</p>';

      const newNote = {
        id: Date.now().toString(),
        boardId: selectedBoard.id,
        boardName: effectiveBoard,
        fieldId: selectedField.id,
        field: effectiveField,
        subject: subject.trim(),
        title: topic.trim(),
        htmlContent,
        style: noteStyle,
        fontStyle: fontStyle,
        fontSize: fontSize,
        createdAt: new Date().toISOString(),
      };

      setNotes(prev => [newNote, ...prev]);

      // Reset & close form
      setShowForm(false);
      setTopic('');
    } catch (err) {
      console.error('Note generation error:', err);
      setError(err.message || 'Failed to generate notes. Please try again.');
    } finally {
      setIsGenerating(false);
    }
  };

  const deleteNote = (id) => setNotes(prev => prev.filter(n => n.id !== id));

  const updateNote = (id, updates) => {
    setNotes(prev => prev.map(n => n.id === id ? { ...n, ...updates } : n));
  };

  // ── Quick suggestions based on selected board & field
  const getSuggestions = () => {
    if (selectedBoard?.id?.includes('ssc')) {
      return ['Gravitation (Kepler’s Laws)', 'Periodic Classification of Elements', 'Chemical Reactions & Equations', 'Linear Equations in Two Variables', 'Heredity and Evolution'];
    }
    if (selectedBoard?.id?.includes('hsc')) {
      return ['Rotational Dynamics (Banking of Roads)', 'Thermodynamics (Carnot Cycle)', 'Aldehydes, Ketones & Carboxylic Acids', 'Integration by Parts', 'Inheritance & Variation'];
    }
    if (selectedBoard?.id?.includes('cbse')) {
      return ['Electric Charges and Fields (Gauss Law)', 'Optics (Wave Theory)', 'Electrochemistry (Nernst Equation)', 'Electromagnetic Induction', 'Calculus: Derivatives'];
    }
    if (selectedBoard?.id?.includes('univ') || selectedBoard?.id?.includes('engg')) {
      return ['Fourier Series & Transforms', 'Kirchhoff’s Laws & Thévenin’s Theorem', 'Eigenvalues & Diagonalization', 'Binary Search Trees & AVL Trees', 'First & Second Laws of Thermodynamics'];
    }
    return ['Newton’s Laws of Motion', 'Photosynthesis (Light Reactions)', 'Supply and Demand Equilibrium', 'Trigonometric Identities', 'Organic Reaction Mechanisms'];
  };

  const suggestions = getSuggestions();
  const activeFontObj = FONT_STYLES.find(f => f.id === fontStyle) || FONT_STYLES[0];

  return (
    <div className="max-w-5xl mx-auto w-full animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* ── Top Header & Action ── */}
      <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <span className="text-3xl">✍️</span>
          <div>
            <h1
              className="text-2xl md:text-3xl font-bold tracking-tight"
              style={{
                fontFamily: "'Caveat', cursive",
                color: isDark ? '#fde68a' : '#1c1917',
              }}
            >
              Master Handwritten Notes
            </h1>
            <p className="text-xs md:text-sm font-medium opacity-80" style={{ color: isDark ? '#a16207' : '#92400e', fontFamily: 'Inter, sans-serif' }}>
              All Boards (SSC, HSC, CBSE, ICSE, University) • In-Depth ChatGPT/Google Quality • Custom Fonts & Sizes
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 ml-auto">
          {notes.length > 0 && (
            <span
              className="text-xs md:text-sm font-semibold px-3 py-1.5 rounded-full border"
              style={{
                borderColor: isDark ? 'rgba(180,130,20,0.3)' : 'rgba(180,150,80,0.4)',
                background: isDark ? 'rgba(254,243,199,0.05)' : 'rgba(254,243,199,0.7)',
                color: isDark ? '#fde68a' : '#92400e',
                fontFamily: 'Inter, sans-serif',
              }}
            >
              📒 {notes.length} note{notes.length !== 1 ? 's' : ''} saved
            </span>
          )}

          <button
            onClick={() => { setShowForm(!showForm); setError(null); }}
            className="flex items-center gap-2 px-5 py-2.5 rounded-2xl font-bold transition-all hover:scale-105 active:scale-95 shadow-lg"
            style={{
              background: showForm
                ? isDark ? 'rgba(254,243,199,0.08)' : 'rgba(254,243,199,0.8)'
                : 'linear-gradient(135deg, #f59e0b, #d97706)',
              color: showForm ? (isDark ? '#a16207' : '#92400e') : '#1c1917',
              border: showForm ? (isDark ? '1px solid rgba(180,130,20,0.3)' : '1px solid rgba(180,150,80,0.4)') : 'none',
              boxShadow: showForm ? 'none' : '0 6px 24px rgba(245,158,11,0.35)',
              fontFamily: 'Inter, sans-serif',
              fontSize: '0.95rem',
            }}
          >
            {showForm ? <X className="w-4 h-4" /> : <PenLine className="w-4 h-4" />}
            {showForm ? 'Close Editor' : '✍️ Create New Note'}
          </button>
        </div>
      </div>

      {/* ═══════════════════════════════════════
          NOTE CREATION FORM
      ═══════════════════════════════════════ */}
      {showForm && (
        <div
          className="relative rounded-3xl border mb-10 overflow-hidden animate-in slide-in-from-top-4 duration-300 shadow-2xl"
          style={{
            background: isDark ? 'linear-gradient(170deg, #1e1b08, #191700)' : 'linear-gradient(170deg, #fefce8, #fef9c3)',
            borderColor: isDark ? 'rgba(180,130,20,0.3)' : 'rgba(180,150,80,0.5)',
            backgroundImage: isDark
              ? 'repeating-linear-gradient(transparent, transparent 31px, rgba(100,80,20,0.1) 31px, rgba(100,80,20,0.1) 32px)'
              : 'repeating-linear-gradient(transparent, transparent 31px, rgba(180,150,80,0.13) 31px, rgba(180,150,80,0.13) 32px)',
          }}
        >
          {/* Notebook Red Margin Line */}
          <div className="absolute top-0 bottom-0 pointer-events-none" style={{ left: '68px', width: '1.5px', background: isDark ? 'rgba(220,60,60,0.22)' : 'rgba(220,60,60,0.3)' }} />

          <div className="pl-20 pr-6 py-8 space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between flex-wrap gap-2 border-b pb-4 border-amber-500/20">
              <div className="flex items-center gap-3">
                <span className="text-3xl">🎓</span>
                <div>
                  <h3 style={{ fontFamily: "'Caveat', cursive", fontSize: '1.9rem', color: isDark ? '#fde68a' : '#1c1917', fontWeight: 700 }}>
                    AI Board Note Studio
                  </h3>
                  <p className="text-xs" style={{ fontFamily: 'Inter, sans-serif', color: isDark ? '#a16207' : '#92400e' }}>
                    Tailored for SSC, HSC, CBSE, ICSE, University & All Major Standards
                  </p>
                </div>
              </div>
            </div>

            {/* ── STEP 1: Select Education Board / Standard ── */}
            <div>
              <label
                className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider mb-2.5"
                style={{ color: isDark ? '#a16207' : '#92400e', fontFamily: 'Inter, sans-serif' }}
              >
                <Award className="w-4 h-4 text-blue-500" /> Step 1 — Select Board / Standard / Level *
              </label>
              <BoardPicker
                selectedBoard={selectedBoard}
                onSelectBoard={setSelectedBoard}
                customBoard={customBoard}
                setCustomBoard={setCustomBoard}
                isDark={isDark}
              />
            </div>

            <hr style={{ border: 'none', borderTop: isDark ? '1px dashed rgba(180,130,20,0.2)' : '1px dashed rgba(180,150,80,0.3)' }} />

            {/* ── STEP 2: Education Field / Stream ── */}
            <div>
              <label
                className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider mb-2.5"
                style={{ color: isDark ? '#a16207' : '#92400e', fontFamily: 'Inter, sans-serif' }}
              >
                <GraduationCap className="w-4 h-4 text-amber-500" /> Step 2 — Academic Stream / Subject Category *
              </label>
              <FieldPicker selected={selectedField} onSelect={setSelectedField} isDark={isDark} />

              {selectedField?.id === 'custom' && (
                <input
                  type="text"
                  placeholder="Type your stream or custom subject domain..."
                  value={customField}
                  onChange={e => setCustomField(e.target.value)}
                  className="mt-3 w-full px-4 py-2.5 rounded-xl border focus:outline-none focus:ring-2 focus:ring-amber-400/50 text-sm transition-all"
                  style={{
                    fontFamily: 'Inter, sans-serif',
                    background: isDark ? 'rgba(254,243,199,0.05)' : 'rgba(254,243,199,0.6)',
                    borderColor: isDark ? 'rgba(180,130,20,0.3)' : 'rgba(180,150,80,0.4)',
                    color: isDark ? '#fde68a' : '#1c1917',
                  }}
                />
              )}
            </div>

            {/* ── STEP 3: Subject & Topic Inputs ── */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label
                  className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider mb-2"
                  style={{ color: isDark ? '#a16207' : '#92400e', fontFamily: 'Inter, sans-serif' }}
                >
                  <BookOpen className="w-3.5 h-3.5" /> Step 3 — Subject / Book Name
                </label>
                <input
                  type="text"
                  placeholder="e.g. Science 1, Physics, Book Keeping, Organic Chemistry, Mathematics..."
                  value={subject}
                  onChange={e => setSubject(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border focus:outline-none focus:ring-2 focus:ring-amber-400/50 text-sm transition-all"
                  style={{
                    fontFamily: 'Inter, sans-serif',
                    background: isDark ? 'rgba(254,243,199,0.05)' : 'rgba(254,243,199,0.6)',
                    borderColor: isDark ? 'rgba(180,130,20,0.3)' : 'rgba(180,150,80,0.4)',
                    color: isDark ? '#fde68a' : '#1c1917',
                  }}
                />
              </div>

              <div>
                <label
                  className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider mb-2"
                  style={{ color: isDark ? '#a16207' : '#92400e', fontFamily: 'Inter, sans-serif' }}
                >
                  <FileText className="w-3.5 h-3.5" /> Step 4 — Topic / Chapter Name *
                </label>
                <input
                  type="text"
                  placeholder="e.g. Gravitation, Kepler's Laws, Carnot Cycle, Integration..."
                  value={topic}
                  onChange={e => setTopic(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && canGenerate && handleGenerate()}
                  className="w-full px-4 py-2.5 rounded-xl border focus:outline-none focus:ring-2 focus:ring-amber-400/50 text-sm transition-all"
                  style={{
                    fontFamily: 'Inter, sans-serif',
                    background: isDark ? 'rgba(254,243,199,0.05)' : 'rgba(254,243,199,0.6)',
                    borderColor: isDark ? 'rgba(180,130,20,0.3)' : 'rgba(180,150,80,0.4)',
                    color: isDark ? '#fde68a' : '#1c1917',
                  }}
                />
              </div>
            </div>

            {/* Quick Topic Suggestions */}
            <div>
              <div className="flex items-center gap-2 text-[11px] font-semibold opacity-75 mb-1.5" style={{ color: isDark ? '#fde68a' : '#1c1917' }}>
                <span>💡 High-Yield Suggestions for {selectedBoard?.badge || 'this board'}:</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {suggestions.map(sug => (
                  <button
                    key={sug}
                    type="button"
                    onClick={() => setTopic(sug)}
                    className="px-3 py-1 rounded-lg text-xs border transition-all hover:scale-105"
                    style={{
                      fontFamily: 'Inter, sans-serif',
                      borderColor: isDark ? 'rgba(180,130,20,0.25)' : 'rgba(180,150,80,0.35)',
                      background: isDark ? 'rgba(254,243,199,0.05)' : 'rgba(254,243,199,0.6)',
                      color: isDark ? '#fde68a' : '#92400e',
                    }}
                  >
                    {sug}
                  </button>
                ))}
              </div>
            </div>

            <hr style={{ border: 'none', borderTop: isDark ? '1px dashed rgba(180,130,20,0.2)' : '1px dashed rgba(180,150,80,0.3)' }} />

            {/* ── STEP 5: Font Style & Font Size Choice ── */}
            <div className="space-y-4">
              <label
                className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider"
                style={{ color: isDark ? '#a16207' : '#92400e', fontFamily: 'Inter, sans-serif' }}
              >
                <Type className="w-4 h-4 text-emerald-500" /> Step 5 — Handwriting Font Style & Font Size
              </label>

              {/* Font Style Selection Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5">
                {FONT_STYLES.map(f => {
                  const isSelected = fontStyle === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setFontStyle(f.id)}
                      className="p-3 rounded-xl border-2 text-left transition-all hover:scale-[1.02]"
                      style={{
                        borderColor: isSelected ? '#f59e0b' : isDark ? 'rgba(180,130,20,0.2)' : 'rgba(180,150,80,0.3)',
                        background: isSelected
                          ? isDark ? 'rgba(245,158,11,0.18)' : 'rgba(254,243,199,0.95)'
                          : isDark ? 'rgba(254,243,199,0.03)' : 'rgba(254,243,199,0.4)',
                        boxShadow: isSelected ? '0 0 0 1px rgba(245,158,11,0.3)' : 'none',
                      }}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-bold text-sm" style={{ fontFamily: 'Inter, sans-serif', color: isDark ? '#fde68a' : '#1c1917' }}>
                          {f.name}
                        </span>
                        {isSelected && <Check className="w-4 h-4 text-amber-500" />}
                      </div>
                      <div
                        className="truncate text-base"
                        style={{
                          fontFamily: f.family,
                          color: isDark ? '#fef08a' : '#92400e',
                        }}
                      >
                        Sample Topper Notes
                      </div>
                      <div className="text-[10px] opacity-70 mt-1 line-clamp-1" style={{ fontFamily: 'Inter, sans-serif', color: isDark ? '#a16207' : '#78716c' }}>
                        {f.desc}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Font Size Selector Buttons */}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <span className="text-xs font-semibold" style={{ fontFamily: 'Inter, sans-serif', color: isDark ? '#a16207' : '#92400e' }}>
                  Font Size:
                </span>
                {FONT_SIZES.map(s => {
                  const isSelected = fontSize === s.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setFontSize(s.id)}
                      className="px-3 py-1.5 rounded-xl border text-xs font-semibold transition-all hover:scale-105"
                      style={{
                        borderColor: isSelected ? '#f59e0b' : isDark ? 'rgba(180,130,20,0.25)' : 'rgba(180,150,80,0.35)',
                        background: isSelected ? (isDark ? '#f59e0b' : '#fbbf24') : 'transparent',
                        color: isSelected ? '#1c1917' : (isDark ? '#fde68a' : '#1c1917'),
                        fontFamily: 'Inter, sans-serif',
                      }}
                    >
                      {s.label} ({s.size})
                    </button>
                  );
                })}

                {/* Live sample preview */}
                <span
                  className="ml-auto px-3 py-1 rounded-lg border text-sm italic"
                  style={{
                    fontFamily: activeFontObj.family,
                    fontSize: FONT_SIZES.find(s => s.id === fontSize)?.size || '18px',
                    borderColor: 'rgba(245,158,11,0.3)',
                    color: isDark ? '#fef08a' : '#b45309',
                  }}
                >
                  Live Font Preview ✍️
                </span>
              </div>
            </div>

            <hr style={{ border: 'none', borderTop: isDark ? '1px dashed rgba(180,130,20,0.2)' : '1px dashed rgba(180,150,80,0.3)' }} />

            {/* ── STEP 6: Depth / Detail Level ── */}
            <div>
              <label
                className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider mb-3"
                style={{ color: isDark ? '#a16207' : '#92400e', fontFamily: 'Inter, sans-serif' }}
              >
                <Zap className="w-3.5 h-3.5 text-amber-500" /> Step 6 — Note Depth & Depth Caliber
              </label>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {NOTE_STYLES.map(opt => {
                  const isSelected = noteStyle === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setNoteStyle(opt.id)}
                      className="p-4 rounded-xl border-2 text-left transition-all hover:scale-[1.02]"
                      style={{
                        borderColor: isSelected
                          ? '#f59e0b'
                          : isDark ? 'rgba(180,130,20,0.18)' : 'rgba(180,150,80,0.28)',
                        background: isSelected
                          ? isDark ? 'rgba(245,158,11,0.12)' : 'rgba(254,243,199,0.9)'
                          : isDark ? 'rgba(254,243,199,0.03)' : 'rgba(254,243,199,0.4)',
                        boxShadow: isSelected ? '0 0 0 2px rgba(245,158,11,0.25)' : 'none',
                      }}
                    >
                      <div className="flex items-center justify-between font-bold text-sm mb-1" style={{ fontFamily: 'Inter, sans-serif', color: isDark ? '#fde68a' : '#1c1917' }}>
                        <span>{opt.label}</span>
                        {isSelected && <Check className="w-4 h-4 text-amber-500" />}
                      </div>
                      <div className="text-xs font-medium mb-1" style={{ fontFamily: 'Inter, sans-serif', color: isDark ? '#a16207' : '#92400e' }}>
                        {opt.desc}
                      </div>
                      <div className="text-[11px] opacity-75 leading-relaxed" style={{ fontFamily: 'Inter, sans-serif', color: isDark ? '#78716c' : '#78716c' }}>
                        {opt.detail}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Error Message */}
            {error && (
              <div className="flex items-start gap-3 p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-500 text-sm">
                <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                <p style={{ fontFamily: 'Inter, sans-serif' }}>{error}</p>
              </div>
            )}

            {/* Validation warning */}
            {!canGenerate && !error && (
              <p className="text-xs font-medium opacity-80" style={{ fontFamily: 'Inter, sans-serif', color: isDark ? '#a16207' : '#92400e' }}>
                👆 Please select a Board, Stream, and enter your Topic to write notes.
              </p>
            )}

            {/* Generate Button */}
            <button
              onClick={handleGenerate}
              disabled={!canGenerate || isGenerating}
              className="w-full flex items-center justify-center gap-3 py-4 rounded-2xl font-bold transition-all hover:scale-[1.01] active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed shadow-xl"
              style={{
                background: canGenerate ? 'linear-gradient(135deg, #f59e0b, #d97706)' : isDark ? 'rgba(180,130,20,0.2)' : 'rgba(180,150,80,0.2)',
                color: canGenerate ? '#1c1917' : isDark ? '#a16207' : '#92400e',
                fontFamily: 'Inter, sans-serif',
                fontSize: '1.05rem',
                boxShadow: canGenerate ? '0 8px 32px rgba(245,158,11,0.35)' : 'none',
              }}
            >
              {isGenerating ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Generating In-Depth {effectiveBoard} Notes (ChatGPT/Google Caliber)...
                </>
              ) : (
                <>
                  <Sparkles className="w-5 h-5" />
                  Generate In-Depth Handwritten Notes for {effectiveBoard} ✍️
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════
          EMPTY STATE
      ═══════════════════════════════════════ */}
      {notes.length === 0 && !showForm && (
        <div
          className="rounded-3xl border-2 border-dashed p-12 text-center shadow-sm"
          style={{
            borderColor: isDark ? 'rgba(180,130,20,0.25)' : 'rgba(180,150,80,0.35)',
            background: isDark ? 'rgba(30,27,8,0.45)' : 'rgba(254,252,232,0.6)',
          }}
        >
          <div className="text-6xl mb-4">📒</div>
          <h3 style={{ fontFamily: "'Caveat', cursive", fontSize: '2.2rem', color: isDark ? '#fde68a' : '#1c1917', fontWeight: 700, marginBottom: '0.4rem' }}>
            No handwritten notes created yet!
          </h3>
          <p className="text-sm md:text-base max-w-xl mx-auto mb-6" style={{ fontFamily: 'Inter, sans-serif', color: isDark ? '#a16207' : '#92400e' }}>
            Generate board-aligned, deeply detailed notes with textbook rigor, formulas, step-by-step numericals, and examiner secrets.
          </p>

          {/* Board chips for quick start */}
          <div className="flex flex-wrap justify-center gap-2 max-w-2xl mx-auto mb-6">
            {BOARDS.slice(0, 8).map(b => (
              <button
                key={b.id}
                onClick={() => { setSelectedBoard(b); setShowForm(true); }}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full border transition-all hover:scale-105 text-xs font-semibold"
                style={{
                  borderColor: isDark ? 'rgba(180,130,20,0.3)' : 'rgba(180,150,80,0.4)',
                  background: isDark ? 'rgba(254,243,199,0.06)' : 'rgba(254,243,199,0.7)',
                  color: isDark ? '#fde68a' : '#92400e',
                  fontFamily: 'Inter, sans-serif',
                }}
              >
                <span>{b.icon}</span> {b.badge}
              </button>
            ))}
          </div>

          <button
            onClick={() => setShowForm(true)}
            className="px-8 py-3 rounded-2xl font-bold transition-all hover:scale-105 shadow-lg"
            style={{
              background: 'linear-gradient(135deg, #f59e0b, #d97706)',
              color: '#1c1917',
              fontFamily: 'Inter, sans-serif',
              fontSize: '1rem',
              boxShadow: '0 6px 24px rgba(245,158,11,0.3)',
            }}
          >
            ✍️ Create Your First Note
          </button>
        </div>
      )}

      {/* ═══════════════════════════════════════
          NOTES LIST
      ═══════════════════════════════════════ */}
      <div className="space-y-8 mt-2">
        {notes.map(note => (
          <NoteCard
            key={note.id}
            note={note}
            onDelete={deleteNote}
            onUpdateNote={updateNote}
            isDark={isDark}
          />
        ))}
      </div>
    </div>
  );
};

export default HandwrittenNotes;
