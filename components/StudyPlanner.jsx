"use client";

import React, { useState, useEffect, useMemo, useRef, useContext } from 'react';
import { db } from '../lib/firebase';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { 
  LayoutDashboard, Calendar, BookOpen, CheckCircle2, 
  Circle, Clock, Sparkles, BarChart3, Target, BookMarked, 
  Loader2, AlertCircle, Sun, Moon, FileText, Video, Download, X, FileDown,
  LineChart as LineChartIcon, Pause, Play, RotateCcw, Trophy, Brain, Zap, Timer
} from 'lucide-react';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, AreaChart, Area
} from 'recharts';
import { FileUp, MessageSquare, Send, BrainCircuit, Lightbulb, Home, CheckCircle } from 'lucide-react';
import { CoreSpinLoader } from './ui/core-spin-loader';
import RuixenMoonChat from './ui/ruixen-moon-chat';
import RadialOrbitalTimelineDemo from './ui/radial-orbital-timeline-demo';
import AuroraBackground from './ui/aurora-background';
import { ThemeContext } from './ThemeContext';
import HandwrittenNotes from './HandwrittenNotes';

// --- THREE.JS ANIMATED BACKGROUND ---
// AuroraBackground removed (now imported from ./ui/aurora-background)

// --- ADAPTIVE UI COMPONENTS ---
const Card = ({ children, className = "" }) => {
  const { isDark } = useContext(ThemeContext);
  return (
    <div className={`${isDark ? 'bg-slate-900/40 border-slate-800' : 'bg-white/60 border-white/60 shadow-[0_8px_30px_rgb(0,0,0,0.04)]'} backdrop-blur-md border rounded-2xl overflow-hidden transition-all duration-500 hover:scale-[1.02] hover:shadow-2xl ${className}`}>
      {children}
    </div>
  );
};

const Button = ({ children, onClick, variant = "primary", className = "", disabled = false, type = "button" }) => {
  const { isDark } = useContext(ThemeContext);
  const baseStyle = "inline-flex items-center justify-center rounded-lg text-sm font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:opacity-50 disabled:pointer-events-none h-10 px-4 py-2 backdrop-blur-sm hover:scale-[1.05] active:scale-95";
  
  const variants = {
    primary: isDark 
        ? "bg-white text-slate-950 hover:bg-slate-200 focus-visible:ring-white shadow-[0_0_20px_rgba(255,255,255,0.1)] hover:shadow-[0_0_30px_rgba(255,255,255,0.2)]"
        : "bg-indigo-600 text-white hover:bg-indigo-700 focus-visible:ring-indigo-600 shadow-[0_10px_20px_-5px_rgba(79,70,229,0.3)] hover:shadow-[0_15px_30px_-5px_rgba(79,70,229,0.4)]",
    outline: isDark
        ? "bg-white/5 hover:bg-white/10 border border-white/10 text-slate-50 focus-visible:ring-white/20"
        : "bg-slate-900/5 hover:bg-slate-900/10 border border-slate-200 text-slate-900 focus-visible:ring-slate-900/20",
    ghost: isDark
        ? "bg-transparent hover:bg-white/5 text-slate-300 hover:text-white"
        : "bg-transparent hover:bg-slate-100 text-slate-600 hover:text-slate-900"
  };
  
  return (
    <button type={type} onClick={onClick} disabled={disabled} className={`${baseStyle} ${variants[variant]} ${className}`}>
      {children}
    </button>
  );
};

const Input = ({ label, id, ...props }) => {
  const { isDark } = useContext(ThemeContext);
  return (
    <div className="space-y-1.5 w-full">
      {label && <label htmlFor={id} className={`text-sm font-medium leading-none transition-colors ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>{label}</label>}
      <input 
        id={id}
        className={`flex h-11 w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/50 transition-all ${
            isDark 
                ? 'border-slate-700 bg-slate-950/50 text-slate-50 placeholder:text-slate-500 [color-scheme:dark]'
                : 'border-slate-300 bg-white/80 text-slate-900 placeholder:text-slate-400 [color-scheme:light]'
        } hover:border-indigo-500/50`}
        {...props}
      />
    </div>
  );
};


// --- RESOURCES MODAL COMPONENT ---
const ResourcesModal = ({ task, onClose }) => {
    const { isDark } = useContext(ThemeContext);
    const [isLoading, setIsLoading] = useState(true);
    const [resources, setResources] = useState(null);
    const [error, setError] = useState(null);

    useEffect(() => {
        const fetchResources = async () => {
            setIsLoading(true);
            setError(null);
            
            const prompt = `Write comprehensive, structured study notes for the topic: "${task.topic}" under the subject: "${task.subject}". Use HTML tags like <h2>, <h3>, <p>, <ul>, <li>, <strong> for formatting. Make it read like a good textbook summary. Output ONLY raw HTML.`;

            try {
                const res = await fetch('/api/generate', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ action: 'fetchResources', prompt })
                });
                
                if (!res.ok) {
                    const errData = await res.json();
                    if (errData.isQuotaError || errData.error === "QUOTA_EXHAUSTED") {
                        throw new Error("AI Quota Limit Reached. To enable UNLIMITED generation, please add more API keys to your .env.local file (GEMINI_API_KEY_2, 3, etc.).");
                    }
                    throw new Error(errData.message || errData.error || `HTTP ${res.status}`);
                }
                
                const data = await res.json();
                
                // The new backend route natively returns { youtubeQueries, notesHTML } 
                // We no longer need to parse deep Gemini text strings here
                setResources({
                    youtubeQueries: Array.isArray(data.youtubeQueries) ? data.youtubeQueries : [],
                    notesHTML: data.notesHTML || "<p>Failed to generate notes.</p>"
                });
            } catch (err) {
                console.error("Resource generation error:", err);
                setError(err.message || "Failed to generate resources. Please try again.");
            } finally {
                setIsLoading(false);
            }
        };

        fetchResources();
    }, [task]);

    const handleDownloadPDF = () => {
        const element = document.getElementById('resource-notes-content');
        const opt = {
            margin:       0.5,
            filename:     `${task.topic.replace(/[^a-z0-9]/gi, '_').toLowerCase()}_notes.pdf`,
            image:        { type: 'jpeg', quality: 0.98 },
            html2canvas:  { scale: 2, useCORS: true },
            jsPDF:        { unit: 'in', format: 'letter', orientation: 'portrait' }
        };

        if (window.html2pdf) {
            window.html2pdf().set(opt).from(element).save();
        } else {
            const script = document.createElement('script');
            script.src = 'https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js';
            script.onload = () => { window.html2pdf().set(opt).from(element).save(); };
            document.body.appendChild(script);
        }
    };

    const handleDownloadWord = () => {
        if (!resources?.notesHTML) return;
        
        const header = "<html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'><head><meta charset='utf-8'><title>Export HTML to Word Document</title></head><body>";
        const footer = "</body></html>";
        const titleHeader = `<h1 style="text-align: center; color: #4f46e5;">${task.topic}</h1><hr/>`;
        const sourceHTML = header + titleHeader + resources.notesHTML + footer;
        
        const blob = new Blob(['\ufeff', sourceHTML], { type: 'application/msword' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `${task.topic.replace(/[^a-z0-9]/gi, '_').toLowerCase()}_notes.doc`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6 animate-in fade-in duration-300">
            <div className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm" onClick={onClose}></div>
            <div className={`relative w-full max-w-4xl max-h-[90vh] flex flex-col rounded-2xl shadow-2xl border overflow-hidden ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-white border-slate-200'}`}>
                <div className={`px-6 py-4 flex justify-between items-center border-b ${isDark ? 'border-slate-800' : 'border-slate-100'}`}>
                    <div>
                        <span className={`text-xs font-bold tracking-wider uppercase ${isDark ? 'text-indigo-400' : 'text-indigo-600'}`}>{task.subject}</span>
                        <h2 className={`text-xl font-medium mt-1 ${isDark ? 'text-white' : 'text-slate-900'}`}>{task.topic}</h2>
                    </div>
                    <button onClick={onClose} className={`p-2 rounded-lg transition-colors ${isDark ? 'hover:bg-slate-800 text-slate-400 hover:text-white' : 'hover:bg-slate-100 text-slate-500 hover:text-slate-900'}`}>
                        <X className="w-5 h-5" />
                    </button>
                </div>
                <div className="flex-1 overflow-y-auto p-6 custom-scrollbar">
                    {isLoading ? (
                        <div className="flex flex-col items-center justify-center py-20">
                            <CoreSpinLoader />
                            <p className={`font-medium mt-4 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>Consulting Neural Engine...</p>
                            <p className={`text-sm mt-2 ${isDark ? 'text-slate-500' : 'text-slate-500'}`}>Generating custom notes and finding video resources for {task.topic}</p>
                        </div>
                    ) : error ? (
                        <div className={`p-6 border rounded-xl flex items-start gap-4 ${isDark ? 'bg-red-500/10 border-red-500/20 text-red-400' : 'bg-red-50 border-red-200 text-red-700'}`}>
                            <AlertCircle className="w-6 h-6 shrink-0 mt-0.5" />
                            <div>
                                <h3 className="font-medium text-lg mb-1">Generation Failed</h3>
                                <p className="opacity-80">{error}</p>
                            </div>
                        </div>
                    ) : resources && (
                        <div className="space-y-8 animate-in slide-in-from-bottom-4 duration-500">
                            <section>
                                <h3 className={`flex items-center gap-2 text-lg font-medium mb-4 ${isDark ? 'text-white' : 'text-slate-900'}`}>
                                    <Video className="w-5 h-5 text-red-500" /> Suggested Video Lessons
                                </h3>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    {resources.youtubeQueries.map((query, idx) => (
                                        <a key={idx} href={query.searchUrl} target="_blank" rel="noopener noreferrer"
                                           className={`flex items-center justify-between p-4 rounded-xl border transition-all ${isDark ? 'bg-slate-800/50 border-slate-700 hover:bg-slate-800 hover:border-indigo-500/50' : 'bg-slate-50 border-slate-200 hover:bg-white hover:border-indigo-300 hover:shadow-md'}`}
                                        >
                                            <span className={`text-sm font-medium line-clamp-2 pr-4 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>{query.title}</span>
                                            <div className="w-8 h-8 rounded-full bg-red-500/10 text-red-500 flex items-center justify-center shrink-0">
                                                <div className="w-0 h-0 border-t-4 border-t-transparent border-l-[6px] border-l-current border-b-4 border-b-transparent ml-0.5"></div>
                                            </div>
                                        </a>
                                    ))}
                                </div>
                            </section>
                            <section>
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
                                    <h3 className={`flex items-center gap-2 text-lg font-medium ${isDark ? 'text-white' : 'text-slate-900'}`}>
                                        <FileText className="w-5 h-5 text-indigo-500" /> AI Generated Notes
                                    </h3>
                                    <div className="flex items-center gap-2">
                                        <Button variant="outline" onClick={handleDownloadPDF} className={`gap-2 text-xs h-8 px-3 ${isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'}`}>
                                            <FileDown className="w-3.5 h-3.5" /> Save PDF
                                        </Button>
                                        <Button variant="outline" onClick={handleDownloadWord} className={`gap-2 text-xs h-8 px-3 ${isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'}`}>
                                            <Download className="w-3.5 h-3.5" /> Save Word
                                        </Button>
                                    </div>
                                </div>
                                <div 
                                    id="resource-notes-content"
                                    className={`p-6 md:p-8 rounded-xl border prose prose-sm md:prose-base max-w-none ${
                                        isDark 
                                        ? 'bg-slate-950/50 border-slate-800 prose-invert prose-headings:text-slate-200 prose-p:text-slate-400 prose-strong:text-indigo-300 prose-ul:text-slate-400' 
                                        : 'bg-white border-slate-200 prose-slate prose-headings:text-slate-800 prose-p:text-slate-600 prose-strong:text-indigo-600'
                                    }`}
                                    dangerouslySetInnerHTML={{ __html: resources.notesHTML }}
                                />
                            </section>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

// --- ANALYTICS COMPONENT ---
const AnalyticsDashboard = ({ studyPlan }) => {
    const { isDark } = useContext(ThemeContext);
    
    const weeklyData = useMemo(() => {
        if (!studyPlan?.tasks) return [];
        // Group tasks by day Number to simulate progress over time
        const daysMap = new Map();
        studyPlan.tasks.forEach(task => {
            const dayStr = `Day ${task.dayNumber}`;
            if (!daysMap.has(dayStr)) {
                daysMap.set(dayStr, { name: dayStr, scheduled: 0, completed: 0 });
            }
            const current = daysMap.get(dayStr);
            current.scheduled += task.duration;
            if (task.completed) {
                current.completed += task.duration;
            }
        });
        
        return Array.from(daysMap.values()).sort((a,b) => {
             const dayA = parseInt(a.name.split(' ')[1]);
             const dayB = parseInt(b.name.split(' ')[1]);
             return dayA - dayB;
        });
    }, [studyPlan]);

    const stats = useMemo(() => {
        if (!studyPlan) return { totalHours: 0, avgDaily: 0, completionRate: 0 };
        const total = studyPlan.tasks.reduce((sum, t) => sum + t.duration, 0);
        const completed = studyPlan.tasks.filter(t => t.completed).reduce((sum, t) => sum + t.duration, 0);
        const days = new Set(studyPlan.tasks.map(t => t.dayNumber)).size;
        return {
            totalHours: total,
            completedHours: completed,
            avgDaily: days ? (total / days).toFixed(1) : 0,
            completionRate: total ? Math.round((completed / total) * 100) : 0
        };
    }, [studyPlan]);

    if (!studyPlan) {
         return (
             <Card className={`p-12 text-center flex flex-col items-center border-dashed ${isDark ? 'border-slate-700 bg-slate-900/20' : 'border-slate-300 bg-slate-50'}`}>
                <BarChart3 className={`w-12 h-12 mb-4 ${isDark ? 'text-slate-600' : 'text-slate-400'}`} />
                <h3 className={`text-xl font-medium mb-2 ${isDark ? 'text-slate-300' : 'text-slate-800'}`}>No Data Available</h3>
                <p className="text-slate-500 max-w-md">Generate and start working on your study plan to see analytics.</p>
            </Card>
         );
    }

    return (
        <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <Card className="p-6">
                    <p className={`text-sm font-medium ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Total Scheduled Hours</p>
                    <h3 className="text-3xl font-light mt-2">{stats.totalHours}h</h3>
                </Card>
                <Card className="p-6">
                    <p className={`text-sm font-medium ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Daily Average Load</p>
                    <h3 className="text-3xl font-light mt-2">{stats.avgDaily}h / day</h3>
                </Card>
                <Card className="p-6">
                    <p className={`text-sm font-medium ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Volume Completion</p>
                    <h3 className="text-3xl font-light mt-2">{stats.completionRate}%</h3>
                </Card>
            </div>

            <Card className="p-8">
                <h3 className={`font-medium text-lg flex items-center gap-2 mb-8 ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
                    <LineChartIcon className={`w-5 h-5 ${isDark ? 'text-indigo-400' : 'text-indigo-600'}`} /> 
                    Study Load & Completion Timeline
                </h3>
                <div className="h-[400px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={weeklyData} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                            <defs>
                                <linearGradient id="colorScheduled" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="5%" stopColor={isDark ? '#818cf8' : '#6366f1'} stopOpacity={0.3}/>
                                    <stop offset="95%" stopColor={isDark ? '#818cf8' : '#6366f1'} stopOpacity={0}/>
                                </linearGradient>
                                <linearGradient id="colorCompleted" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="5%" stopColor={isDark ? '#34d399' : '#10b981'} stopOpacity={0.3}/>
                                    <stop offset="95%" stopColor={isDark ? '#34d399' : '#10b981'} stopOpacity={0}/>
                                </linearGradient>
                            </defs>
                            <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#334155' : '#e2e8f0'} vertical={false} />
                            <XAxis dataKey="name" stroke={isDark ? '#94a3b8' : '#64748b'} tick={{ fill: isDark ? '#94a3b8' : '#64748b', fontSize: 12 }} tickLine={false} axisLine={false} />
                            <YAxis stroke={isDark ? '#94a3b8' : '#64748b'} tick={{ fill: isDark ? '#94a3b8' : '#64748b', fontSize: 12 }} tickLine={false} axisLine={false} />
                            <Tooltip 
                                contentStyle={{ 
                                    backgroundColor: isDark ? 'rgba(15, 23, 42, 0.9)' : 'rgba(255, 255, 255, 0.9)', 
                                    borderColor: isDark ? '#334155' : '#e2e8f0',
                                    borderRadius: '8px',
                                    color: isDark ? '#f8fafc' : '#0f172a'
                                }} 
                            />
                            <Area type="monotone" dataKey="scheduled" name="Scheduled (h)" stroke={isDark ? '#818cf8' : '#6366f1'} strokeWidth={2} fillOpacity={1} fill="url(#colorScheduled)" />
                            <Area type="monotone" dataKey="completed" name="Completed (h)" stroke={isDark ? '#34d399' : '#10b981'} strokeWidth={2} fillOpacity={1} fill="url(#colorCompleted)" />
                        </AreaChart>
                    </ResponsiveContainer>
                </div>
            </Card>
        </div>
    );
};

// --- DOUBT SOLVER COMPONENT ---
const DoubtSolver = ({ onBack }) => {
    return (
        <div className="max-w-4xl mx-auto w-full flex flex-col gap-4 animate-in fade-in slide-in-from-bottom-4 duration-500">
            <Card className="flex-1 flex flex-col overflow-hidden border-none shadow-[0_0_40px_rgba(0,0,0,0.5)] bg-transparent">
               <RuixenMoonChat />
            </Card>
        </div>
    );
};

// --- PDF ANALYZER COMPONENT ---
const PDFAnalyzer = () => {
    const { isDark } = useContext(ThemeContext);
    const [fileText, setFileText] = useState("");
    const [fileName, setFileName] = useState("");
    const [analysis, setAnalysis] = useState(null);
    const [isLoading, setIsLoading] = useState(false);
    const [loadingStep, setLoadingStep] = useState(0);
    const [error, setError] = useState(null);

    const loadingSteps = [
        "Scanning document structure...",
        "Extracting core semantics...",
        "Synthesizing key themes...",
        "Generating intelligence report...",
        "Finalizing analysis..."
    ];

    useEffect(() => {
        let timer;
        if (isLoading) {
            timer = setInterval(() => {
                setLoadingStep((prev) => (prev < loadingSteps.length - 1 ? prev + 1 : prev));
            }, 2500);
        } else {
            setLoadingStep(0);
        }
        return () => clearInterval(timer);
    }, [isLoading]);

    const handleFileUpload = async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        setFileName(file.name);
        setAnalysis(null);
        setFileText("");
        setError(null);

        if (file.type === 'application/pdf') {
            try {
                // Dynamic import to avoid SSR issues
                const pdfjs = await import('pdfjs-dist');
                pdfjs.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;

                const arrayBuffer = await file.arrayBuffer();
                const pdf = await pdfjs.getDocument({ data: arrayBuffer }).promise;
                let fullText = "";
                for (let i = 1; i <= pdf.numPages; i++) {
                    const page = await pdf.getPage(i);
                    const textContent = await page.getTextContent();
                    const pageText = textContent.items.map(item => item.str).join(" ");
                    fullText += pageText + "\n";
                }
                setFileText(fullText);
            } catch (err) {
                console.error("PDF Error:", err);
                setError("Failed to parse PDF. Please ensure it is not password protected.");
            }
        } else {
            const reader = new FileReader();
            reader.onload = (event) => {
                setFileText(event.target.result);
            };
            reader.readAsText(file);
        }
    };

    const handleAnalyze = async () => {
        if (!fileText.trim()) return;
        setIsLoading(true);
        setError(null);
        setAnalysis(null);

        try {
            const res = await fetch('/api/generate', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: 'analyzePDF', prompt: fileText.slice(0, 8000) }) // Increased limit
            });

            if (!res.ok) {
                const errData = await res.json();
                throw new Error(errData.message || "Failed to analyze.");
            }

            const data = await res.json();
            setAnalysis(data.resultHTML);
        } catch (err) {
            setError(err.message);
        } finally {
            setIsLoading(false);
        }
    };

    const handleDownloadPDF = async () => {
        try {
            const { jsPDF } = await import('jspdf');
            const doc = new jsPDF();
            const content = analysis.replace(/<[^>]*>/g, '\n'); // Strip HTML for simple PDF
            doc.setFontSize(16);
            doc.text("Study Material Intelligence Report", 20, 20);
            doc.setFontSize(12);
            const splitText = doc.splitTextToSize(content, 170);
            doc.text(splitText, 20, 40);
            doc.save(`${fileName}_Analysis.pdf`);
        } catch (err) {
            console.error("Download Error:", err);
        }
    };

    const handleDownloadWord = () => {
        const header = "<html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'><head><meta charset='utf-8'><title>Analysis</title></head><body>";
        const footer = "</body></html>";
        const sourceHTML = header + analysis + footer;
        
        const source = 'data:application/vnd.ms-word;charset=utf-8,' + encodeURIComponent(sourceHTML);
        const fileDownload = document.createElement("a");
        document.body.appendChild(fileDownload);
        fileDownload.href = source;
        fileDownload.download = `${fileName}_Analysis.doc`;
        document.body.removeChild(fileDownload);
    };

    return (
        <div className="max-w-4xl mx-auto w-full animate-in fade-in slide-in-from-bottom-4 duration-500">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <Card className="p-6 md:col-span-1 h-fit">
                    <h3 className="font-medium mb-4 flex items-center gap-2">
                        <FileUp className="w-4 h-4 text-indigo-500" /> Upload Notes
                    </h3>
                    <div className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-colors ${
                        isDark ? 'border-slate-800 hover:border-indigo-500/50' : 'border-slate-200 hover:border-indigo-500/50'
                    } ${fileText && !analysis ? 'bg-indigo-500/5 border-indigo-500/30' : ''}`} onClick={() => document.getElementById('file-input').click()}>
                        <input 
                            id="file-input" 
                            type="file" 
                            className="hidden" 
                            onChange={(e) => {
                                handleFileUpload(e);
                                e.target.value = null; // Clear to allow re-upload of same file
                            }} 
                            accept=".txt,.md,.pdf" 
                        />
                        <FileText className={`w-10 h-10 mx-auto mb-3 transition-opacity ${fileText ? 'opacity-100 text-indigo-500' : 'opacity-30'}`} />
                        <p className="text-xs text-slate-500">{fileName || "Drop notes here or click to browse"}</p>
                        <p className="text-[10px] text-slate-500 mt-2 uppercase tracking-widest font-bold">PDF, TXT, MD</p>
                        {fileText && !analysis && <p className="mt-4 text-[10px] text-indigo-500 font-bold animate-pulse uppercase tracking-widest">Ready to Analyze →</p>}
                        {analysis && <p className="mt-4 text-[10px] text-green-500 font-bold uppercase tracking-widest">Analysis Complete ✓</p>}
                    </div>
                    <Button 
                        onClick={handleAnalyze} 
                        disabled={!fileText || isLoading} 
                        className="w-full mt-6"
                    >
                        {isLoading ? <div className="scale-[0.2] origin-center -my-8 -mx-8"><CoreSpinLoader /></div> : <Sparkles className="w-4 h-4 mr-2" />}
                        Run Intelligence Analysis
                    </Button>
                </Card>

                <Card className="p-8 md:col-span-2 min-h-[500px] flex flex-col">
                    {!analysis && !isLoading && !error && (
                        <div className="flex-1 flex flex-col items-center justify-center text-center opacity-30">
                            <BrainCircuit className="w-16 h-16 mb-4" />
                            <h3 className="text-xl font-medium">Material Intelligence</h3>
                            <p className="max-w-xs mx-auto text-sm">Upload your lecture notes or PDF to extract a professional executive summary and critical revision points.</p>
                        </div>
                    )}

                    {isLoading && (
                        <div className="flex-1 flex flex-col items-center justify-center text-center">
                            <div className="relative mb-8">
                                <CoreSpinLoader />
                            </div>
                            <h3 className="text-xl font-light mb-2">{loadingSteps[loadingStep]}</h3>
                            <div className="flex gap-1">
                                {loadingSteps.map((_, i) => (
                                    <div key={i} className={`w-2 h-2 rounded-full transition-colors duration-500 ${i <= loadingStep ? 'bg-indigo-500' : 'bg-slate-700'}`}></div>
                                ))}
                            </div>
                        </div>
                    )}

                    {error && (
                        <div className="p-4 bg-red-500/10 border border-red-500/20 text-red-500 rounded-lg text-sm flex items-start gap-3">
                            <AlertCircle className="w-5 h-5 shrink-0" />
                            <p>{error}</p>
                        </div>
                    )}

                    {analysis && (
                        <div className="animate-in fade-in slide-in-from-top-4 duration-1000">
                             <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-8 pb-6 border-b border-slate-800 gap-4">
                                <div>
                                    <h3 className="text-2xl font-light tracking-tight">Intelligence Report</h3>
                                    <p className="text-xs text-slate-500 mt-1 uppercase tracking-widest font-bold">{fileName}</p>
                                </div>
                                <div className="flex gap-2">
                                    <Button variant="outline" size="sm" onClick={handleDownloadPDF} className="h-9 px-3 gap-2 text-xs">
                                        <FileDown className="w-3.5 h-3.5" /> PDF
                                    </Button>
                                    <Button variant="outline" size="sm" onClick={handleDownloadWord} className="h-9 px-3 gap-2 text-xs">
                                        <Download className="w-3.5 h-3.5" /> Word
                                    </Button>
                                </div>
                             </div>
                             <div className="prose prose-sm md:prose-base max-w-none prose-invert prose-headings:font-light prose-h2:text-indigo-400 prose-h2:text-xl prose-h2:mt-8 prose-p:text-slate-400 prose-li:text-slate-400" dangerouslySetInnerHTML={{ __html: analysis }} />
                        </div>
                    )}
                </Card>
            </div>
        </div>
    );
};

// --- POMODORO TIMER COMPONENT ---
const PomodoroTimer = () => {
    const { isDark } = useContext(ThemeContext);
    const [timeLeft, setTimeLeft] = useState(25 * 60);
    const [isActive, setIsActive] = useState(false);
    const [type, setType] = useState('work'); // 'work' or 'break'

    useEffect(() => {
        let interval = null;
        if (isActive && timeLeft > 0) {
            interval = setInterval(() => {
                setTimeLeft((prev) => prev - 1);
            }, 1000);
        } else if (timeLeft === 0) {
            clearInterval(interval);
            setIsActive(false);
            const nextType = type === 'work' ? 'break' : 'work';
            const nextTime = nextType === 'work' ? 25 * 60 : 5 * 60;
            setType(nextType);
            setTimeLeft(nextTime);
            // Play notification sound or show alert
            alert(`${type === 'work' ? 'Break' : 'Focus'} time is over! Starting ${nextType} session.`);
        }
        return () => clearInterval(interval);
    }, [isActive, timeLeft, type]);

    const toggleTimer = () => setIsActive(!isActive);
    const resetTimer = () => {
        setIsActive(false);
        setTimeLeft(type === 'work' ? 25 * 60 : 5 * 60);
    };

    const formatTime = (seconds) => {
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
    };

    return (
        <Card className="p-8 max-w-sm mx-auto flex flex-col items-center gap-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
            <div className={`text-xs font-bold uppercase tracking-widest ${type === 'work' ? 'text-indigo-500' : 'text-green-500'}`}>
                {type === 'work' ? 'Focus Session' : 'Rest Break'}
            </div>
            <div className="relative flex items-center justify-center">
                 <svg className="w-48 h-48 -rotate-90">
                    <circle 
                        cx="96" cy="96" r="88" 
                        stroke="currentColor" strokeWidth="8" fill="transparent"
                        className={isDark ? 'text-slate-800' : 'text-slate-100'}
                    />
                    <circle 
                        cx="96" cy="96" r="88" 
                        stroke="currentColor" strokeWidth="8" fill="transparent"
                        strokeDasharray={552.92}
                        strokeDashoffset={552.92 - (552.92 * (timeLeft / (type === 'work' ? 25 * 60 : 5 * 60)))}
                        strokeLinecap="round"
                        className={`transition-all duration-1000 ${type === 'work' ? 'text-indigo-500' : 'text-green-500'}`}
                    />
                </svg>
                <div className="absolute text-4xl font-light tracking-tighter">
                    {formatTime(timeLeft)}
                </div>
            </div>
            <div className="flex gap-4">
                <Button onClick={toggleTimer} variant={isActive ? "outline" : "primary"} className="w-24">
                    {isActive ? <Pause className="w-4 h-4 mr-2" /> : <Play className="w-4 h-4 mr-2" />}
                    {isActive ? 'Pause' : 'Start'}
                </Button>
                <Button onClick={resetTimer} variant="outline" className="w-24">
                    <RotateCcw className="w-4 h-4 mr-2" /> Reset
                </Button>
            </div>
        </Card>
    );
};

// --- QUIZ GENERATOR COMPONENT ---
const QuizGenerator = () => {
    const { isDark } = useContext(ThemeContext);
    const [topic, setTopic] = useState("");
    const [quiz, setQuiz] = useState(null);
    const [isLoading, setIsLoading] = useState(false);
    const [currentStep, setCurrentStep] = useState(0);
    const [score, setScore] = useState(0);
    const [showResults, setShowResults] = useState(false);
    const [selectedOption, setSelectedOption] = useState(null);
    const [error, setError] = useState(null);

    const handleGenerate = async () => {
        if (!topic.trim()) return;
        setIsLoading(true);
        setQuiz(null);
        setError(null);
        setShowResults(false);
        setScore(0);
        setCurrentStep(0);

        try {
            const res = await fetch('/api/generate', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: 'generateQuiz', prompt: topic.trim().slice(0, 6000) })
            });

            const data = await res.json();

            if (!res.ok) {
                if (data.isQuotaError || data.error === "QUOTA_EXHAUSTED") {
                    throw new Error("AI Quota Limit Reached. Please add more API keys to your .env.local file to continue.");
                }
                throw new Error(data.message || `API Error (${res.status})`);
            }

            if (!data.quiz || !Array.isArray(data.quiz) || data.quiz.length === 0) {
                throw new Error("AI returned an unexpected response. Please try again.");
            }

            setQuiz(data.quiz);
        } catch (err) {
            console.error("Quiz generation error:", err);
            setError(err.message || "Failed to generate quiz. Please try again.");
        } finally {
            setIsLoading(false);
        }
    };

    const handleAnswer = (option) => {
        setSelectedOption(option);
        if (option === quiz[currentStep].correctAnswer) {
            setScore(prev => prev + 1);
        }
        
        setTimeout(() => {
            if (currentStep < quiz.length - 1) {
                setCurrentStep(prev => prev + 1);
                setSelectedOption(null);
            } else {
                setShowResults(true);
            }
        }, 1200);
    };

    return (
        <div className="max-w-3xl mx-auto w-full animate-in fade-in slide-in-from-bottom-4 duration-500">
            {!quiz && !isLoading && (
                <Card className="p-12 text-center">
                    <Brain className="w-16 h-16 mx-auto mb-6 text-indigo-500 opacity-50" />
                    <h2 className="text-2xl font-medium mb-4">AI Quiz Master</h2>
                    <p className="text-slate-500 mb-8">Enter a topic or paste your notes to generate a custom practice test.</p>
                    {error && (
                        <div className="mb-6 p-4 bg-red-500/10 border border-red-500/20 text-red-400 rounded-lg text-sm flex items-start gap-3 text-left max-w-md mx-auto">
                            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                            <p>{error}</p>
                        </div>
                    )}
                    <div className="flex gap-2 max-w-md mx-auto">
                        <Input 
                            value={topic} 
                            onChange={(e) => setTopic(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && handleGenerate()}
                            placeholder="e.g. Photosynthesis, Binary Search..."
                        />
                        <Button onClick={handleGenerate} disabled={!topic.trim()}>Generate</Button>
                    </div>
                </Card>
            )}

            {isLoading && (
                <div className="py-20 text-center flex flex-col items-center">
                    <CoreSpinLoader />
                    <p className="font-medium mt-4">Fabricating questions from the ether...</p>
                </div>
            )}

            {quiz && !showResults && (
                <Card className="p-8">
                    <div className="flex justify-between items-center mb-8">
                        <span className="text-sm font-medium text-slate-500">Question {currentStep + 1} of {quiz.length}</span>
                        <div className="w-32 h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                            <div className="h-full bg-indigo-500 transition-all duration-500" style={{ width: `${((currentStep + 1) / quiz.length) * 100}%` }}></div>
                        </div>
                    </div>
                    <h3 className="text-xl font-medium mb-8">{quiz[currentStep].question}</h3>
                    <div className="grid grid-cols-1 gap-3">
                        {quiz[currentStep].options.map((option, i) => (
                            <button
                                key={i}
                                onClick={() => handleAnswer(option)}
                                disabled={selectedOption !== null}
                                className={`p-4 rounded-xl border text-left transition-all ${
                                    selectedOption === option 
                                        ? (option === quiz[currentStep].correctAnswer ? 'bg-green-500/10 border-green-500 text-green-500' : 'bg-red-500/10 border-red-500 text-red-500')
                                        : (selectedOption !== null && option === quiz[currentStep].correctAnswer ? 'bg-green-500/10 border-green-500 text-green-500' : 'hover:border-indigo-500 dark:border-slate-800')
                                }`}
                            >
                                {option}
                            </button>
                        ))}
                    </div>
                    {selectedOption && (
                        <div className="mt-8 p-4 bg-indigo-500/5 border border-indigo-500/10 rounded-lg animate-in fade-in slide-in-from-top-2">
                            <p className="text-xs font-bold text-indigo-400 uppercase tracking-widest mb-1">Explanation</p>
                            <p className="text-sm text-slate-500">{quiz[currentStep].explanation}</p>
                        </div>
                    )}
                </Card>
            )}

            {showResults && (
                <Card className="p-12 text-center">
                    <div className="w-24 h-24 rounded-full bg-indigo-500/10 flex items-center justify-center mx-auto mb-6">
                        <Trophy className="w-12 h-12 text-indigo-500" />
                    </div>
                    <h2 className="text-3xl font-medium mb-2">Quiz Complete!</h2>
                    <p className="text-slate-500 mb-8">You scored {score} out of {quiz.length}</p>
                    <div className="flex gap-4 justify-center">
                        <Button onClick={() => setQuiz(null)}>Try Another</Button>
                        <Button variant="outline" onClick={handleGenerate}>Restart This Topic</Button>
                    </div>
                </Card>
            )}
        </div>
    );
};

// --- PERFORMANCE PREDICTION COMPONENT ---
const PerformancePrediction = ({ studyPlan }) => {
    const { isDark } = useContext(ThemeContext);
    const [prediction, setPrediction] = useState(null);
    const [isLoading, setIsLoading] = useState(false);

    const handlePredict = async () => {
        if (!studyPlan) return;
        setIsLoading(true);
        try {
            const stats = {
                totalTasks: studyPlan.tasks.length,
                completedTasks: studyPlan.tasks.filter(t => t.completed).length,
                totalHours: studyPlan.tasks.reduce((acc, t) => acc + t.duration, 0),
                completedHours: studyPlan.tasks.filter(t => t.completed).reduce((acc, t) => acc + t.duration, 0)
            };
            const prompt = JSON.stringify(stats);
            const res = await fetch('/api/generate', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: 'predictPerformance', prompt })
            });
            if (!res.ok) {
                const errData = await res.json();
                if (errData.isQuotaError || errData.error === "QUOTA_EXHAUSTED") {
                    throw new Error("AI Quota Limit Reached. Add more keys for unlimited access.");
                }
                throw new Error(errData.message || "Prediction failed");
            }
            const data = await res.json();
            setPrediction(data);
        } catch (err) {
            console.error(err);
            setPrediction({ error: err.message });
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <Card className="p-8">
            <div className="flex items-center justify-between mb-8">
                <h3 className="text-xl font-light">Neural Score Predictor</h3>
                <Button onClick={handlePredict} disabled={isLoading || !studyPlan}>
                    {isLoading ? <div className="scale-[0.2] origin-center -my-8 -mx-8"><CoreSpinLoader /></div> : <Sparkles className="w-4 h-4 mr-2" />}
                    Analyze Momentum
                </Button>
            </div>

            {!prediction ? (
                <div className="text-center py-10 opacity-30">
                    <Target className="w-12 h-12 mx-auto mb-4" />
                    <p>Click analyze to predict your exam performance based on current study patterns.</p>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8 animate-in fade-in duration-700">
                    <div className="flex flex-col items-center justify-center p-6 bg-indigo-500/5 rounded-2xl border border-indigo-500/10">
                        {prediction.error ? (
                            <div className="text-center text-red-500 text-sm">
                                <AlertCircle className="w-8 h-8 mx-auto mb-2 opacity-50" />
                                {prediction.error}
                            </div>
                        ) : (
                            <>
                                <span className="text-sm font-bold text-indigo-400 uppercase tracking-widest mb-2">Projected Grade</span>
                                <div className="text-6xl font-black text-indigo-500">{prediction.predictedGrade}</div>
                                <div className="mt-4 flex items-center gap-2">
                                    <div className="w-32 h-1.5 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                                        <div className="h-full bg-indigo-500" style={{ width: `${prediction.confidenceScore || 0}%` }}></div>
                                    </div>
                                    <span className="text-xs text-slate-500">{prediction.confidenceScore || 0}% Confidence</span>
                                </div>
                            </>
                        )}
                    </div>
                    <div>
                        <div className="mb-6">
                            <h4 className="text-sm font-bold uppercase tracking-widest text-slate-500 mb-3">Priority Weak Points</h4>
                            <div className="flex flex-wrap gap-2">
                                {prediction.weakSubjects.map((s, i) => (
                                    <span key={i} className="px-3 py-1 bg-red-500/10 text-red-500 text-xs rounded-full border border-red-500/20">{s}</span>
                                ))}
                            </div>
                        </div>
                        <div>
                            <h4 className="text-sm font-bold uppercase tracking-widest text-slate-500 mb-3">AI Recommendations</h4>
                            <ul className="space-y-2">
                                {prediction.improvementTips.map((tip, i) => (
                                    <li key={i} className="flex items-start gap-2 text-sm text-slate-400">
                                        <div className="w-1.5 h-1.5 rounded-full bg-indigo-500 mt-1.5 shrink-0" />
                                        {tip}
                                    </li>
                                ))}
                            </ul>
                        </div>
                    </div>
                </div>
            )}
        </Card>
    );
};

// --- MAIN APPLICATION LOGIC ---
function StudyPlanner({ initialTab = 'overview', onBack, stats, setStats }) {
  const { isDark, toggleDark } = useContext(ThemeContext);
  const [activeTab, setActiveTab] = useState(initialTab);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState(null);
  const [resourceTask, setResourceTask] = useState(null);
  
  // Sync activeTab with prop
  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);
  
  const [studyPlan, setStudyPlan] = useState(null);
  const [topic, setTopic] = useState("");
  const [days, setDays] = useState("");
  const [hours, setHours] = useState("");
  const [startDate, setStartDate] = useState(new Date().toISOString().split('T')[0]);
  const [expertiseLevel, setExpertiseLevel] = useState("Beginner");
  const [studyIntensity, setStudyIntensity] = useState("Balanced");
  
  // Hardcoded user ID for demo purposes. In a real app, use Firebase Auth.
  const USER_ID = "demo_user_123";

  // Load from Firebase on mount
  useEffect(() => {
    const fetchData = async () => {
      try {
        if (!db) {
            // Silently fallback without throwing to prevent Next.js error overlays
            const saved = localStorage.getItem('starfallStudyPlan');
            if (saved) setStudyPlan(JSON.parse(saved));
            return;
        }
        const docRef = doc(db, "studyPlans", USER_ID);
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
          setStudyPlan(docSnap.data().plan);
        } else {
          // Fallback to local storage if not in firebase
          const saved = localStorage.getItem('starfallStudyPlan');
          if (saved) setStudyPlan(JSON.parse(saved));
        }
      } catch (err) {
          // Use console.warn instead of console.error to avoid Next.js dev overlay
          console.warn("Firebase fetch skipped or failed, using local storage.");
          const saved = localStorage.getItem('starfallStudyPlan');
          if (saved) setStudyPlan(JSON.parse(saved));
      }
    };
    fetchData();
  }, []);

  // Save to Firebase and LocalStorage when studyPlan changes
  useEffect(() => {
    if (studyPlan) {
      localStorage.setItem('starfallStudyPlan', JSON.stringify(studyPlan));
      // Save it to firestore silently if available
      try {
          if (db) {
              setDoc(doc(db, "studyPlans", USER_ID), {
                  plan: studyPlan,
                  lastUpdated: new Date().toISOString()
              }, { merge: true });
          }
      } catch (err) {
          console.error("Error saving to Firebase", err);
      }
    }
  }, [studyPlan]);

  const handleGeneratePlan = async (e) => {
    e.preventDefault();
    if (!topic.trim() || !days || !hours) {
        setError("Please fill in all required fields.");
        return;
    }

    setIsGenerating(true);
    setError(null);
    
    const subjects = topic;
    const planDays = days;
    const dailyHours = hours;

    const prompt = `Create a highly structured, balanced, and detailed daily study plan for the following topic: ${topic}. 
    My current expertise level is: ${expertiseLevel}.
    I want a ${studyIntensity} study intensity.
    The plan MUST span exactly ${days} days, starting from ${startDate}.
    I can dedicate a MAXIMUM of ${hours} hours per day to studying. YOU MUST NOT EXCEED THIS LIMIT per day.
    
    CRITICAL INSTRUCTIONS:
    1. Tailor the depth of content to a ${expertiseLevel} level.
    2. Adjust the workload density for a ${studyIntensity} pace.
    3. Balance the daily workload. Mix heavy/complex topics with lighter review sessions.
    4. Ensure the total duration of tasks for any single day NEVER exceeds ${hours} hours.
    `;

    const schema = {
        type: "object",
        properties: {
            title: { type: "string", description: "A catchy educational title for the plan" },
            totalDays: { type: "number" },
            tasks: {
                type: "array",
                items: {
                    type: "object",
                    properties: {
                        id: { type: "string" },
                        dayNumber: { type: "number" },
                        subject: { type: "string" },
                        topic: { type: "string" },
                        duration: { type: "number", description: "in hours, e.g., 1.5, 2.0" },
                        priority: { type: "string", enum: ["High", "Medium", "Low"], description: "Priority based on date and importance" },
                        completed: { type: "boolean" }
                    }
                }
            }
        },
        required: ["title", "totalDays", "tasks"]
    };

    try {
      const res = await fetch('/api/generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'generatePlan', prompt, schema })
      });

      if (!res.ok) {
          const errData = await res.json();
          if (errData.isQuotaError) {
              throw new Error("AI Quota Limit Reached. To enable UNLIMITED generation, please add more API keys to your .env.local file (GEMINI_API_KEY_2, 3, etc.).");
          }
          throw new Error(errData.message || errData.error || `HTTP ${res.status}`);
      }

      const planData = await res.json();
      
      if (!planData || !Array.isArray(planData.tasks)) {
          throw new Error("AI returned malformed data (missing task list). Please try generating again.");
      }
      
      planData.tasks = planData.tasks.map(t => ({
          ...t,
          id: t.id || Math.random().toString(36).substring(7),
          completed: !!t.completed
      }));

      setStudyPlan(planData);

    } catch (err) {
      console.error("Plan generation error:", err);
      // Clean up the error message for the UI
      const displayError = err.message.includes("Unexpected token") 
          ? "AI returned an invalid layout. Please click Generate again." 
          : err.message;
      setError(`Error: ${displayError}`);
    } finally {
      setIsGenerating(false);
    }
  };

  const toggleTaskCompletion = (taskId) => {
    setStudyPlan(prev => ({
      ...prev,
      tasks: prev.tasks.map(t => t.id === taskId ? { ...t, completed: !t.completed } : t)
    }));
  };
  const planAnalytics = useMemo(() => {
    if (!studyPlan || !Array.isArray(studyPlan.tasks)) return { progress: 0, completedHours: 0, totalHours: 0, nextTask: null, totalTasks: 0, completedTasks: 0 };
    
    const tasks = studyPlan.tasks;
    const total = tasks.length;
    const completed = tasks.filter(t => t.completed).length;
    const totalHours = tasks.reduce((acc, t) => acc + t.duration, 0);
    const completedHours = tasks.filter(t => t.completed).reduce((acc, t) => acc + t.duration, 0);
    const nextTask = tasks.find(t => !t.completed);

    return {
      progress: total === 0 ? 0 : Math.round((completed / total) * 100),
      totalTasks: total,
      completedTasks: completed,
      totalHours,
      completedHours,
      nextTask
    };
  }, [studyPlan]);

  return (
    <div className={`transition-colors duration-700 font-sans min-h-screen overflow-x-hidden selection:bg-indigo-500/30 ${isDark ? 'bg-slate-950 text-slate-50' : 'bg-slate-50 text-slate-900'}`}>
        <style>{`
            @keyframes float {
                0%, 100% { transform: translateY(0px) rotate(0deg); }
                33% { transform: translateY(-15px) rotate(1deg); }
                66% { transform: translateY(-5px) rotate(-1deg); }
            }
            .float-animation { 
                animation: float 4s ease-in-out infinite; 
                filter: drop-shadow(0 0 20px rgba(99, 102, 241, 0.2));
            }
            ::-webkit-scrollbar { width: 8px; }
            ::-webkit-scrollbar-track { background: ${isDark ? '#020617' : '#f8fafc'}; }
            ::-webkit-scrollbar-thumb { background: ${isDark ? '#1e293b' : '#cbd5e1'}; border-radius: 4px; }
            ::-webkit-scrollbar-thumb:hover { background: ${isDark ? '#334155' : '#94a3b8'}; }
            .prose h2 { font-size: 1.5em; margin-top: 1.5em; margin-bottom: 0.5em; font-weight: 600; line-height: 1.3; }
            .prose h3 { font-size: 1.25em; margin-top: 1.2em; margin-bottom: 0.5em; font-weight: 600; }
            .prose p { margin-top: 0.8em; margin-bottom: 0.8em; line-height: 1.6; }
            .prose ul { margin-top: 0.5em; margin-bottom: 0.5em; padding-left: 1.5em; list-style-type: disc; }
            .prose li { margin-top: 0.25em; margin-bottom: 0.25em; line-height: 1.6; }
            .prose strong { font-weight: 600; }
        `}</style>

        <div className={`pt-24 pb-12 px-4 md:px-8 transition-colors duration-500`}>
            <div className="max-w-7xl mx-auto">
                {activeTab === 'overview' && (
                    <div className="space-y-12 animate-in fade-in slide-in-from-bottom-4 duration-500">
                        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
                            <div>
                                <h2 className={`text-3xl md:text-5xl font-bold tracking-tight mb-2 ${isDark ? 'text-white' : 'text-slate-900'}`}>Academic Dashboard</h2>
                                <p className={`${isDark ? 'text-slate-400' : 'text-slate-500'} text-lg`}>Welcome back! Here's your current learning velocity.</p>
                            </div>
                            <div className="flex items-center gap-4">
                                <Button onClick={() => setActiveTab('planner')} variant="primary" className="gap-2">
                                    <Sparkles className="w-5 h-5" /> Generate New Plan
                                </Button>
                            </div>
                        </div>
                        
                        <AnalyticsDashboard studyPlan={studyPlan} />
                        
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                            <PerformancePrediction studyPlan={studyPlan} />
                            <Card className="p-8 flex flex-col items-center justify-center text-center">
                                <Zap className="w-12 h-12 text-indigo-500 mb-4" />
                                <h3 className="text-xl font-bold mb-2">Deep Work session</h3>
                                <p className="text-slate-500 mb-6">Ready for a focus sprint? Start your Pomodoro timer now.</p>
                                <Button onClick={() => setActiveTab('timer')} variant="outline">Open Focus Mode</Button>
                            </Card>
                        </div>
                    </div>
                )}

                {activeTab === 'planner' && (
                    <section id="planner" className="animate-in fade-in slide-in-from-bottom-4 duration-500">
                        <div className="mb-10 text-center">
                            <h2 className="text-4xl md:text-6xl font-bold tracking-tight mb-4 text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 to-purple-400">Intelligence Architect</h2>
                            <p className={`text-xl font-light ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Design your optimal learning roadmap with neural enhancement.</p>
                        </div>
                        
                        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                            <Card className={`p-8 lg:sticky lg:top-24 h-fit border-0 shadow-2xl ${isDark ? 'bg-slate-900/60 backdrop-blur-xl' : 'bg-white/80 backdrop-blur-xl'}`}>
                                <div className="mb-8 p-4 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 flex items-center gap-3">
                                    <div className="w-10 h-10 rounded-xl bg-indigo-500 flex items-center justify-center text-white shadow-lg shadow-indigo-500/20">
                                        <BookMarked className="w-5 h-5" />
                                    </div>
                                    <div>
                                        <h3 className="text-sm font-bold tracking-tight">Professional Info</h3>
                                        <p className="text-[10px] text-slate-500 uppercase tracking-widest font-bold">Configure your plan parameters</p>
                                    </div>
                                </div>

                                {error && (
                                    <div className={`mb-6 p-4 border rounded-xl flex items-start gap-3 text-sm backdrop-blur-sm ${isDark ? 'bg-red-500/10 text-red-400 border-red-500/20' : 'bg-red-50 text-red-700 border-red-200'}`}>
                                        <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
                                        <p>{error}</p>
                                    </div>
                                )}
                                
                                <form onSubmit={handleGeneratePlan} className="space-y-6">
                                    <div className="space-y-4">
                                        <div className="relative group">
                                            <label className="text-xs font-bold uppercase tracking-widest text-slate-500 mb-2 block flex items-center gap-2">
                                                <Target className="w-3.5 h-3.5 text-indigo-500" /> Topic or Subject
                                            </label>
                                            <Input 
                                                id="topic" 
                                                placeholder="e.g., Quantum Physics or Organic Chemistry" 
                                                value={topic} 
                                                onChange={(e) => setTopic(e.target.value)} 
                                                required 
                                                className="bg-slate-800/50 border-slate-700/50"
                                            />
                                        </div>

                                        <div className="grid grid-cols-2 gap-4">
                                            <div className="relative">
                                                <label className="text-xs font-bold uppercase tracking-widest text-slate-500 mb-2 block flex items-center gap-2">
                                                    <Calendar className="w-3.5 h-3.5 text-indigo-500" /> Start Date
                                                </label>
                                                <input 
                                                    type="date"
                                                    value={startDate}
                                                    onChange={(e) => setStartDate(e.target.value)}
                                                    className={`w-full h-10 px-3 rounded-lg text-sm border focus:outline-none focus:ring-2 focus:ring-indigo-500/50 transition-all ${
                                                        isDark ? 'bg-slate-800/50 border-slate-700/50 text-white' : 'bg-white border-slate-200 text-slate-900'
                                                    }`}
                                                />
                                            </div>
                                            <div className="relative">
                                                <label className="text-xs font-bold uppercase tracking-widest text-slate-500 mb-2 block flex items-center gap-2">
                                                    <Brain className="w-3.5 h-3.5 text-indigo-500" /> Expertise
                                                </label>
                                                <select
                                                    value={expertiseLevel}
                                                    onChange={(e) => setExpertiseLevel(e.target.value)}
                                                    className={`w-full h-10 px-3 rounded-lg text-sm border focus:outline-none focus:ring-2 focus:ring-indigo-500/50 transition-all cursor-pointer ${
                                                        isDark ? 'bg-slate-800/50 border-slate-700/50 text-white' : 'bg-white border-slate-200 text-slate-900'
                                                    }`}
                                                >
                                                    <option>Beginner</option>
                                                    <option>Intermediate</option>
                                                    <option>Advanced</option>
                                                    <option>Expert</option>
                                                </select>
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-2 gap-4">
                                            <div className="relative">
                                                <label className="text-xs font-bold uppercase tracking-widest text-slate-500 mb-2 block flex items-center gap-2">
                                                    <Zap className="w-3.5 h-3.5 text-indigo-500" /> Plan Span (Days)
                                                </label>
                                                <Input 
                                                    type="number" min="1" max="30" 
                                                    value={days} onChange={(e) => setDays(e.target.value)} 
                                                    required 
                                                    className="bg-slate-800/50 border-slate-700/50"
                                                />
                                            </div>
                                            <div className="relative">
                                                <label className="text-xs font-bold uppercase tracking-widest text-slate-500 mb-2 block flex items-center gap-2">
                                                    <Clock className="w-3.5 h-3.5 text-indigo-500" /> Daily Hours
                                                </label>
                                                <Input 
                                                    type="number" min="1" max="12" 
                                                    value={hours} onChange={(e) => setHours(e.target.value)} 
                                                    required 
                                                    className="bg-slate-800/50 border-slate-700/50"
                                                />
                                            </div>
                                        </div>

                                        <div className="relative">
                                            <label className="text-xs font-bold uppercase tracking-widest text-slate-500 mb-2 block flex items-center gap-2">
                                                <Sparkles className="w-3.5 h-3.5 text-indigo-500" /> Study Intensity
                                            </label>
                                            <div className={`grid grid-cols-3 gap-2 p-1 rounded-xl ${isDark ? 'bg-slate-800/50 border border-slate-700/50' : 'bg-slate-100/50 border border-slate-200'}`}>
                                                {['Relaxed', 'Balanced', 'Aggressive'].map(mode => (
                                                    <button
                                                        key={mode}
                                                        type="button"
                                                        onClick={() => setStudyIntensity(mode)}
                                                        className={`py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-tighter transition-all ${
                                                            studyIntensity === mode 
                                                            ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-500/20' 
                                                            : 'text-slate-500 hover:text-indigo-400'
                                                        }`}
                                                    >
                                                        {mode}
                                                    </button>
                                                ))}
                                            </div>
                                        </div>
                                    </div>

                                    <Button type="submit" disabled={isGenerating} className="w-full h-14 text-sm font-bold uppercase tracking-widest rounded-2xl shadow-xl shadow-indigo-600/20 group hover:scale-[1.02] active:scale-95 transition-all">
                                        {isGenerating ? (
                                            <div className="flex items-center gap-3">
                                                <Loader2 className="w-5 h-5 animate-spin" />
                                                Architecting Plan...
                                            </div>
                                        ) : (
                                            <div className="flex items-center gap-3">
                                                <Sparkles className="w-5 h-5 group-hover:rotate-12 transition-transform" />
                                                Generate Intelligence Plan
                                            </div>
                                        )}
                                    </Button>
                                </form>
                            </Card>

                            <div className="lg:col-span-2">
                                {!studyPlan && !isGenerating ? (
                                    <Card className={`p-20 text-center flex flex-col items-center border-dashed ${isDark ? 'border-slate-800 bg-slate-900/10' : 'border-slate-200 bg-slate-50'}`}>
                                        <Calendar className={`w-16 h-16 mb-6 ${isDark ? 'text-slate-700' : 'text-slate-300'}`} />
                                        <h3 className="text-2xl font-medium mb-3">No Active Plan</h3>
                                        <p className="text-slate-500 max-w-sm">Define your study goals to generate a comprehensive, AI-optimized schedule.</p>
                                    </Card>
                                ) : isGenerating ? (
                                    <Card className="p-20 flex flex-col items-center justify-center min-h-[400px]">
                                        <CoreSpinLoader />
                                        <h3 className="text-2xl font-light mt-8 animate-pulse text-indigo-400">Synthesizing Neural Roadmap...</h3>
                                        <p className="text-slate-500 mt-2">Our AI is analyzing your topic and optimizing for maximum retention.</p>
                                    </Card>
                                ) : (
                                    <div className={`space-y-6 relative before:absolute before:inset-0 before:ml-5 before:-translate-x-px md:before:mx-auto md:before:translate-x-0 before:h-full before:w-px before:bg-gradient-to-b before:from-transparent before:to-transparent ${isDark ? 'before:via-slate-800' : 'before:via-slate-300'}`}>
                                        {Object.entries(
                                            (studyPlan?.tasks || []).reduce((acc, task) => {
                                                (acc[task.dayNumber] = acc[task.dayNumber] || []).push(task);
                                                return acc;
                                            }, {})
                                        ).map(([dayNumber, dayTasks]) => (
                                            <div key={dayNumber} className="relative flex items-center justify-between md:justify-normal md:odd:flex-row-reverse group is-active">
                                                <div className={`flex items-center justify-center w-10 h-10 rounded-full border shadow shrink-0 md:order-1 md:group-odd:-translate-x-1/2 md:group-even:translate-x-1/2 z-10 relative transition-colors ${isDark ? 'border-slate-700 bg-slate-900 text-slate-400' : 'border-slate-300 bg-white text-slate-600'}`}>
                                                    <span className="text-xs font-bold">{dayNumber}</span>
                                                </div>
                                                
                                                <Card className={`w-[calc(100%-4rem)] md:w-[calc(50%-2.5rem)] transition-colors ${isDark ? 'hover:border-slate-700' : 'hover:border-slate-300'}`}>
                                                    <div className={`border-b px-5 py-3 flex justify-between items-center ${isDark ? 'bg-slate-800/30 border-slate-800/50' : 'bg-slate-50/50 border-slate-200/50'}`}>
                                                        <h3 className={`text-sm font-semibold tracking-wider uppercase ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>Day {dayNumber}</h3>
                                                        <span className="text-xs text-slate-500 font-medium">
                                                            {dayTasks.reduce((acc, t) => acc + t.duration, 0)}h Total
                                                        </span>
                                                    </div>
                                                    <div className={`divide-y ${isDark ? 'divide-slate-800/50' : 'divide-slate-100'}`}>
                                                        {dayTasks.map(task => (
                                                            <div key={task.id} className={`p-5 flex flex-col gap-2 transition-all ${isDark ? 'hover:bg-slate-800/20' : 'hover:bg-slate-50/50'} ${task.completed ? 'opacity-50 grayscale' : ''}`}>
                                                                <div className="flex items-start gap-4">
                                                                    <button onClick={() => toggleTaskCompletion(task.id)} className={`mt-0.5 flex-shrink-0 transition-colors focus:outline-none ${isDark ? 'text-slate-600 hover:text-indigo-400' : 'text-slate-400 hover:text-indigo-600'}`}>
                                                                        {task.completed ? <CheckCircle2 className={`w-5 h-5 ${isDark ? 'text-indigo-500' : 'text-indigo-600'}`} /> : <Circle className="w-5 h-5" />}
                                                                    </button>
                                                                    <div className="flex-1">
                                                                        <div className="flex items-center justify-between gap-2 mb-1">
                                                                            <span className={`text-xs font-semibold tracking-wider uppercase ${isDark ? 'text-indigo-400' : 'text-indigo-600'}`}>{task.subject}</span>
                                                                            {task.priority && (
                                                                                <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${
                                                                                    task.priority === 'High' ? 'bg-red-500/10 text-red-500' :
                                                                                    task.priority === 'Medium' ? 'bg-orange-500/10 text-orange-500' :
                                                                                    'bg-blue-500/10 text-blue-500'
                                                                                }`}>
                                                                                    {task.priority}
                                                                                </span>
                                                                            )}
                                                                        </div>
                                                                        <p className={`text-base font-medium leading-snug ${isDark ? 'text-slate-200' : 'text-slate-800'} ${task.completed ? 'line-through opacity-70' : ''}`}>{task.topic}</p>
                                                                        <div className="flex items-center gap-4 mt-2">
                                                                            <div className={`flex items-center gap-1.5 text-xs ${isDark ? 'text-slate-500' : 'text-slate-500'}`}>
                                                                                <Clock className="w-3.5 h-3.5" /> {task.duration}h
                                                                            </div>
                                                                            <button onClick={() => setResourceTask(task)} className={`flex items-center gap-1 text-xs font-medium ${isDark ? 'text-indigo-400 hover:text-indigo-300' : 'text-indigo-600 hover:text-indigo-500'}`}>
                                                                                <Video className="w-3.5 h-3.5" /> Resources
                                                                            </button>
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        ))}
                                                    </div>
                                                </Card>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>
                    </section>
                )}

                {activeTab === 'analyzer' && (
                    <section id="analyzer" className="animate-in fade-in slide-in-from-bottom-4 duration-500">
                        <div className="mb-10 text-center">
                            <h2 className="text-4xl md:text-6xl font-bold tracking-tight mb-4 text-transparent bg-clip-text bg-gradient-to-r from-emerald-400 to-teal-400">Material Intelligence</h2>
                            <p className={`text-xl font-light ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Upload PDFs or notes to extract executive summaries and key insights.</p>
                        </div>
                        <PDFAnalyzer />
                    </section>
                )}

                {activeTab === 'quiz' && (
                    <section id="quiz" className="animate-in fade-in slide-in-from-bottom-4 duration-500">
                        <div className="mb-10 text-center">
                            <h2 className="text-4xl md:text-6xl font-bold tracking-tight mb-4 text-transparent bg-clip-text bg-gradient-to-r from-amber-400 to-orange-400">Adaptive Quiz Engine</h2>
                            <p className={`text-xl font-light ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Test your knowledge with AI-generated practice exams that adapt to your level.</p>
                        </div>
                        <QuizGenerator />
                    </section>
                )}

                {activeTab === 'doubts' && (
                    <section id="doubts" className="animate-in fade-in slide-in-from-bottom-4 duration-500">
                        <div className="mb-10 text-center">
                            <h2 className="text-4xl md:text-6xl font-bold tracking-tight mb-4 text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-indigo-400">Neuro-Chat Tutor</h2>
                            <p className={`text-xl font-light ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Get instant explanations and solve doubts with your 24/7 AI learning assistant.</p>
                        </div>
                        <DoubtSolver />
                    </section>
                )}

                {activeTab === 'analytics' && (
                    <section id="analytics" className="animate-in fade-in slide-in-from-bottom-4 duration-500">
                        <div className="mb-10 text-center">
                            <h2 className="text-4xl md:text-6xl font-bold tracking-tight mb-4 text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-fuchsia-400">Progress Analytics</h2>
                            <p className={`text-xl font-light ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Visualize your learning velocity and predict your academic outcomes.</p>
                        </div>
                        <AnalyticsDashboard studyPlan={studyPlan} />
                        <div className="mt-12">
                            <PerformancePrediction studyPlan={studyPlan} />
                        </div>
                    </section>
                )}

                {activeTab === 'notes' && (
                    <section id="notes" className="animate-in fade-in slide-in-from-bottom-4 duration-500">
                        <div className="mb-10 text-center">
                            <h2 className="text-4xl md:text-6xl font-bold tracking-tight mb-4 text-transparent bg-clip-text bg-gradient-to-r from-amber-400 to-yellow-300" style={{ fontFamily: "'Caveat', cursive" }}>Handwritten Notes</h2>
                            <p className={`text-xl font-light ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>AI-generated professor-style handwritten notes for any topic ✍️</p>
                        </div>
                        <HandwrittenNotes />
                    </section>
                )}

                {activeTab === 'timer' && (
                    <section id="timer" className="animate-in fade-in slide-in-from-bottom-4 duration-500">
                        <div className="mb-10 text-center">
                            <h2 className="text-4xl md:text-6xl font-bold tracking-tight mb-4 text-transparent bg-clip-text bg-gradient-to-r from-rose-400 to-pink-400">Deep Work Timer</h2>
                            <p className={`text-xl font-light ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Maximize cognitive focus using the optimized Pomodoro methodology.</p>
                        </div>
                        <PomodoroTimer />
                    </section>
                )}

            </div>
        </div>

        {/* Resources Modal (Conditional) */}
        {resourceTask && (
            <ResourcesModal task={resourceTask} onClose={() => setResourceTask(null)} />
        )}
    </div>
  );
}

export default StudyPlanner;
