"use client";

import React, { useState } from 'react';
import { ThemeProvider } from "@/components/ThemeContext";
import LandingPage from "@/components/LandingPage";
import StudyPlanner from "@/components/StudyPlanner";
import GlobalNavbar from "@/components/GlobalNavbar";
import AuthProvider from "@/components/AuthProvider";
import VoiceAssistant from "@/components/VoiceAssistant";

export default function Home() {
  const [showApp, setShowApp] = useState(false);
  const [activeTab, setActiveTab] = useState('overview');
  const [userStats, setUserStats] = useState({ streak: 5, points: 1250 });

  const launchWithTab = (tab: string) => {
    setActiveTab(tab);
    setShowApp(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <ThemeProvider>
      <>
        <AuthProvider>
          <main className="min-h-screen">
            {showApp && (
              <GlobalNavbar
                showApp={showApp}
                onHomeClick={() => setShowApp(false)}
                stats={userStats}
              />
            )}

            {!showApp ? (
              <LandingPage
                onLaunch={(tab = 'planner') => launchWithTab(tab)}
                stats={userStats}
              />
            ) : (
              <StudyPlanner
                initialTab={activeTab}
                onBack={() => setShowApp(false)}
                stats={userStats}
                setStats={setUserStats}
              />
            )}
          </main>
        </AuthProvider>
        <VoiceAssistant onNavigate={launchWithTab} onHome={() => setShowApp(false)} />
      </>
    </ThemeProvider>
  );
}
