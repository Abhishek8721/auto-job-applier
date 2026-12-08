import React from 'react';
import { CheckCircle2, Circle, Loader2 } from 'lucide-react';
import { useAutomation } from '../context/AutomationContext.jsx';

const STAGES = [
  { key: 'discover', label: 'Search Sources' },
  { key: 'filter', label: '24h & Remote Filter' },
  { key: 'analyze', label: 'AI Resume Match' },
  { key: 'prepare', label: 'Draft & Validate' },
  { key: 'submit', label: 'Submit / Prepare' },
];

export default function PipelineProgress() {
  const { automationStatus, pipelineProgress, dailyStats, settings } = useAutomation();

  const statusToStep = {
    Idle: 0,
    Discovering: 1,
    Analyzing: 3,
    Preparing: 4,
    Submitting: 5,
    Paused: pipelineProgress.currentStep || 3,
    Stopping: pipelineProgress.currentStep || 3,
    Completed: 5,
    'Limit Reached': 5,
    Error: pipelineProgress.currentStep || 1,
  };

  const activeStep = statusToStep[automationStatus] ?? 0;
  const queuePct =
    pipelineProgress.queueLength > 0
      ? Math.round((pipelineProgress.processedCount / pipelineProgress.queueLength) * 100)
      : automationStatus === 'Completed'
      ? 100
      : 0;

  return (
    <div className="bg-white rounded-xl border border-slate-200/90 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">Real-Time Automation Pipeline</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {pipelineProgress.currentJobTitle
              ? `Processing: ${pipelineProgress.currentJobTitle}`
              : pipelineProgress.stage}
          </p>
        </div>

        <div className="text-xs font-medium text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 self-start sm:self-auto">
          Queue: {pipelineProgress.processedCount} / {pipelineProgress.queueLength} • Daily:{' '}
          {dailyStats.submittedToday}/{settings.dailyLimit}
        </div>
      </div>

      {/* Stepper */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 mb-4">
        {STAGES.map((s, idx) => {
          const stepNum = idx + 1;
          const isDone =
            automationStatus === 'Completed' ||
            automationStatus === 'Limit Reached' ||
            activeStep > stepNum;
          const isCurrent =
            activeStep === stepNum &&
            ['Discovering', 'Analyzing', 'Preparing', 'Submitting'].includes(automationStatus);

          return (
            <div
              key={s.key}
              className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-xs font-medium transition-all ${
                isCurrent
                  ? 'bg-indigo-50 border-indigo-200 text-indigo-800'
                  : isDone
                  ? 'bg-emerald-50/70 border-emerald-200/80 text-emerald-800'
                  : 'bg-slate-50/70 border-slate-200/80 text-slate-500'
              }`}
            >
              {isCurrent ? (
                <Loader2 className="w-3.5 h-3.5 text-indigo-600 animate-spin shrink-0" />
              ) : isDone ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              ) : (
                <Circle className="w-3.5 h-3.5 text-slate-300 shrink-0" />
              )}
              <span className="truncate">{s.label}</span>
            </div>
          );
        })}
      </div>

      {/* Progress Bar */}
      <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-300 ${
            automationStatus === 'Error'
              ? 'bg-rose-500'
              : automationStatus === 'Paused'
              ? 'bg-amber-500'
              : 'bg-indigo-600'
          }`}
          style={{ width: `${queuePct}%` }}
        />
      </div>
    </div>
  );
}
