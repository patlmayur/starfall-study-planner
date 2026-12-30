"use client";

import React, { useContext } from 'react';
import { 
  Sparkles, Sun, Moon, Zap, Trophy, LogOut
} from 'lucide-react';
import { ThemeContext } from './ThemeContext';
import { signOut } from 'firebase/auth';
import { auth } from '../lib/firebase';
import { useAuth } from './AuthProvider';

const GlobalNavbar = ({ onHomeClick, showApp, stats }) => {
  const { isDark, toggleDark } = useContext(ThemeContext);
  const { user } = useAuth();

  const handleSignOut = async () => {
    if (!auth) return;
    try {
      await signOut(auth);
    } catch (error) {
      console.error('Failed to sign out:', error);
    }
  };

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

        {showApp && (
          <button
            onClick={onHomeClick}
            className={`hidden sm:flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold border transition-all ${
              isDark
                ? 'border-slate-800 bg-slate-900/70 text-slate-300 hover:text-white hover:bg-slate-800'
                : 'border-slate-200 bg-white/80 text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            <Zap className="w-4 h-4 text-indigo-500" />
            Back to Home
          </button>
        )}

        {/* Right: Stats & Theme */}
        <div className="flex items-center gap-4 shrink-0">
          <div className="hidden md:flex items-center gap-2 min-w-0">
            <span className={`max-w-40 truncate text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`} title={user?.email || user?.displayName || ''}>
              {user?.displayName || user?.email}
            </span>
            <button
              onClick={handleSignOut}
              title="Sign out"
              aria-label="Sign out"
              className={`p-2 rounded-xl transition-all border ${isDark ? 'border-slate-800 bg-slate-900 hover:bg-slate-800 text-slate-300' : 'border-slate-200 bg-white shadow-sm hover:bg-slate-50 text-slate-600'}`}
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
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
