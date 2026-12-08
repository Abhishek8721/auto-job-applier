import React from 'react';
import { CloudOff, Loader2, Info } from 'lucide-react';
import { useAutomation } from '../context/AutomationContext.jsx';

export default function WakeupBanner({ onOpenProfile }) {
  const { wakeState, isRunning, profile, refreshHealth } = useAutomation();

  const missingProfile =
    !profile.fullName?.trim() || !profile.email?.trim() || !profile.phone?.trim();

  return (
    <div className="space-y-3">
      {wakeState === 'waking' && (
        <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-sm animate-fade-slide">
          <div className="flex items-center gap-2.5">
            <Loader2 className="w-4 h-4 animate-spin text-amber-600 shrink-0" />
            <span>
              <strong>Waking backend service:</strong> Free-tier hosting sleeps after inactivity and
              typically resumes within 15–40 seconds. Your local progress is safely preserved.
            </span>
          </div>
        </div>
      )}

      {wakeState === 'offline' && (
        <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 text-sm animate-fade-slide">
          <div className="flex items-center gap-2.5">
            <CloudOff className="w-4 h-4 text-rose-600 shrink-0" />
            <span>
              Unable to reach stateless backend API. Ensure the Express server is running or retry
              waking the service.
            </span>
          </div>
          <button
            onClick={refreshHealth}
            className="px-3 py-1 rounded-lg bg-white border border-rose-300 text-rose-800 text-xs font-medium hover:bg-rose-100 cursor-pointer shrink-0"
          >
            Retry Connection
          </button>
        </div>
      )}

      {isRunning && (
        <div className="flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-indigo-50/70 border border-indigo-200/80 text-indigo-900 text-xs">
          <Info className="w-4 h-4 text-indigo-600 shrink-0" />
          <span>
            Automation executes cleanly while this tab remains open (no background daemon required on
            Render free tier). Every discovered job and submission record is persisted immediately in{' '}
            <code className="font-mono bg-indigo-100/80 px-1 rounded">localStorage</code>.
          </span>
        </div>
      )}

      {missingProfile && (
        <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-700 text-sm">
          <span>
            Save your <strong>Full Name, Email, Phone, and Resume/Skills</strong> in Personal Profile
            so the AI evaluator can match jobs and prepare truthful applications.
          </span>
          <button
            onClick={onOpenProfile}
            className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-medium hover:bg-indigo-700 cursor-pointer shrink-0"
          >
            Complete Profile
          </button>
        </div>
      )}
    </div>
  );
}
