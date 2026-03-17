'use client'

import React, { useState, useEffect } from 'react'

export function CoreSpinLoader({ className = "" }: { className?: string }) {
  const [loadingText, setLoadingText] = useState('Initializing')

  useEffect(() => {
    const states = ['Loading...', 'Fetching Data..', 'Syncing...', 'Processing..', 'Optimizing...']
    let i = 0
    const interval = setInterval(() => {
      i = (i + 1) % states.length
      setLoadingText(states[i])
    }, 1000)

    return () => clearInterval(interval)
  }, [])

  return (
    <div className={`flex flex-col items-center justify-center min-h-[160px] ${className}`}>
      <div className="relative w-56 h-56 flex items-center justify-center">

        {/* Outer Dashed Ring (Subtle Cyan) */}
        <div className="
          absolute inset-0 rounded-full border-[1.5px] border-dashed
          border-cyan-500/30
          animate-[spin_20s_linear_infinite]
        " />

        {/* Outer Solid Arc (Cyan) + Orbital Dot Track */}
        <div className="
          absolute inset-0 rounded-full border-[3px] border-transparent
          border-r-cyan-400 border-b-cyan-400
          shadow-[0_0_15px_rgba(34,211,238,0.3)]
          animate-[spin_3s_linear_infinite]
        ">
           {/* Orbital Dot attached to the Cyan Arc */}
           <div className="
            absolute top-[14%] right-[14%] translate-x-1/2 -translate-y-1/2
            w-2 h-2 rounded-full
            bg-cyan-300
            shadow-[0_0_8px_rgba(34,211,238,1)]
          " />
        </div>

        {/* Middle Solid Arc (Purple) */}
        <div className="
          absolute inset-3 rounded-full border-[3px] border-transparent
          border-l-purple-500 border-b-purple-500 
          shadow-[0_0_15px_rgba(168,85,247,0.3)]
          animate-[spin_4s_linear_infinite_reverse]
        " />

        {/* Inner Thin Arc (White/Gray) */}
        <div className="
          absolute inset-8 rounded-full border-[1.5px] border-transparent
          border-b-slate-300/80 border-l-slate-300/30
          animate-[spin_2s_ease-in-out_infinite]
        " />

        {/* Center Pulse Core (White) */}
        <div className="
          absolute w-2.5 h-2.5 rounded-full animate-pulse
          bg-slate-200
          shadow-[0_0_10px_rgba(255,255,255,0.7)]
        " />
      </div>
    </div>
  )
}
