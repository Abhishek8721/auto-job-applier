import React from 'react';
import { Play, Pause, Square, RotateCw, Radio } from 'lucide-react';
import { useAutomation } from '../context/AutomationContext.jsx';

const STATUS_STYLES = {
  Idle: 'bg-slate-100 text-slate-700 border-slate-200',
  Discovering: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  Analyzing: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  Preparing: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  Submitting: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  Paused: 'bg-amber-50 text-amber-700 border-amber-200',
  Stopping: 'bg-amber-50 text-amber-700 border-amber-200',
  'Limit Reached': 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Completed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Error: 'bg-rose-50 text-rose-700 border-rose-200',
};

const PAGE_TITLES = {
  dashboard: {
    title: 'Automation Dashboard',
    subtitle: 'One-click discovery, AI evaluation, and authorized remote submissions',
  },
  jobs: {
    title: 'Discovered Remote Jobs',
    subtitle: 'Filtered for last 24 hours, Remote ONLY, non-internship engineering roles',
  },
  history: {
    title: 'Application History',
    subtitle: 'Submitted confirmations, prepared manual links, and retry records',
  },
  profile: {
    title: 'Personal Profile & Resume',
    subtitle: 'Stored locally in browser localStorage — zero fabricated qualifications',
  },
  settings: {
    title: 'Automation Rules & Sources',
    subtitle: 'Daily limits, match threshold, default filters, and authorized integrations',
  },
  logs: {
    title: 'Error & Retry Logs',
    subtitle: 'Diagnostic history for temporary failures, API limits, and validation blocks',
  },
};

export default function TopBar({ activeTab }) {
  const {
    automationStatus,
    isRunning,
    isPaused,
    startAutomation,
    pauseAutomation,
    resumeAutomation,
    stopAutomation,
    wakeState,
  } = useAutomation();

  const meta = PAGE_TITLES[activeTab] || PAGE_TITLES.dashboard;
  const activeRun = ['Discovering', 'Analyzing', 'Preparing', 'Submitting'].includes(
    automationStatus
  );

  return (
    <header className="sticky top-0 z-20 h-16 bg-white/95 backdrop-blur border-b border-slate-200 px-6 flex items-center justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-base font-semibold text-slate-900 truncate">{meta.title}</h1>
        <p className="text-xs text-slate-500 truncate">{meta.subtitle}</p>
      </div>

      <div className="flex items-center gap-3 shrink-0">
        {/* Render Wake / Health Pill */}
        <div
          className="hidden md:flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full border border-slate-200 bg-slate-50 text-slate-600"
          title="Stateless backend status (Render free-tier aware)"
        >
          <span
            className={`w-2 h-2 rounded-full ${
              wakeState === 'awake'
                ? 'bg-emerald-500'
                : wakeState === 'waking'
                ? 'bg-amber-500 animate-pulse'
                : 'bg-rose-500'
            }`}
          />
          <span>
            {wakeState === 'awake'
              ? 'API Ready'
              : wakeState === 'waking'
              ? 'Waking Server...'
              : 'API Offline'}
          </span>
        </div>

        {/* Status Pill */}
        <div
          className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium border ${
            STATUS_STYLES[automationStatus] || STATUS_STYLES.Idle
          }`}
        >
          {activeRun && <Radio className="w-3.5 h-3.5 text-indigo-600 animate-pulse" />}
          <span>{automationStatus}</span>
        </div>

        {/* Controls */}
        {!isRunning ? (
          <button
            onClick={startAutomation}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 active:scale-[0.99] text-white text-sm font-medium shadow-sm shadow-indigo-600/20 transition-all cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>Start Automation</span>
          </button>
        ) : (
          <div className="flex items-center gap-2">
            {isPaused ? (
              <button
                onClick={resumeAutomation}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium shadow-sm transition-all cursor-pointer"
              >
                <RotateCw className="w-4 h-4" />
                <span>Resume</span>
              </button>
            ) : (
              <button
                onClick={pauseAutomation}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-sm font-medium transition-all cursor-pointer"
              >
                <Pause className="w-4 h-4" />
                <span>Pause</span>
              </button>
            )}
            <button
              onClick={stopAutomation}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-sm font-medium shadow-sm transition-all cursor-pointer"
            >
              <Square className="w-3.5 h-3.5 fill-current" />
              <span>Stop Automation</span>
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
