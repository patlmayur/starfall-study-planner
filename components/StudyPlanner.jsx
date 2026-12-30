"use client";

import React, { useState, useEffect, useMemo, useRef, useContext } from 'react';
import { db } from '../lib/firebase';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import {
    LayoutDashboard, Calendar, BookOpen, CheckCircle2,
    Circle, Clock, Sparkles, BarChart3, Target, BookMarked,
    Loader2, AlertCircle, Sun, Moon, FileText, Video, Download, X, FileDown,
    LineChart as LineChartIcon, Pause, Play, RotateCcw, Trophy, Brain, Zap, Timer,
    Users, Link2, ExternalLink, CalendarDays, Mic, Plus, Copy,
    Camera, CameraOff, ShieldAlert, ShieldCheck, Maximize2, AlertTriangle, Check
} from 'lucide-react';
import {
    LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, AreaChart, Area
} from 'recharts';
import { FileUp, MessageSquare, Send, BrainCircuit, Lightbulb, Home, CheckCircle, CloudUpload, ArrowRight, GraduationCap, NotebookTabs } from 'lucide-react';
import { CoreSpinLoader } from './ui/core-spin-loader';
import RuixenMoonChat from './ui/ruixen-moon-chat';
import RadialOrbitalTimelineDemo from './ui/radial-orbital-timeline-demo';
import AuroraBackground from './ui/aurora-background';
import { ThemeContext } from './ThemeContext';
import HandwrittenNotes from './HandwrittenNotes';
import LiveStudyRoom from './LiveStudyRoom';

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
                className={`flex h-11 w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/50 transition-all ${isDark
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
            margin: 0.5,
            filename: `${task.topic.replace(/[^a-z0-9]/gi, '_').toLowerCase()}_notes.pdf`,
            image: { type: 'jpeg', quality: 0.98 },
            html2canvas: { scale: 2, useCORS: true },
            jsPDF: { unit: 'in', format: 'letter', orientation: 'portrait' }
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
                                    className={`p-6 md:p-8 rounded-xl border prose prose-sm md:prose-base max-w-none ${isDark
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

        return Array.from(daysMap.values()).sort((a, b) => {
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
                                    <stop offset="5%" stopColor={isDark ? '#818cf8' : '#6366f1'} stopOpacity={0.3} />
                                    <stop offset="95%" stopColor={isDark ? '#818cf8' : '#6366f1'} stopOpacity={0} />
                                </linearGradient>
                                <linearGradient id="colorCompleted" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="5%" stopColor={isDark ? '#34d399' : '#10b981'} stopOpacity={0.3} />
                                    <stop offset="95%" stopColor={isDark ? '#34d399' : '#10b981'} stopOpacity={0} />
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
    const [selectedPdfFile, setSelectedPdfFile] = useState(null);
    const [fileName, setFileName] = useState("");
    const [fileSizeLabel, setFileSizeLabel] = useState("");
    const [analysis, setAnalysis] = useState(null);
    const [isLoading, setIsLoading] = useState(false);
    const [loadingStep, setLoadingStep] = useState(0);
    const [error, setError] = useState(null);
    const [dragActive, setDragActive] = useState(false);
    const [analysisData, setAnalysisData] = useState(null);
    const [activeView, setActiveView] = useState('summary');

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

    const handleFileUpload = async (file) => {
        if (!file) return;
        setFileName(file.name);
        setFileSizeLabel(`${(file.size / 1024).toFixed(file.size >= 1024 * 1024 ? 0 : 1)} KB`);
        setAnalysis(null);
        setAnalysisData(null);
        setActiveView('summary');
        setFileText("");
        setSelectedPdfFile(null);
        setError(null);

        const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');

        if (isPdf) {
            if (file.size === 0) {
                setError("The selected PDF file is empty.");
                return;
            }
            if (file.size > 20 * 1024 * 1024) {
                setError("PDF exceeds the 20 MB limit. Please upload a smaller file.");
                return;
            }
            setSelectedPdfFile(file);
        } else {
            try {
                const text = await file.text();
                if (!text.trim()) {
                    setError("The selected text file is empty.");
                    return;
                }
                setFileText(text);
            } catch {
                setError("Failed to read file. Please try again.");
            }
        }
    };

    const handleAnalyze = async () => {
        if (!fileText.trim() && !selectedPdfFile) return;
        setIsLoading(true);
        setError(null);
        setAnalysis(null);
        setAnalysisData(null);
        setActiveView('summary');

        try {
            let res;
            if (selectedPdfFile) {
                const formData = new FormData();
                formData.append('file', selectedPdfFile);
                res = await fetch('/api/analyze-pdf', {
                    method: 'POST',
                    body: formData
                });
            } else {
                res = await fetch('/api/generate', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        action: 'analyzePDF',
                        prompt: fileText.slice(0, 30000)
                    })
                });
            }

            const data = await res.json();
            if (!res.ok) {
                throw new Error(data.message || data.error || "Failed to analyze.");
            }

            setAnalysis(data.resultHTML);
            setAnalysisData(data.analysisData || null);
        } catch (err) {
            setError(err.message || "Failed to analyze document.");
        } finally {
            setIsLoading(false);
        }
    };

    const handleDownloadPDF = async () => {
        if (!analysis) return;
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

    const escapeHtml = (value) => String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');

    const getActiveAnalysisHtml = () => {
        if (!analysisData) return analysis;

        if (activeView === 'concepts') {
            const concepts = (analysisData.keyConcepts || []).map((item) =>
                `<li><strong>${escapeHtml(item.term)}:</strong> ${escapeHtml(item.explanation)}</li>`
            ).join('');
            return `<h2>Key Concepts</h2>${concepts ? `<ul>${concepts}</ul>` : '<p>No key concepts were generated.</p>'}`;
        }

        if (activeView === 'questions') {
            const mcqs = (analysisData.examQuestions?.mcqs || []).map((item, index) => `
                <div><h3>MCQ ${index + 1}</h3><p><strong>${escapeHtml(item.question)}</strong></p>
                <ul>${(item.options || []).map((option) => `<li>${escapeHtml(option)}</li>`).join('')}</ul>
                <p><strong>Answer:</strong> ${escapeHtml(item.answer)}</p></div>
            `).join('');
            const shorts = (analysisData.examQuestions?.shortAnswers || []).map((item, index) => `
                <div><h3>Short Answer ${index + 1}</h3><p><strong>${escapeHtml(item.question)}</strong></p><p>${escapeHtml(item.answer)}</p></div>
            `).join('');
            const longs = (analysisData.examQuestions?.longAnswers || []).map((item, index) => `
                <div><h3>Long Answer ${index + 1}</h3><p><strong>${escapeHtml(item.question)}</strong></p><p>${escapeHtml(item.answer)}</p></div>
            `).join('');
            return `<h2>Exam Questions</h2>${mcqs}<h2>Short Answers</h2>${shorts}<h2>Long Answers</h2>${longs}`;
        }

        if (activeView === 'revision') {
            const notes = (analysisData.revisionNotes || []).map((item) =>
                `<li>${escapeHtml(item)}</li>`
            ).join('');
            return `<h2>Revision Notes</h2>${notes ? `<ul>${notes}</ul>` : '<p>No revision notes were generated.</p>'}`;
        }

        return `<h2>Executive Summary</h2><p>${escapeHtml(analysisData.executiveSummary || '').replace(/\n/g, '</p><p>')}</p>`;
    };

    return (
        <div className="w-full max-w-[1500px] mx-auto animate-in fade-in slide-in-from-bottom-4 duration-500">
            <div className="grid grid-cols-1 lg:grid-cols-[350px_minmax(0,1fr)] gap-5">
                <div className={`rounded-[26px] overflow-hidden border shadow-xl ${isDark ? 'border-slate-700 bg-slate-900' : 'border-teal-100 bg-white'}`}>
                    <div className="bg-gradient-to-br from-teal-700 via-teal-600 to-emerald-500 px-6 py-5 text-white">
                        <div className="flex items-center gap-3">
                            <div className="w-12 h-12 rounded-2xl bg-white/15 flex items-center justify-center">
                                <CloudUpload className="w-7 h-7" />
                            </div>
                            <div>
                                <h3 className="text-2xl font-bold">Upload Notes</h3>
                                <p className="text-sm text-white/85 mt-1">Upload your study materials to get AI insights</p>
                            </div>
                        </div>
                    </div>
                    <div className="p-5">
                        <div
                            role="button"
                            tabIndex={0}
                            onClick={() => document.getElementById('file-input')?.click()}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') document.getElementById('file-input')?.click();
                            }}
                            onDragEnter={(e) => { e.preventDefault(); setDragActive(true); }}
                            onDragOver={(e) => e.preventDefault()}
                            onDragLeave={(e) => { e.preventDefault(); setDragActive(false); }}
                            onDrop={(e) => {
                                e.preventDefault();
                                setDragActive(false);
                                handleFileUpload(e.dataTransfer.files?.[0]);
                            }}
                            className={`h-[310px] rounded-2xl border-2 border-dashed flex flex-col items-center justify-center text-center px-5 cursor-pointer transition-all ${dragActive
                                ? 'border-emerald-500 bg-emerald-50 scale-[1.01]'
                                : isDark
                                    ? 'border-slate-700 bg-slate-900/70 hover:border-emerald-500/70'
                                    : 'border-teal-300 bg-slate-50/70 hover:border-emerald-500'
                                }`}
                        >
                            <input
                                id="file-input"
                                type="file"
                                className="hidden"
                                onChange={(e) => {
                                    handleFileUpload(e.target.files?.[0]);
                                    e.target.value = null;
                                }}
                                accept=".txt,.md,.pdf"
                            />
                            <div className="relative mb-4">
                                <div className="w-24 h-28 rounded-xl bg-white border border-slate-200 shadow-md flex items-center justify-center">
                                    <FileText className="w-14 h-14 text-sky-500" />
                                </div>
                                <span className="absolute -left-3 bottom-2 rounded-md bg-red-500 px-2 py-1 text-[11px] font-bold text-white shadow">PDF</span>
                            </div>
                            {fileName ? (
                                <>
                                    <p className={`font-bold ${isDark ? 'text-slate-100' : 'text-slate-800'}`}>{fileName}</p>
                                    <p className="text-xs text-slate-500 mt-1">{fileSizeLabel}</p>
                                    {analysis
                                        ? <p className="mt-4 text-xs font-bold uppercase tracking-widest text-emerald-500">Analysis Complete ✓</p>
                                        : <p className="mt-4 text-xs font-bold uppercase tracking-widest text-emerald-600">Ready to Analyze</p>}
                                </>
                            ) : (
                                <>
                                    <p className={`text-lg font-bold ${isDark ? 'text-slate-100' : 'text-slate-800'}`}>Drag &amp; Drop your file here</p>
                                    <p className="text-sm text-slate-500 mt-1">or click to browse</p>
                                    <span className="mt-5 h-10 px-5 rounded-full border-2 border-emerald-500 text-emerald-600 font-bold text-sm flex items-center gap-2 bg-white">
                                        <FileUp className="w-4 h-4" /> Browse Files
                                    </span>
                                    <div className="mt-5 flex gap-2">
                                        <span className="px-3 py-1.5 rounded-lg bg-red-50 text-red-600 text-xs font-bold">PDF</span>
                                        <span className="px-3 py-1.5 rounded-lg bg-blue-50 text-blue-600 text-xs font-bold">TXT</span>
                                        <span className="px-3 py-1.5 rounded-lg bg-violet-50 text-violet-600 text-xs font-bold">MD</span>
                                    </div>
                                </>
                            )}
                        </div>
                        {error && (
                            <div className="mt-4 p-3 bg-red-500/10 border border-red-500/20 text-red-500 rounded-xl text-xs flex items-start gap-2">
                                <AlertCircle className="w-4 h-4 shrink-0" />
                                <p>{error}</p>
                            </div>
                        )}
                        <button
                            type="button"
                            onClick={handleAnalyze}
                            disabled={(!fileText.trim() && !selectedPdfFile) || isLoading}
                            className="mt-5 w-full h-14 rounded-2xl bg-gradient-to-r from-teal-700 to-emerald-500 text-white font-bold text-lg flex items-center justify-center gap-3 shadow-lg shadow-emerald-500/20 disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            {isLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Sparkles className="w-5 h-5" />}
                            {isLoading ? 'Running AI Analysis...' : 'Run AI Analysis'}
                            {!isLoading && <ArrowRight className="w-5 h-5" />}
                        </button>
                    </div>
                </div>

                <div className={`rounded-[26px] border p-5 md:p-7 shadow-xl ${isDark ? 'border-slate-700 bg-slate-900' : 'border-slate-200 bg-white'}`}>
                    <div className="flex items-center justify-between gap-4 mb-5">
                        <div className="flex items-center gap-4">
                            <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-600 flex items-center justify-center">
                                <BarChart3 className="w-7 h-7" />
                            </div>
                            <div>
                                <h3 className={`text-2xl md:text-3xl font-black ${isDark ? 'text-slate-100' : 'text-slate-900'}`}>AI Analysis Dashboard</h3>
                                <p className="text-sm text-slate-500 mt-1">Get summaries, key concepts, exam questions and more</p>
                            </div>
                        </div>
                        <div className="hidden sm:flex shrink-0 items-center gap-2 h-11 px-4 rounded-full border-2 border-emerald-300 bg-emerald-50 text-slate-800 font-bold text-sm">
                            <Zap className="w-5 h-5 text-emerald-600 fill-emerald-600" /> Quick &amp; Accurate
                        </div>
                    </div>

                    {isLoading ? (
                        <div className={`min-h-[380px] rounded-2xl border flex flex-col items-center justify-center text-center ${isDark ? 'border-slate-700 bg-slate-950/40' : 'border-emerald-100 bg-emerald-50/40'}`}>
                            <CoreSpinLoader />
                            <h4 className="text-xl font-bold mt-6">{loadingSteps[loadingStep]}</h4>
                            <div className="flex gap-1 mt-4">
                                {loadingSteps.map((_, i) => (
                                    <div key={i} className={`w-2 h-2 rounded-full ${i <= loadingStep ? 'bg-emerald-500' : 'bg-slate-300'}`}></div>
                                ))}
                            </div>
                        </div>
                    ) : analysis ? (
                        <div id="analysis-report" className="animate-in fade-in slide-in-from-top-4 duration-700">
                            <div className="grid grid-cols-2 xl:grid-cols-5 gap-3 mb-4">
                                {[
                                    { id: 'summary', title: 'Summary', icon: FileText, color: 'emerald' },
                                    { id: 'concepts', title: 'Key Concepts', icon: BookOpen, color: 'violet' },
                                    { id: 'questions', title: 'Exam Questions', icon: GraduationCap, color: 'emerald' },
                                    { id: 'revision', title: 'Revision Notes', icon: NotebookTabs, color: 'orange' },
                                    { id: 'export', title: 'Export PDF', icon: Download, color: 'blue' },
                                ].map((item) => {
                                    const active = activeView === item.id;
                                    const Icon = item.icon;
                                    return (
                                        <button
                                            key={item.id}
                                            type="button"
                                            onClick={() => item.id === 'export' ? handleDownloadPDF() : setActiveView(item.id)}
                                            className={`min-h-[82px] rounded-2xl border-2 p-3 text-left flex items-center gap-3 transition-all ${
                                                active
                                                    ? 'border-emerald-500 bg-emerald-50 shadow-md'
                                                    : isDark
                                                        ? 'border-slate-700 bg-slate-950/30 hover:border-slate-500'
                                                        : 'border-slate-200 bg-white hover:border-emerald-300'
                                            }`}
                                        >
                                            <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                                                item.color === 'violet' ? 'bg-violet-100 text-violet-600'
                                                    : item.color === 'orange' ? 'bg-orange-100 text-orange-500'
                                                        : item.color === 'blue' ? 'bg-blue-100 text-blue-600'
                                                            : 'bg-emerald-100 text-emerald-600'
                                            }`}>
                                                <Icon className="w-5 h-5" />
                                            </div>
                                            <span className={`text-sm font-black leading-tight ${isDark ? 'text-slate-100' : 'text-slate-800'}`}>{item.title}</span>
                                        </button>
                                    );
                                })}
                            </div>

                            <div className={`rounded-2xl border p-5 md:p-6 ${isDark ? 'border-slate-700 bg-slate-950/30' : 'border-emerald-100 bg-emerald-50/30'}`}>
                                <div className="flex items-center justify-between gap-3 mb-5">
                                    <div>
                                        <h4 className="text-xl md:text-2xl font-black">
                                            {activeView === 'concepts' ? 'Key Concepts'
                                                : activeView === 'questions' ? 'Exam Questions'
                                                    : activeView === 'revision' ? 'Revision Notes'
                                                        : 'Executive Summary'}
                                        </h4>
                                        <p className="text-xs text-slate-500 mt-1 uppercase tracking-widest font-bold">{fileName}</p>
                                    </div>
                                    <button type="button" onClick={handleDownloadWord} className="h-9 px-3 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-bold flex items-center gap-2 shrink-0">
                                        <Download className="w-4 h-4" /> Word
                                    </button>
                                </div>
                                <div className={`prose prose-sm md:prose-base max-w-none ${isDark ? 'prose-invert' : ''}`} dangerouslySetInnerHTML={{ __html: getActiveAnalysisHtml() }} />
                            </div>
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className={`md:col-span-2 min-h-[126px] rounded-2xl border p-5 flex items-center ${isDark ? 'border-slate-700 bg-slate-950/30' : 'border-emerald-100 bg-emerald-50/30'}`}>
                                <div className="w-20 h-20 rounded-2xl bg-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
                                    <FileText className="w-11 h-11" />
                                </div>
                                <div className="h-16 w-px bg-emerald-300 mx-5"></div>
                                <div className="flex-1 min-w-0">
                                    <h4 className={`text-xl md:text-2xl font-black ${isDark ? 'text-slate-100' : 'text-slate-800'}`}>Executive Summary</h4>
                                    <p className="text-sm text-slate-500 mt-1">A concise, AI-generated overview of your document</p>
                                </div>
                            </div>
                            {[
                                { title: 'Key Concepts', desc: 'Important concepts and keywords from your material', icon: BookOpen, border: 'border-violet-300', bg: 'bg-violet-100', color: 'text-violet-600', arrow: 'text-violet-600' },
                                { title: 'Exam Questions', desc: 'Practice questions: MCQ, short & long answer', icon: GraduationCap, border: 'border-emerald-300', bg: 'bg-emerald-100', color: 'text-emerald-600', arrow: 'text-emerald-600' },
                                { title: 'Revision Notes', desc: 'Concise notes for quick and effective revision', icon: NotebookTabs, border: 'border-orange-300', bg: 'bg-orange-100', color: 'text-orange-500', arrow: 'text-orange-500' },
                                { title: 'Export PDF', desc: 'Download the complete analysis as a PDF file', icon: Download, border: 'border-blue-300', bg: 'bg-blue-100', color: 'text-blue-600', arrow: 'text-blue-600', action: handleDownloadPDF }
                            ].map((item) => (
                                <button
                                    key={item.title}
                                    type="button"
                                    onClick={item.action}
                                    disabled={item.title === 'Export PDF' && !analysis}
                                    className={`min-h-[108px] rounded-2xl border-2 ${item.border} p-4 text-left flex items-center gap-4 transition-transform hover:-translate-y-0.5 disabled:opacity-60 ${isDark ? 'bg-slate-950/20' : 'bg-white'}`}
                                >
                                    <div className={`w-14 h-14 rounded-2xl ${item.bg} ${item.color} flex items-center justify-center shrink-0`}>
                                        <item.icon className="w-8 h-8" />
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <h4 className={`text-lg font-black ${isDark ? 'text-slate-100' : 'text-slate-800'}`}>{item.title}</h4>
                                        <p className="text-sm text-slate-500 mt-1 leading-snug">{item.desc}</p>
                                    </div>
                                    <ArrowRight className={`w-5 h-5 ${item.arrow} shrink-0`} />
                                </button>
                            ))}
                        </div>
                    )}
                </div>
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

// --- LIVE SKILL SESSIONS COMPONENT ---
const LiveSkillSessions = () => {
    const { isDark } = useContext(ThemeContext);
    const [meetingUrl, setMeetingUrl] = useState('');
    const [copied, setCopied] = useState(false);
    const [showScheduler, setShowScheduler] = useState(false);
    const [session, setSession] = useState({
        title: '',
        date: '',
        time: '',
        platform: 'Google Meet',
        meetingUrl: ''
    });
    const [sessions, setSessions] = useState(() => {
        if (typeof window === 'undefined') return [];
        try {
            return JSON.parse(localStorage.getItem('starfall_live_sessions') || '[]');
        } catch {
            return [];
        }
    });

    useEffect(() => {
        localStorage.setItem('starfall_live_sessions', JSON.stringify(sessions));
    }, [sessions]);

    const openProvider = (provider) => {
        const urls = {
            'Google Meet': 'https://meet.google.com/',
            'Zoom': 'https://zoom.us/start/videomeeting'
        };
        window.open(urls[provider], '_blank', 'noopener,noreferrer');
    };

    const joinMeeting = () => {
        const url = meetingUrl.trim();
        if (!url) return;
        const safeUrl = /^https?:\/\//i.test(url) ? url : `https://${url}`;
        window.open(safeUrl, '_blank', 'noopener,noreferrer');
    };

    const copyMeetingUrl = async () => {
        if (!meetingUrl.trim()) return;
        await navigator.clipboard?.writeText(meetingUrl.trim());
        setCopied(true);
        setTimeout(() => setCopied(false), 1600);
    };

    const scheduleSession = () => {
        if (!session.title.trim() || !session.date || !session.time) return;
        setSessions(prev => [{
            id: Date.now(),
            ...session,
            title: session.title.trim(),
            meetingUrl: session.meetingUrl.trim()
        }, ...prev]);
        setSession({ title: '', date: '', time: '', platform: 'Google Meet', meetingUrl: '' });
        setShowScheduler(false);
    };

    const joinSession = (item) => {
        if (item.meetingUrl) {
            window.open(/^https?:\/\//i.test(item.meetingUrl) ? item.meetingUrl : `https://${item.meetingUrl}`, '_blank', 'noopener,noreferrer');
        } else {
            openProvider(item.platform);
        }
    };

    const inputStyle = {
        background: isDark ? 'rgba(15,23,42,0.7)' : '#ffffff',
        borderColor: isDark ? 'rgba(148,163,184,0.18)' : '#e2e8f0',
        color: isDark ? '#f8fafc' : '#0f172a'
    };

    return (
        <div className="grid grid-cols-1 lg:grid-cols-[1.15fr_.85fr] gap-6">
            <Card className="p-5 md:p-7">
                <div className="flex items-start justify-between gap-4 mb-6">
                    <div>
                        <div className={`inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest mb-3 ${isDark ? 'text-rose-300' : 'text-rose-600'}`}>
                            <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
                            Live learning room
                        </div>
                        <h3 className="text-2xl font-bold">Join or start a skill session</h3>
                    </div>
                    <button
                        onClick={() => setShowScheduler(!showScheduler)}
                        className="shrink-0 flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-bold hover:bg-indigo-500 transition-colors"
                    >
                        {showScheduler ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                        <span className="hidden sm:inline">{showScheduler ? 'Close' : 'Schedule'}</span>
                    </button>
                </div>

                {showScheduler && (
                    <div className={`grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-2xl border mb-5 ${isDark ? 'bg-slate-950/40 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                        <input
                            value={session.title}
                            onChange={(e) => setSession(prev => ({ ...prev, title: e.target.value }))}
                            placeholder="Session title"
                            className="sm:col-span-2 w-full px-4 py-3 rounded-xl border outline-none focus:ring-2 focus:ring-indigo-500/40"
                            style={inputStyle}
                        />
                        <input
                            type="date"
                            value={session.date}
                            onChange={(e) => setSession(prev => ({ ...prev, date: e.target.value }))}
                            className="w-full px-4 py-3 rounded-xl border outline-none"
                            style={inputStyle}
                        />
                        <input
                            type="time"
                            value={session.time}
                            onChange={(e) => setSession(prev => ({ ...prev, time: e.target.value }))}
                            className="w-full px-4 py-3 rounded-xl border outline-none"
                            style={inputStyle}
                        />
                        <select
                            value={session.platform}
                            onChange={(e) => setSession(prev => ({ ...prev, platform: e.target.value }))}
                            className="w-full px-4 py-3 rounded-xl border outline-none"
                            style={inputStyle}
                        >
                            <option>Google Meet</option>
                            <option>Zoom</option>
                        </select>
                        <input
                            value={session.meetingUrl}
                            onChange={(e) => setSession(prev => ({ ...prev, meetingUrl: e.target.value }))}
                            placeholder="Meeting link (optional)"
                            className="w-full px-4 py-3 rounded-xl border outline-none"
                            style={inputStyle}
                        />
                        <button
                            onClick={scheduleSession}
                            disabled={!session.title.trim() || !session.date || !session.time}
                            className="sm:col-span-2 w-full py-3 rounded-xl bg-indigo-600 text-white font-bold disabled:opacity-40"
                        >
                            Save session
                        </button>
                    </div>
                )}

                <div className="space-y-3">
                    <label className={`block text-xs font-bold uppercase tracking-widest ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                        Join with a meeting link
                    </label>
                    <div className="flex flex-col sm:flex-row gap-2">
                        <div className="relative flex-1">
                            <Link2 className={`absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 ${isDark ? 'text-slate-500' : 'text-slate-400'}`} />
                            <input
                                value={meetingUrl}
                                onChange={(e) => setMeetingUrl(e.target.value)}
                                onKeyDown={(e) => e.key === 'Enter' && joinMeeting()}
                                placeholder="Paste Google Meet or Zoom link"
                                className="w-full pl-10 pr-10 py-3 rounded-xl border outline-none focus:ring-2 focus:ring-indigo-500/40"
                                style={inputStyle}
                            />
                            {meetingUrl && (
                                <button
                                    onClick={copyMeetingUrl}
                                    title="Copy meeting link"
                                    className="absolute right-3 top-1/2 -translate-y-1/2"
                                >
                                    {copied ? <CheckCircle2 className="w-4 h-4 text-emerald-500" /> : <Copy className={`w-4 h-4 ${isDark ? 'text-slate-500' : 'text-slate-400'}`} />}
                                </button>
                            )}
                        </div>
                        <button
                            onClick={joinMeeting}
                            disabled={!meetingUrl.trim()}
                            className="flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-rose-600 text-white font-bold disabled:opacity-40"
                        >
                            <Video className="w-4 h-4" /> Join
                        </button>
                    </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-5">
                    {[
                        { name: 'Google Meet', color: 'emerald', icon: 'M' },
                        { name: 'Zoom', color: 'blue', icon: 'Z' }
                    ].map(provider => (
                        <button
                            key={provider.name}
                            onClick={() => openProvider(provider.name)}
                            className={`flex items-center justify-between p-4 rounded-2xl border text-left transition-all hover:-translate-y-0.5 ${isDark ? 'border-slate-800 bg-slate-950/30 hover:border-slate-700' : 'border-slate-200 bg-white hover:border-slate-300 hover:shadow-md'}`}
                        >
                            <div className="flex items-center gap-3">
                                <span className={`w-10 h-10 rounded-xl flex items-center justify-center text-sm font-black ${provider.color === 'emerald' ? 'bg-emerald-500/15 text-emerald-500' : 'bg-blue-500/15 text-blue-500'}`}>
                                    {provider.icon}
                                </span>
                                <div>
                                    <div className="font-bold">{provider.name}</div>
                                    <div className={`text-xs ${isDark ? 'text-slate-500' : 'text-slate-500'}`}>Start new room</div>
                                </div>
                            </div>
                            <ExternalLink className={`w-4 h-4 ${isDark ? 'text-slate-600' : 'text-slate-400'}`} />
                        </button>
                    ))}
                </div>
            </Card>

            <Card className="p-5 md:p-7">
                <div className="flex items-center justify-between mb-5">
                    <div>
                        <p className={`text-xs font-bold uppercase tracking-widest ${isDark ? 'text-slate-500' : 'text-slate-500'}`}>Your schedule</p>
                        <h3 className="text-xl font-bold mt-1">Upcoming sessions</h3>
                    </div>
                    <CalendarDays className="w-5 h-5 text-indigo-500" />
                </div>

                {sessions.length === 0 ? (
                    <div className={`rounded-2xl border border-dashed p-8 text-center ${isDark ? 'border-slate-800 bg-slate-950/20' : 'border-slate-200 bg-slate-50'}`}>
                        <Users className={`w-8 h-8 mx-auto mb-3 ${isDark ? 'text-slate-600' : 'text-slate-400'}`} />
                        <p className="font-bold">No sessions scheduled</p>
                        <p className={`text-sm mt-1 ${isDark ? 'text-slate-500' : 'text-slate-500'}`}>Add a class, mentor call, or study group.</p>
                    </div>
                ) : (
                    <div className="space-y-3">
                        {sessions.map(item => (
                            <div key={item.id} className={`p-4 rounded-2xl border ${isDark ? 'border-slate-800 bg-slate-950/30' : 'border-slate-200 bg-slate-50'}`}>
                                <div className="flex items-start justify-between gap-3">
                                    <div className="min-w-0">
                                        <p className="font-bold truncate">{item.title}</p>
                                        <p className={`text-xs mt-1 ${isDark ? 'text-slate-500' : 'text-slate-500'}`}>
                                            {item.date} • {item.time} • {item.platform}
                                        </p>
                                    </div>
                                    <button
                                        onClick={() => joinSession(item)}
                                        className="shrink-0 px-3 py-2 rounded-lg bg-rose-600 text-white text-xs font-bold"
                                    >
                                        Join
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </Card>
        </div>
    );
};

// --- QUIZ GENERATOR COMPONENT ---
const MAX_PROCTOR_WARNINGS = 5;
const QUIZ_DURATION_SECONDS = 15 * 60; // 15 minutes

const QuizGenerator = () => {
    const { isDark } = useContext(ThemeContext);
    const [topic, setTopic] = useState("");
    const [quiz, setQuiz] = useState(null);
    const [isLoading, setIsLoading] = useState(false);
    const [currentStep, setCurrentStep] = useState(0);
    const [answers, setAnswers] = useState({});
    const [timeLeft, setTimeLeft] = useState(QUIZ_DURATION_SECONDS);
    const [showResults, setShowResults] = useState(false);
    const [error, setError] = useState(null);

    // Proctoring & Anti-Cheat State
    const [cameraActive, setCameraActive] = useState(false);
    const [faceConfidence, setFaceConfidence] = useState("0.96");
    const [cameraAction, setCameraAction] = useState("Steady");
    const [motionPercent, setMotionPercent] = useState(0);
    const [cameraAlertActive, setCameraAlertActive] = useState(false);
    const [faceBox, setFaceBox] = useState(null);
    const [warnings, setWarnings] = useState([]);
    const [activeWarning, setActiveWarning] = useState(null);
    const [isSplitScreen, setIsSplitScreen] = useState(false);
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [quizTerminated, setQuizTerminated] = useState(false);

    const videoRef = useRef(null);
    const cameraStreamRef = useRef(null);
    const lastViolationAtRef = useRef(0);
    const wasSplitRef = useRef(false);

    const stopCamera = () => {
        if (cameraStreamRef.current) {
            cameraStreamRef.current.getTracks().forEach(track => track.stop());
            cameraStreamRef.current = null;
        }
        if (videoRef.current) {
            videoRef.current.srcObject = null;
        }
        setCameraActive(false);
    };

    const recordViolation = (reason) => {
        const now = Date.now();
        if (now - lastViolationAtRef.current < 1000) return;
        lastViolationAtRef.current = now;

        const timeLabel = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
        setWarnings(prev => {
            const next = [...prev, { reason, time: timeLabel }];
            if (next.length >= MAX_PROCTOR_WARNINGS) {
                setQuizTerminated(true);
                setShowResults(true);
                stopCamera();
            } else {
                setActiveWarning({
                    count: next.length,
                    reason
                });
            }
            return next;
        });
    };

    const checkSplitScreenState = () => {
        if (typeof window === 'undefined') return false;
        const availW = window.screen?.availWidth || window.innerWidth;
        const availH = window.screen?.availHeight || window.innerHeight;
        return availW >= 900 && (window.innerWidth < availW * 0.72 || window.innerHeight < availH * 0.65);
    };

    const startProctorCamera = async () => {
        if (!navigator?.mediaDevices?.getUserMedia) {
            throw new Error("Camera is not supported in this browser. Please use a modern browser with webcam access.");
        }
        stopCamera();
        const stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: 'user', width: { ideal: 480 }, height: { ideal: 360 } },
            audio: false
        });
        cameraStreamRef.current = stream;
        setCameraActive(true);
        const [videoTrack] = stream.getVideoTracks();
        if (videoTrack) {
            videoTrack.onended = () => {
                setCameraActive(false);
                recordViolation("Camera feed was disconnected during the quiz.");
            };
        }
    };

    // Attach active stream whenever the video element mounts
    useEffect(() => {
        if (videoRef.current && cameraStreamRef.current) {
            videoRef.current.srcObject = cameraStreamRef.current;
        }
    }, [quiz, showResults, cameraActive]);

    // Clean up camera on unmount
    useEffect(() => {
        return () => stopCamera();
    }, []);

    // Real-time camera movement, action, occlusion, and face detection
    useEffect(() => {
        const isLiveQuiz = Boolean(quiz && !showResults && !quizTerminated && cameraActive);
        if (!isLiveQuiz || typeof window === 'undefined') return undefined;

        const W = 96;
        const H = 72;
        const canvas = document.createElement('canvas');
        canvas.width = W;
        canvas.height = H;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });

        let prevFrame = null;
        let tick = 0;
        let motionStreak = 0;
        let edgeStreak = 0;
        let darkStreak = 0;
        let missingFaceStreak = 0;
        let offCenterStreak = 0;
        let lastCamWarnAt = 0;
        const startedAt = Date.now();

        let detector = null;
        if ('FaceDetector' in window) {
            try {
                detector = new window.FaceDetector({ fastMode: true, maxDetectedFaces: 3 });
            } catch {
                detector = null;
            }
        }

        const triggerCameraWarning = (reason, badgeText) => {
            const now = Date.now();
            setCameraAlertActive(true);
            setFaceConfidence(badgeText);
            if (now - lastCamWarnAt >= 4500) {
                lastCamWarnAt = now;
                recordViolation(reason);
            }
        };

        const interval = setInterval(async () => {
            const video = videoRef.current;
            if (!video || video.readyState < 2 || !ctx) return;

            tick += 1;
            ctx.drawImage(video, 0, 0, W, H);
            const data = ctx.getImageData(0, 0, W, H).data;
            const totalPixels = W * H;

            let lumaSum = 0;
            let changedPixels = 0;
            let edgePixels = 0;
            let edgeChanged = 0;

            for (let y = 0; y < H; y++) {
                for (let x = 0; x < W; x++) {
                    const idx = (y * W + x) * 4;
                    const r = data[idx];
                    const g = data[idx + 1];
                    const b = data[idx + 2];
                    lumaSum += (r + g + b) / 3;

                    const isEdge = x < W * 0.22 || x > W * 0.78;
                    if (isEdge) edgePixels += 1;

                    if (prevFrame) {
                        const diff =
                            Math.abs(r - prevFrame[idx]) +
                            Math.abs(g - prevFrame[idx + 1]) +
                            Math.abs(b - prevFrame[idx + 2]);
                        if (diff > 72) {
                            changedPixels += 1;
                            if (isEdge) edgeChanged += 1;
                        }
                    }
                }
            }

            if (!prevFrame) {
                prevFrame = new Uint8ClampedArray(data);
            } else {
                prevFrame.set(data);
            }

            const avgLuma = lumaSum / totalPixels;
            const motionRatio = changedPixels / totalPixels;
            const edgeMotionRatio = edgePixels > 0 ? edgeChanged / edgePixels : 0;
            const pct = Math.min(100, Math.round(motionRatio * 260));
            setMotionPercent(pct);

            // Allow 2.5s warm-up for webcam auto-exposure before raising warnings
            const warmedUp = Date.now() - startedAt > 2500;

            if (avgLuma < 16) {
                darkStreak += 1;
                setCameraAction("Camera Blocked");
                if (warmedUp && darkStreak >= 3) {
                    darkStreak = 0;
                    triggerCameraWarning("Camera lens blocked or too dark! Keep your face visible.", "DARK");
                    return;
                }
            } else {
                darkStreak = 0;
            }

            if (motionRatio >= 0.22) {
                motionStreak += 2;
            } else if (motionRatio >= 0.13) {
                motionStreak += 1;
            } else {
                motionStreak = 0;
            }

            if (edgeMotionRatio >= 0.20) {
                edgeStreak += 1;
            } else {
                edgeStreak = 0;
            }

            if (warmedUp && motionStreak >= 2) {
                motionStreak = 0;
                setCameraAction("High Movement!");
                triggerCameraWarning("Excessive movement or action detected on camera! Stay steady and face the screen.", `MOVE ${pct}%`);
                return;
            }

            if (warmedUp && edgeStreak >= 2) {
                edgeStreak = 0;
                setCameraAction("Side Action!");
                triggerCameraWarning("Side or background action detected in camera frame!", "ACTION");
                return;
            }

            // Optional FaceDetector check every ~1s when supported
            if (detector && tick % 3 === 0) {
                try {
                    const faces = await detector.detect(video);
                    if (faces.length === 1) {
                        missingFaceStreak = 0;
                        const box = faces[0].boundingBox;
                        const vw = video.videoWidth || 480;
                        const vh = video.videoHeight || 360;
                        const centerX = (box.x + box.width / 2) / vw;
                        // Mirror X to match scale-x-[-1] video display
                        const leftPct = Math.max(4, Math.min(80, (1 - (box.x + box.width) / vw) * 100));
                        const topPct = Math.max(4, Math.min(80, (box.y / vh) * 100));
                        const widthPct = Math.max(18, Math.min(75, (box.width / vw) * 100));
                        const heightPct = Math.max(22, Math.min(85, (box.height / vh) * 100));
                        setFaceBox({ left: leftPct, top: topPct, width: widthPct, height: heightPct });

                        if (warmedUp && (centerX < 0.2 || centerX > 0.8)) {
                            offCenterStreak += 1;
                            setCameraAction("Looking Away");
                            if (offCenterStreak >= 2) {
                                offCenterStreak = 0;
                                triggerCameraWarning("Face turned or moved out of center frame!", "AWAY");
                                return;
                            }
                        } else {
                            offCenterStreak = 0;
                            setCameraAlertActive(false);
                            setCameraAction(pct > 14 ? "Slight Motion" : "Steady");
                            setFaceConfidence("0.98");
                        }
                    } else if (faces.length > 1) {
                        missingFaceStreak = 0;
                        setFaceBox(null);
                        setCameraAction("Multiple People!");
                        if (warmedUp) {
                            triggerCameraWarning("Multiple faces detected in camera frame!", "MULTI");
                        }
                    } else {
                        setFaceBox(null);
                        missingFaceStreak += 1;
                        setCameraAction("No Face");
                        if (warmedUp && missingFaceStreak >= 2) {
                            missingFaceStreak = 0;
                            triggerCameraWarning("No face detected! Stay seated in front of the camera.", "0.00");
                        }
                    }
                } catch {
                    setFaceBox(null);
                }
            } else if (avgLuma >= 16) {
                setCameraAlertActive(pct > 25);
                setCameraAction(pct > 25 ? "Movement Detected" : "Steady");
                setFaceConfidence(pct > 25 ? `ACT ${pct}%` : "0.96");
            }
        }, 350);

        return () => clearInterval(interval);
    }, [quiz, showResults, quizTerminated, cameraActive]);

    // Countdown timer during active quiz
    useEffect(() => {
        const isLiveQuiz = Boolean(quiz && !showResults && !quizTerminated);
        if (!isLiveQuiz) return undefined;

        const timer = setInterval(() => {
            setTimeLeft(prev => {
                if (prev <= 1) {
                    clearInterval(timer);
                    setShowResults(true);
                    stopCamera();
                    return 0;
                }
                return prev - 1;
            });
        }, 1000);

        return () => clearInterval(timer);
    }, [quiz, showResults, quizTerminated]);

    // Monitor tab switches, window blur, split-screen resizing, fullscreen exit, and copy attempts
    useEffect(() => {
        const isLiveQuiz = Boolean(quiz && !showResults && !quizTerminated);
        if (!isLiveQuiz) return undefined;

        const initialSplit = checkSplitScreenState();
        wasSplitRef.current = initialSplit;
        setIsSplitScreen(initialSplit);
        if (initialSplit) {
            setActiveWarning({
                count: 0,
                reason: "Split-screen detected! Maximize your browser window to avoid proctoring warnings."
            });
        }

        const handleVisibility = () => {
            if (document.hidden) {
                recordViolation("Tab switch or minimized window detected.");
            }
        };

        const handleBlur = () => {
            recordViolation("Window focus lost (switched to another app or split window).");
        };

        const handleResize = () => {
            const splitNow = checkSplitScreenState();
            setIsSplitScreen(splitNow);
            if (splitNow && !wasSplitRef.current) {
                recordViolation("Split-screen or resized window detected.");
            }
            wasSplitRef.current = splitNow;
        };

        const handleFullscreenChange = () => {
            const fsNow = Boolean(document.fullscreenElement);
            setIsFullscreen(fsNow);
            if (!fsNow) {
                recordViolation("Exited fullscreen proctored mode.");
            }
        };

        const handlePreventCheat = (e) => {
            e.preventDefault();
            recordViolation("Copying or context menu is disabled during a proctored quiz.");
        };

        document.addEventListener('visibilitychange', handleVisibility);
        window.addEventListener('blur', handleBlur);
        window.addEventListener('resize', handleResize);
        document.addEventListener('fullscreenchange', handleFullscreenChange);
        document.addEventListener('copy', handlePreventCheat);
        document.addEventListener('cut', handlePreventCheat);
        document.addEventListener('contextmenu', handlePreventCheat);

        return () => {
            document.removeEventListener('visibilitychange', handleVisibility);
            window.removeEventListener('blur', handleBlur);
            window.removeEventListener('resize', handleResize);
            document.removeEventListener('fullscreenchange', handleFullscreenChange);
            document.removeEventListener('copy', handlePreventCheat);
            document.removeEventListener('cut', handlePreventCheat);
            document.removeEventListener('contextmenu', handlePreventCheat);
        };
    }, [quiz, showResults, quizTerminated]);

    const enterFullscreen = async () => {
        try {
            if (!document.fullscreenElement) {
                await document.documentElement.requestFullscreen?.();
                setIsFullscreen(true);
            }
        } catch {
            // Fullscreen request can be blocked if not triggered by direct gesture
        }
    };

    const handleGenerate = async () => {
        if (!topic.trim()) return;
        setIsLoading(true);
        setQuiz(null);
        setError(null);
        setShowResults(false);
        setQuizTerminated(false);
        setWarnings([]);
        setActiveWarning(null);
        setCameraAction("Steady");
        setMotionPercent(0);
        setCameraAlertActive(false);
        setFaceBox(null);
        setAnswers({});
        setTimeLeft(QUIZ_DURATION_SECONDS);
        setCurrentStep(0);

        try {
            await startProctorCamera();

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

            const validQuiz = Array.isArray(data.quiz)
                ? data.quiz.filter(q => q?.question && Array.isArray(q?.options) && q.options.length > 0 && q?.correctAnswer)
                : [];

            if (validQuiz.length === 0) {
                throw new Error("AI returned an unexpected response. Please try again.");
            }

            setQuiz(validQuiz);
        } catch (err) {
            console.error("Quiz generation error:", err);
            stopCamera();
            if (err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError') {
                setError("Camera access is required for anti-cheat proctoring. Please allow camera permission and try again.");
            } else {
                setError(err.message || "Failed to generate quiz. Please try again.");
            }
        } finally {
            setIsLoading(false);
        }
    };

    const handleSelectOption = (option) => {
        if (quizTerminated) return;
        setAnswers(prev => ({ ...prev, [currentStep]: option }));
    };

    const handleSubmitQuiz = () => {
        setShowResults(true);
        stopCamera();
    };

    const handleResetQuiz = () => {
        stopCamera();
        setQuiz(null);
        setShowResults(false);
        setQuizTerminated(false);
        setWarnings([]);
        setActiveWarning(null);
        setCameraAction("Steady");
        setMotionPercent(0);
        setCameraAlertActive(false);
        setFaceBox(null);
        setAnswers({});
        setTimeLeft(QUIZ_DURATION_SECONDS);
    };

    const formatClock = (totalSeconds) => {
        const hrs = Math.floor(totalSeconds / 3600);
        const mins = Math.floor((totalSeconds % 3600) / 60);
        const secs = totalSeconds % 60;
        const pad = (n) => String(n).padStart(2, '0');
        return `${pad(hrs)} : ${pad(mins)} : ${pad(secs)}`;
    };

    const totalQuestions = quiz?.length || 0;
    const answeredCount = quiz ? Object.keys(answers).length : 0;
    const notAnsweredCount = Math.max(0, totalQuestions - answeredCount);
    const completionPct = totalQuestions > 0 ? ((answeredCount / totalQuestions) * 100).toFixed(2) : "0.00";
    const finalScore = quiz ? quiz.reduce((acc, q, idx) => (answers[idx] === q.correctAnswer ? acc + 1 : acc), 0) : 0;

    return (
        <div className="max-w-6xl mx-auto w-full animate-in fade-in slide-in-from-bottom-4 duration-500">
            {!quiz && !isLoading && (
                <Card className="max-w-3xl mx-auto p-10 md:p-12 text-center">
                    <Brain className="w-16 h-16 mx-auto mb-5 text-indigo-500 opacity-60" />
                    <h2 className="text-2xl font-medium mb-3">AI Proctored Quiz Master</h2>
                    <p className="text-slate-500 mb-6 max-w-lg mx-auto">
                        Enter a topic or paste your notes to launch a 10-question camera-proctored exam with Question Grid navigation and split-screen protection.
                    </p>
                    <div className={`inline-flex flex-wrap items-center justify-center gap-3 px-4 py-2.5 rounded-xl border text-xs font-medium mb-6 ${isDark ? 'bg-indigo-500/10 border-indigo-500/20 text-indigo-300' : 'bg-indigo-50 border-indigo-200 text-indigo-700'}`}>
                        <span className="inline-flex items-center gap-1.5"><Camera className="w-3.5 h-3.5" /> Live Face Monitor</span>
                        <span>•</span>
                        <span className="inline-flex items-center gap-1.5"><ShieldAlert className="w-3.5 h-3.5" /> Split-Screen &amp; Tab-Switch Guard ({MAX_PROCTOR_WARNINGS} Warnings Max)</span>
                    </div>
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
                            placeholder="e.g. Cybersecurity Essentials, Java OOP..."
                        />
                        <Button onClick={handleGenerate} disabled={!topic.trim()}>Start Quiz</Button>
                    </div>
                </Card>
            )}

            {isLoading && (
                <div className="py-20 text-center flex flex-col items-center">
                    <CoreSpinLoader />
                    <p className="font-medium mt-4">Initializing camera &amp; generating 10 exam questions...</p>
                </div>
            )}

            {quiz && !showResults && (
                <div className="space-y-4 select-none">
                    {/* Top Exam Header Bar */}
                    <div className="rounded-xl bg-[#0d4a8a] text-white px-5 py-3.5 shadow-lg flex flex-wrap items-center justify-between gap-3">
                        <h3 className="text-base md:text-lg font-medium tracking-tight truncate">
                            {topic.trim() ? `${topic.trim()} Quiz` : 'Proctored Assessment Quiz'}
                        </h3>
                        <div className="flex items-center gap-4 text-sm md:text-base font-medium tabular-nums">
                            <span>Time Left : {formatClock(timeLeft)}</span>
                            {!isFullscreen && (
                                <button
                                    type="button"
                                    onClick={enterFullscreen}
                                    className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white/15 hover:bg-white/25 text-xs font-semibold transition-colors"
                                >
                                    <Maximize2 className="w-3.5 h-3.5" /> Fullscreen
                                </button>
                            )}
                        </div>
                    </div>

                    {/* Proctoring Alert Banner */}
                    {(isSplitScreen || warnings.length > 0) && (
                        <div className="p-3.5 rounded-xl border border-amber-500/40 bg-amber-500/10 text-amber-300 flex flex-wrap items-center justify-between gap-3">
                            <div className="flex items-center gap-3 text-sm">
                                <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0" />
                                <div>
                                    <span className="font-bold mr-2">
                                        {isSplitScreen ? "Split-Screen Detected!" : "Proctoring Warning Active:"}
                                    </span>
                                    <span className="text-xs opacity-90">
                                        {warnings.length} / {MAX_PROCTOR_WARNINGS} warnings used. Keep this window maximized and focused.
                                    </span>
                                </div>
                            </div>
                            {!isFullscreen && (
                                <Button variant="outline" onClick={enterFullscreen} className="h-8 px-3 text-xs gap-1.5 border-amber-400/40 text-amber-200">
                                    <Maximize2 className="w-3.5 h-3.5" /> Maximize
                                </Button>
                            )}
                        </div>
                    )}

                    {/* Modal Warning Overlay on Tab Switch / Split-Screen */}
                    {activeWarning && (
                        <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md">
                            <div className={`w-full max-w-md rounded-2xl border p-6 shadow-2xl text-center ${isDark ? 'bg-slate-900 border-red-500/40 text-white' : 'bg-white border-red-300 text-slate-900'}`}>
                                <div className="w-14 h-14 rounded-full bg-red-500/15 border border-red-500/30 flex items-center justify-center mx-auto mb-4">
                                    <ShieldAlert className="w-7 h-7 text-red-500" />
                                </div>
                                <h3 className="text-xl font-bold text-red-400 mb-2">
                                    {activeWarning.count > 0 ? `Quiz Warning (${activeWarning.count}/${MAX_PROCTOR_WARNINGS})` : 'Maximize Window Required'}
                                </h3>
                                <p className={`text-sm mb-4 ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                                    {activeWarning.reason}
                                </p>
                                <p className="text-xs text-amber-400 mb-6">
                                    Do not split your screen, switch tabs, or leave the quiz window. At {MAX_PROCTOR_WARNINGS} warnings the quiz will terminate automatically.
                                </p>
                                <div className="flex flex-wrap justify-center gap-3">
                                    {!isFullscreen && (
                                        <Button variant="outline" onClick={enterFullscreen} className="gap-1.5">
                                            <Maximize2 className="w-4 h-4" /> Enter Fullscreen
                                        </Button>
                                    )}
                                    <Button onClick={() => setActiveWarning(null)}>
                                        I Understand, Continue
                                    </Button>
                                </div>
                            </div>
                        </div>
                    )}

                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                        {/* Left: Main Question Area */}
                        <div className={`lg:col-span-8 rounded-xl border shadow-sm overflow-hidden ${isDark ? 'bg-slate-900/70 border-slate-800 text-slate-100' : 'bg-white border-slate-200 text-slate-900'}`}>
                            <div className={`px-6 py-4 border-b text-sm font-medium ${isDark ? 'border-slate-800 text-sky-400' : 'border-slate-200 text-[#155a9c]'}`}>
                                {currentStep + 1} of {totalQuestions} Question
                            </div>

                            <div className="p-6 space-y-5">
                                <h3 className="text-lg md:text-xl font-medium leading-snug">
                                    {quiz[currentStep]?.question}
                                </h3>

                                <div className="space-y-3">
                                    {(quiz[currentStep]?.options || []).map((option, i) => {
                                        const isSelected = answers[currentStep] === option;
                                        return (
                                            <button
                                                key={i}
                                                type="button"
                                                onClick={() => handleSelectOption(option)}
                                                className={`w-full px-4 py-3.5 rounded-lg border text-left text-sm md:text-base flex items-center gap-3.5 transition-all ${isSelected
                                                    ? isDark
                                                        ? 'border-[#1d78d4] bg-[#1d78d4]/15 text-white'
                                                        : 'border-[#1d78d4] bg-blue-50/70 text-slate-900'
                                                    : isDark
                                                        ? 'border-slate-800 bg-slate-950/40 hover:border-slate-700 text-slate-200'
                                                        : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-800'
                                                    }`}
                                            >
                                                <span className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 border transition-colors ${isSelected
                                                    ? 'bg-[#1d78d4] border-[#1d78d4] text-white'
                                                    : isDark
                                                        ? 'border-slate-600'
                                                        : 'border-slate-300'
                                                    }`}>
                                                    {isSelected ? <Check className="w-3 h-3 stroke-[3]" /> : null}
                                                </span>
                                                <span>{option}</span>
                                            </button>
                                        );
                                    })}
                                </div>

                                <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
                                    <div className="flex items-center gap-2">
                                        <button
                                            type="button"
                                            disabled={currentStep === 0}
                                            onClick={() => setCurrentStep(prev => Math.max(0, prev - 1))}
                                            className="px-4 py-2 rounded-md bg-[#0d6efd] hover:bg-[#0b5ed7] disabled:opacity-45 disabled:cursor-not-allowed text-white text-sm font-medium transition-colors"
                                        >
                                            « Prev
                                        </button>
                                        <button
                                            type="button"
                                            disabled={currentStep >= totalQuestions - 1}
                                            onClick={() => setCurrentStep(prev => Math.min(totalQuestions - 1, prev + 1))}
                                            className="px-4 py-2 rounded-md bg-[#0d6efd] hover:bg-[#0b5ed7] disabled:opacity-45 disabled:cursor-not-allowed text-white text-sm font-medium transition-colors"
                                        >
                                            Next »
                                        </button>
                                    </div>

                                    <button
                                        type="button"
                                        onClick={handleSubmitQuiz}
                                        className="px-5 py-2 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold transition-colors"
                                    >
                                        Submit Quiz
                                    </button>
                                </div>
                            </div>
                        </div>

                        {/* Right: Warning Bar + Proctor Cam + Question Grid */}
                        <div className={`lg:col-span-4 rounded-xl border p-4 shadow-sm space-y-4 ${isDark ? 'bg-slate-900/70 border-slate-800 text-slate-100' : 'bg-white border-slate-200 text-slate-900'}`}>
                            {/* Segmented Warning Bar */}
                            <div>
                                <div className="flex items-center justify-between mb-2">
                                    <span className="text-base font-medium">Warning</span>
                                    <span className={`text-xs font-semibold ${warnings.length > 0 ? 'text-red-400' : 'text-emerald-500'}`}>
                                        {warnings.length} / {MAX_PROCTOR_WARNINGS}
                                    </span>
                                </div>
                                <div className="grid grid-cols-5 gap-1.5">
                                    {Array.from({ length: MAX_PROCTOR_WARNINGS }).map((_, idx) => {
                                        let barColor = isDark ? 'bg-slate-700' : 'bg-slate-300';
                                        if (warnings.length === 0 && idx === 0) {
                                            barColor = 'bg-[#2e7d32]';
                                        } else if (idx < warnings.length) {
                                            barColor = warnings.length >= 4 ? 'bg-red-500' : 'bg-amber-500';
                                        }
                                        return <span key={idx} className={`h-2 rounded-full transition-colors ${barColor}`} />;
                                    })}
                                </div>
                            </div>

                            {/* Live Camera Feed with Proctor Detection Frame */}
                            <div className="relative aspect-[4/3] w-full rounded-lg overflow-hidden bg-slate-950 border border-slate-700/60 flex items-center justify-center">
                                <video
                                    ref={videoRef}
                                    autoPlay
                                    muted
                                    playsInline
                                    className="w-full h-full object-cover scale-x-[-1]"
                                />
                                {cameraActive && (
                                    <div className="pointer-events-none absolute inset-0">
                                        <div
                                            className={`absolute border-2 rounded-sm transition-all duration-200 ${cameraAlertActive ? 'border-red-500 shadow-[0_0_16px_rgba(239,68,68,0.6)]' : 'border-[#2563eb]'}`}
                                            style={faceBox ? {
                                                left: `${faceBox.left}%`,
                                                top: `${faceBox.top}%`,
                                                width: `${faceBox.width}%`,
                                                height: `${faceBox.height}%`
                                            } : {
                                                left: '22%',
                                                top: '12%',
                                                width: '56%',
                                                height: '76%'
                                            }}
                                        >
                                            <span className={`absolute -top-5 left-0 px-1.5 py-0.5 rounded text-[10px] font-bold text-white whitespace-nowrap ${cameraAlertActive ? 'bg-red-600' : 'bg-[#0d4a8a]'}`}>
                                                {faceConfidence}
                                            </span>
                                        </div>
                                        <span className={`absolute bottom-2 left-2 right-2 px-2 py-0.5 rounded text-[10px] font-semibold flex items-center justify-between bg-slate-950/75 backdrop-blur-sm ${cameraAlertActive ? 'text-red-300' : 'text-slate-200'}`}>
                                            <span>{cameraAction}</span>
                                            <span>Motion: {motionPercent}%</span>
                                        </span>
                                    </div>
                                )}
                                {!cameraActive && (
                                    <div className="absolute inset-0 flex flex-col items-center justify-center text-xs text-red-400 p-2 text-center bg-slate-950/90">
                                        <CameraOff className="w-6 h-6 mb-1" />
                                        Camera disconnected
                                    </div>
                                )}
                            </div>

                            {/* Question Grid */}
                            <div className="pt-1 border-t border-slate-700/20">
                                <h4 className="text-center text-base font-medium mb-3">Question Grid</h4>

                                <div className="flex items-center justify-center gap-4 text-xs mb-3">
                                    <span className="inline-flex items-center gap-1.5">
                                        <span className="w-6 h-6 rounded border border-[#6a9973] bg-[#6a9973]/15 text-[#4c8457] font-bold inline-flex items-center justify-center">
                                            {answeredCount}
                                        </span>
                                        <span>Answered</span>
                                    </span>
                                    <span className="inline-flex items-center gap-1.5">
                                        <span className="w-6 h-6 rounded border border-rose-400 bg-rose-500/10 text-rose-500 font-bold inline-flex items-center justify-center">
                                            {notAnsweredCount}
                                        </span>
                                        <span>Not Answered</span>
                                    </span>
                                </div>

                                <div className="grid grid-cols-5 gap-2">
                                    {quiz.map((_, idx) => {
                                        const isAnswered = answers[idx] !== undefined;
                                        const isCurrent = currentStep === idx;
                                        return (
                                            <button
                                                key={idx}
                                                type="button"
                                                onClick={() => setCurrentStep(idx)}
                                                className={`h-9 rounded text-sm font-medium border transition-all ${isAnswered
                                                    ? 'bg-[#6a9973] border-[#6a9973] text-white'
                                                    : isDark
                                                        ? 'bg-slate-950/50 border-slate-700 text-slate-300 hover:border-sky-400'
                                                        : 'bg-white border-slate-300 text-slate-700 hover:border-[#0d6efd]'
                                                    } ${isCurrent ? 'ring-2 ring-[#0d6efd] ring-offset-1 ring-offset-transparent' : ''}`}
                                            >
                                                {idx + 1}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            {/* Percentage Progress Bar */}
                            <div className="pt-1 border-t border-slate-700/20">
                                <div className={`w-full h-7 rounded border overflow-hidden relative ${isDark ? 'bg-slate-950 border-slate-700' : 'bg-slate-100 border-slate-200'}`}>
                                    <div
                                        className="h-full bg-[#92d050] transition-all duration-300"
                                        style={{ width: `${completionPct}%` }}
                                    />
                                    <span className="absolute inset-0 flex items-center px-2.5 text-xs font-bold text-slate-900">
                                        {completionPct}%
                                    </span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {showResults && (
                <Card className="p-8 md:p-10">
                    <div className="text-center mb-8">
                        <div className={`w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-4 ${quizTerminated ? 'bg-red-500/15' : 'bg-indigo-500/10'}`}>
                            {quizTerminated ? (
                                <ShieldAlert className="w-10 h-10 text-red-500" />
                            ) : (
                                <Trophy className="w-10 h-10 text-indigo-500" />
                            )}
                        </div>
                        <h2 className="text-3xl font-medium mb-2">
                            {quizTerminated ? 'Quiz Terminated' : 'Quiz Complete!'}
                        </h2>
                        <p className="text-slate-500 mb-5">
                            {quizTerminated
                                ? `Ended due to ${MAX_PROCTOR_WARNINGS} proctoring violations. Final Score: ${finalScore} out of ${totalQuestions}.`
                                : `You scored ${finalScore} out of ${totalQuestions} (${totalQuestions > 0 ? Math.round((finalScore / totalQuestions) * 100) : 0}%)`}
                        </p>

                        <div className={`max-w-md mx-auto p-4 rounded-xl border text-left text-xs ${warnings.length === 0 ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400' : 'border-amber-500/30 bg-amber-500/10 text-amber-300'}`}>
                            <p className="font-bold flex items-center gap-2 mb-1.5">
                                {warnings.length === 0 ? <ShieldCheck className="w-4 h-4 text-emerald-400" /> : <ShieldAlert className="w-4 h-4 text-amber-400" />}
                                Proctor Integrity Log ({warnings.length} {warnings.length === 1 ? 'warning' : 'warnings'})
                            </p>
                            {warnings.length === 0 ? (
                                <p className="opacity-90">No tab switches, split-screen, or focus violations detected.</p>
                            ) : (
                                <ul className="space-y-1 list-disc pl-4">
                                    {warnings.map((w, idx) => (
                                        <li key={idx}>{w.time} — {w.reason}</li>
                                    ))}
                                </ul>
                            )}
                        </div>
                    </div>

                    <div className="space-y-3 mb-8 max-w-3xl mx-auto">
                        {quiz.map((q, idx) => {
                            const userAns = answers[idx];
                            const isCorrect = userAns === q.correctAnswer;
                            return (
                                <div key={idx} className={`p-4 rounded-xl border text-sm ${isCorrect ? 'border-emerald-500/30 bg-emerald-500/5' : 'border-rose-500/30 bg-rose-500/5'}`}>
                                    <p className="font-semibold mb-1.5">{idx + 1}. {q.question}</p>
                                    <p className="text-xs text-slate-400">
                                        Your answer: <span className={isCorrect ? 'text-emerald-400 font-semibold' : 'text-rose-400 font-semibold'}>{userAns || 'Not answered'}</span>
                                        {!isCorrect && (
                                            <> · Correct: <span className="text-emerald-400 font-semibold">{q.correctAnswer}</span></>
                                        )}
                                    </p>
                                    {q.explanation && <p className="text-xs text-slate-500 mt-1.5">{q.explanation}</p>}
                                </div>
                            );
                        })}
                    </div>

                    <div className="flex gap-4 justify-center">
                        <Button onClick={handleResetQuiz}>Try Another</Button>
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
                    <div className="flex flex-wrap items-center gap-2 mb-8 pb-4 border-b border-slate-800/40">
                        {[
                            { id: 'overview', label: 'Dashboard' },
                            { id: 'planner', label: 'AI Planner' },
                            { id: 'analyzer', label: 'PDF Analyzer' },
                            { id: 'quiz', label: 'Quiz Engine' },
                            { id: 'doubts', label: 'Neuro-Chat' },
                            { id: 'analytics', label: 'Analytics' },
                            { id: 'notes', label: 'Handwritten Notes' },
                            { id: 'live', label: 'Live Study Room' },
                            { id: 'timer', label: 'Focus Timer' },
                        ].map(tab => (
                            <button
                                key={tab.id}
                                type="button"
                                onClick={() => setActiveTab(tab.id)}
                                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all border ${activeTab === tab.id
                                    ? 'bg-indigo-600 text-white border-indigo-500 shadow-[0_0_20px_rgba(79,70,229,0.35)]'
                                    : isDark
                                        ? 'border-slate-800 bg-slate-900/60 text-slate-300 hover:text-white hover:bg-slate-800'
                                        : 'border-slate-200 bg-white text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                                    }`}
                            >
                                {tab.label}
                            </button>
                        ))}
                    </div>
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
                                                        className={`w-full h-10 px-3 rounded-lg text-sm border focus:outline-none focus:ring-2 focus:ring-indigo-500/50 transition-all ${isDark ? 'bg-slate-800/50 border-slate-700/50 text-white' : 'bg-white border-slate-200 text-slate-900'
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
                                                        className={`w-full h-10 px-3 rounded-lg text-sm border focus:outline-none focus:ring-2 focus:ring-indigo-500/50 transition-all cursor-pointer ${isDark ? 'bg-slate-800/50 border-slate-700/50 text-white' : 'bg-white border-slate-200 text-slate-900'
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
                                                            className={`py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-tighter transition-all ${studyIntensity === mode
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
                                                                                    <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${task.priority === 'High' ? 'bg-red-500/10 text-red-500' :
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
                            <div className="mb-8 text-center">
                                <div className="inline-flex items-center gap-2 h-10 px-5 rounded-full bg-emerald-100 text-emerald-700 font-bold mb-4">
                                    <Sparkles className="w-4 h-4" /> AI-Powered Learning
                                </div>
                                <div className="flex items-center justify-center gap-4">
                                    <div className="w-16 h-16 md:w-20 md:h-20 rounded-[24px] bg-gradient-to-br from-emerald-400 to-teal-600 text-white flex items-center justify-center shadow-lg shadow-emerald-500/20">
                                        <BookOpen className="w-9 h-9 md:w-11 md:h-11" />
                                    </div>
                                    <h2 className="text-4xl md:text-6xl font-black tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-slate-800 via-teal-700 to-emerald-500">Material Intelligence</h2>
                                </div>
                                <p className={`text-lg md:text-xl mt-3 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>AI-powered document analysis and smart revision</p>
                                <div className="w-24 h-1.5 rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 mx-auto mt-5"></div>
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

                    {activeTab === 'live' && (
                        <section id="live" className="animate-in fade-in slide-in-from-bottom-4 duration-500">
                            <div className="mb-10 text-center">
                                <h2 className="text-4xl md:text-6xl font-bold tracking-tight mb-4 text-transparent bg-clip-text bg-gradient-to-r from-rose-400 to-orange-400">Live Skill Sessions</h2>
                                <p className={`text-xl font-light ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Sign in with Firebase and meet another student in a private Starfall video room.</p>
                            </div>
                            <LiveStudyRoom />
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
