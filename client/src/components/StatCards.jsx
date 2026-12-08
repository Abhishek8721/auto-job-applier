import React from 'react';
import {
  Search,
  Globe,
  Sparkles,
  Send,
  XCircle,
  Clock,
  Gauge,
  Activity,
} from 'lucide-react';
import { useAutomation } from '../context/AutomationContext.jsx';

export default function StatCards() {
  const { dailyStats, settings, automationStatus } = useAutomation();

  const limit = Number(settings.dailyLimit || 15);
  const limitPct = Math.min(100, Math.round((dailyStats.submittedToday / Math.max(1, limit)) * 100));

  const cards = [
    {
      label: 'Jobs discovered today',
      value: dailyStats.discoveredToday,
      sub: `${dailyStats.duplicatesRemovedToday} duplicates removed`,
      icon: Search,
      accent: 'text-indigo-600 bg-indigo-50 border-indigo-100',
    },
    {
      label: 'Remote jobs found',
      value: dailyStats.remoteFoundToday,
      sub: 'Remote ONLY • Last 24h',
      icon: Globe,
      accent: 'text-sky-600 bg-sky-50 border-sky-100',
    },
    {
      label: 'Jobs matching resume',
      value: dailyStats.matchedToday,
      sub: `Threshold ≥ ${settings.matchThreshold}%`,
      icon: Sparkles,
      accent: 'text-violet-600 bg-violet-50 border-violet-100',
    },
    {
      label: 'Applications submitted',
      value: dailyStats.submittedToday,
      sub: 'Authorized API integrations',
      icon: Send,
      accent: 'text-emerald-600 bg-emerald-50 border-emerald-100',
    },
    {
      label: 'Applications failed',
      value: dailyStats.failedToday,
      sub: 'After automatic retries',
      icon: XCircle,
      accent: 'text-rose-600 bg-rose-50 border-rose-100',
    },
    {
      label: 'Applications pending',
      value: dailyStats.pendingToday,
      sub: 'Prepared with direct links',
      icon: Clock,
      accent: 'text-amber-600 bg-amber-50 border-amber-100',
    },
    {
      label: 'Daily application limit',
      value: `${dailyStats.submittedToday} / ${limit}`,
      sub: `${limitPct}% daily quota used`,
      icon: Gauge,
      accent: 'text-slate-700 bg-slate-100 border-slate-200',
      progress: limitPct,
    },
    {
      label: 'Current automation status',
      value: automationStatus,
      sub: 'Stateless + localStorage sync',
      icon: Activity,
      accent:
        automationStatus === 'Error'
          ? 'text-rose-600 bg-rose-50 border-rose-100'
          : automationStatus === 'Paused'
          ? 'text-amber-600 bg-amber-50 border-amber-100'
          : 'text-indigo-600 bg-indigo-50 border-indigo-100',
      isText: true,
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <div
            key={card.label}
            className="bg-white rounded-xl border border-slate-200/90 p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] hover:border-slate-300 transition-all duration-150"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-medium text-slate-500 truncate">{card.label}</p>
                <p
                  className={`mt-1.5 font-semibold tracking-tight text-slate-900 ${
                    card.isText ? 'text-lg' : 'text-2xl'
                  }`}
                >
                  {card.value}
                </p>
              </div>
              <div
                className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 ${card.accent}`}
              >
                <Icon className="w-4 h-4" />
              </div>
            </div>

            {typeof card.progress === 'number' ? (
              <div className="mt-3">
                <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-indigo-600 rounded-full transition-all duration-300"
                    style={{ width: `${card.progress}%` }}
                  />
                </div>
                <p className="mt-1.5 text-[11px] text-slate-500">{card.sub}</p>
              </div>
            ) : (
              <p className="mt-2.5 text-[11px] text-slate-500 truncate">{card.sub}</p>
            )}
          </div>
        );
      })}
    </div>
  );
}
