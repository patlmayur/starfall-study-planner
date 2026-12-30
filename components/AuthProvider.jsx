"use client";

import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup
} from 'firebase/auth';
import { AlertCircle, Loader2, LockKeyhole, Mail, Sparkles } from 'lucide-react';
import { auth } from '../lib/firebase';
import { ThemeContext } from './ThemeContext';

const AuthContext = createContext({ user: null, loading: true });

export const useAuth = () => useContext(AuthContext);

function SignInScreen() {
  const { isDark } = useContext(ThemeContext);
  const [mode, setMode] = useState('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const showError = (reason) => {
    const code = reason?.code;
    if (code === 'auth/invalid-credential' || code === 'auth/wrong-password') {
      setError('Email or password is incorrect.');
    } else if (code === 'auth/email-already-in-use') {
      setError('An account already uses this email. Sign in instead.');
    } else if (code === 'auth/weak-password') {
      setError('Choose a password with at least 6 characters.');
    } else {
      setError(reason?.message || 'Unable to sign in. Please try again.');
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!auth) {
      setError('Firebase Authentication is not configured for this website.');
      return;
    }
    setError('');
    setIsSubmitting(true);
    try {
      if (mode === 'signin') {
        await signInWithEmailAndPassword(auth, email.trim(), password);
      } else {
        await createUserWithEmailAndPassword(auth, email.trim(), password);
      }
    } catch (reason) {
      showError(reason);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    if (!auth) {
      setError('Firebase Authentication is not configured for this website.');
      return;
    }
    setError('');
    setIsSubmitting(true);
    try {
      await signInWithPopup(auth, new GoogleAuthProvider());
    } catch (reason) {
      showError(reason);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className={`min-h-screen flex items-center justify-center px-4 py-12 ${isDark ? 'bg-slate-950 text-white' : 'bg-slate-50 text-slate-900'}`}>
      <div className={`w-full max-w-md rounded-3xl border p-7 md:p-9 shadow-2xl ${isDark ? 'border-slate-800 bg-slate-900/80' : 'border-slate-200 bg-white'}`}>
        <div className="text-center mb-7">
          <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-indigo-600 flex items-center justify-center shadow-lg shadow-indigo-600/25">
            <Sparkles className="w-7 h-7 text-white" />
          </div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-indigo-500 mb-2">Starfall Study</p>
          <h1 className="text-2xl md:text-3xl font-bold">{mode === 'signin' ? 'Welcome back' : 'Create your account'}</h1>
          <p className={`text-sm mt-2 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
            Sign in once to access your study tools and live rooms.
          </p>
        </div>

        <button
          type="button"
          disabled={isSubmitting}
          onClick={handleGoogleSignIn}
          className={`w-full flex items-center justify-center gap-2 py-3 rounded-xl border font-semibold transition-colors disabled:opacity-60 ${isDark ? 'border-slate-700 bg-slate-950/50 hover:bg-slate-800' : 'border-slate-200 bg-white hover:bg-slate-50'}`}
        >
          <span className="text-lg font-bold text-rose-500">G</span>
          Continue with Google
        </button>

        <div className={`flex items-center gap-3 my-5 text-xs ${isDark ? 'text-slate-600' : 'text-slate-400'}`}>
          <span className={`h-px flex-1 ${isDark ? 'bg-slate-800' : 'bg-slate-200'}`} />
          OR CONTINUE WITH EMAIL
          <span className={`h-px flex-1 ${isDark ? 'bg-slate-800' : 'bg-slate-200'}`} />
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <label className="block">
            <span className="sr-only">Email address</span>
            <span className="relative block">
              <Mail className={`absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 ${isDark ? 'text-slate-500' : 'text-slate-400'}`} />
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={event => setEmail(event.target.value)}
                placeholder="Email address"
                className="w-full pl-10 pr-4 py-3 rounded-xl border outline-none focus:ring-2 focus:ring-indigo-500/40"
                style={{ background: isDark ? '#020617' : '#fff', borderColor: isDark ? '#334155' : '#cbd5e1', color: isDark ? '#f8fafc' : '#0f172a' }}
              />
            </span>
          </label>
          <label className="block">
            <span className="sr-only">Password</span>
            <span className="relative block">
              <LockKeyhole className={`absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 ${isDark ? 'text-slate-500' : 'text-slate-400'}`} />
              <input
                type="password"
                required
                minLength={6}
                autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                value={password}
                onChange={event => setPassword(event.target.value)}
                placeholder="Password (at least 6 characters)"
                className="w-full pl-10 pr-4 py-3 rounded-xl border outline-none focus:ring-2 focus:ring-indigo-500/40"
                style={{ background: isDark ? '#020617' : '#fff', borderColor: isDark ? '#334155' : '#cbd5e1', color: isDark ? '#f8fafc' : '#0f172a' }}
              />
            </span>
          </label>

          {error && (
            <p role="alert" className="flex items-start gap-2 text-sm text-rose-500">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              {error}
            </p>
          )}

          <button type="submit" disabled={isSubmitting} className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold transition-colors disabled:opacity-60">
            {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
            {mode === 'signin' ? 'Sign in' : 'Create account'}
          </button>
        </form>

        <button
          type="button"
          onClick={() => { setError(''); setMode(mode === 'signin' ? 'signup' : 'signin'); }}
          className="w-full mt-5 text-sm font-semibold text-indigo-500 hover:text-indigo-400"
        >
          {mode === 'signin' ? 'New to Starfall? Create an account' : 'Already registered? Sign in'}
        </button>
      </div>
    </main>
  );
}

export default function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!auth) {
      setLoading(false);
      return undefined;
    }
    return onAuthStateChanged(auth, currentUser => {
      setUser(currentUser);
      setLoading(false);
    });
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading }}>
      {loading ? (
        <main className="min-h-screen flex items-center justify-center bg-slate-950 text-white">
          <Loader2 className="w-7 h-7 animate-spin text-indigo-400" />
        </main>
      ) : user ? children : <SignInScreen />}
    </AuthContext.Provider>
  );
}
