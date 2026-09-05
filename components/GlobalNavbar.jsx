"use client";

import React, { useContext } from 'react';
import { 
  Sparkles, LayoutDashboard, Calendar, MessageSquare, 
  FileText, Brain, Timer, BarChart3, Sun, Moon, Zap, Trophy, PenLine
} from 'lucide-react';
import { ThemeContext } from './ThemeContext';

const GlobalNavbar = ({ activeTab, setActiveTab, onHomeClick, showApp, setShowApp, stats }) => {
  const { isDark, toggleDark } = useContext(ThemeContext);

  const navItems = [
    { id: 'overview', label: 'Overview', icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'planner', label: 'Generator', icon: <Calendar className="w-4 h-4" /> },
    { id: 'notes', label: 'Notes', icon: <PenLine className="w-4 h-4" /> },
    { id: 'doubts', label: 'Doubts', icon: <MessageSquare className="w-4 h-4" /> },
    { id: 'analyzer', label: 'Analyzer', icon: <FileText className="w-4 h-4" /> },
    { id: 'quiz', label: 'Quizzes', icon: <Brain className="w-4 h-4" /> },
    { id: 'timer', label: 'Focus', icon: <Timer className="w-4 h-4" /> },
    { id: 'analytics', label: 'Analytics', icon: <BarChart3 className="w-4 h-4" /> },
  ];

  return (
    <nav className={`fixed top-0 w-full z-50 transition-all duration-500 border-b ${
      isDark 
        ? 'bg-slate-950/40 backdrop-blur-xl border-slate-800/50 shadow-[0_4px_30px_rgba(0,0,0,0.1)]' 
        : 'bg-white/40 backdrop-blur-xl border-slate-200/50 shadow-[0_4px_30px_rgba(0,0,0,0.05)]'
    }`}>
      <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between gap-4">
        {/* Left: Branding */}
        <div 
          onClick={onHomeClick}
          className="flex items-center gap-3 group cursor-pointer shrink-0"
        >
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-600 to-violet-700 flex items-center justify-center shadow-[0_0_20px_rgba(79,70,229,0.4)] group-hover:shadow-[0_0_30px_rgba(79,70,229,0.6)] group-hover:scale-105 transition-all duration-300">
            <Sparkles className="w-6 h-6 text-white" />
          </div>
          <div className="hidden sm:flex flex-col">
            <span className="text-sm font-black tracking-tighter uppercase leading-tight bg-clip-text text-transparent bg-gradient-to-r from-white to-indigo-300 dark:from-white dark:to-indigo-300">AI Study</span>
            <span className="text-[10px] font-bold tracking-[0.2em] uppercase leading-tight text-indigo-500">Architect</span>
          </div>
        </div>

        <div className="flex-1 max-w-2xl overflow-x-auto no-scrollbar relative">
          <div className={`inline-flex items-center p-1.5 rounded-2xl relative transition-colors duration-500 ${isDark ? 'bg-slate-900/40 border border-slate-800/50' : 'bg-slate-100/50 border border-slate-200/50'}`}>
            <button
              onClick={onHomeClick}
              className={`relative z-10 flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all duration-300 ${
                !showApp 
                  ? 'text-white' 
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-slate-300'
              }`}
            >
              {!showApp && (
                <div className="absolute inset-0 bg-indigo-600 rounded-xl shadow-[0_4px_12px_rgba(79,70,229,0.4)] animate-in fade-in zoom-in duration-300 -z-10" />
              )}
              <Zap className={`w-4 h-4 ${!showApp ? 'text-white' : 'text-indigo-500'}`} />
              Home
            </button>
            
            {navItems.map((item) => (
              <button
                key={item.id}
                onClick={() => {
                  setShowApp(true);
                  setActiveTab(item.id);
                }}
                className={`relative z-10 flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all duration-300 whitespace-nowrap ${
                  showApp && activeTab === item.id
                    ? 'text-white' 
                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-slate-300'
                }`}
              >
                {showApp && activeTab === item.id && (
                  <div className="absolute inset-0 bg-indigo-600 rounded-xl shadow-[0_4px_12px_rgba(79,70,229,0.4)] animate-in fade-in zoom-in duration-300 -z-10" />
                )}
                <span className={showApp && activeTab === item.id ? 'text-white' : 'text-indigo-500/80'}>{item.icon}</span>
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {/* Right: Stats & Theme */}
        <div className="flex items-center gap-4 shrink-0">
          <div className="hidden lg:flex items-center gap-6 border-l border-slate-800 pl-6 h-8">
            <div className="flex flex-col items-end">
              <span className="text-[10px] uppercase tracking-widest text-slate-500 font-bold leading-none">Streak</span>
              <div className="flex items-center gap-1">
                <span className="text-sm font-bold">{stats?.streak || 0} Days</span>
                <Zap className="w-3 h-3 text-orange-500 fill-orange-500" />
              </div>
            </div>
            <div className="flex flex-col items-end">
              <span className="text-[10px] uppercase tracking-widest text-slate-500 font-bold leading-none">Points</span>
              <div className="flex items-center gap-1">
                <span className="text-sm font-bold">{stats?.points || 0}</span>
                <Trophy className="w-3 h-3 text-amber-500" />
              </div>
            </div>
          </div>

          <button 
            onClick={toggleDark}
            className={`p-2 rounded-xl transition-all border ${
              isDark ? 'border-slate-800 bg-slate-900 hover:bg-slate-800' : 'border-slate-200 bg-white shadow-sm hover:bg-slate-50'
            }`}
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </div>
    </nav>
  );
};

export default GlobalNavbar;
