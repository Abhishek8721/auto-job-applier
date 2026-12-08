import React from 'react';
import { useAutomation } from '../context/AutomationContext.jsx';

export default function ChartsSection() {
  const { jobs, dailyStats } = useAutomation();

  // Funnel bars
  const funnelData = [
    { label: 'Discovered (24h)', value: dailyStats.discoveredToday, color: 'bg-slate-700' },
    { label: 'Remote ONLY', value: dailyStats.remoteFoundToday, color: 'bg-sky-500' },
    { label: 'Resume Matched', value: dailyStats.matchedToday, color: 'bg-indigo-600' },
    { label: 'Prepared (Link)', value: dailyStats.pendingToday, color: 'bg-amber-500' },
    { label: 'Auto-Submitted', value: dailyStats.submittedToday, color: 'bg-emerald-500' },
  ];
  const maxFunnel = Math.max(1, ...funnelData.map((d) => d.value));

  // Match score distribution buckets across stored jobs
  const buckets = [
    { label: '85–100%', min: 85, max: 100, color: '#4F46E5' },
    { label: '70–84%', min: 70, max: 84, color: '#6366F1' },
    { label: '50–69%', min: 50, max: 69, color: '#94A3B8' },
    { label: '0–49%', min: 0, max: 49, color: '#CBD5E1' },
  ].map((b) => ({
    ...b,
    count: jobs.filter(
      (j) => typeof j.matchScore === 'number' && j.matchScore >= b.min && j.matchScore <= b.max
    ).length,
  }));
  const maxBucket = Math.max(1, ...buckets.map((b) => b.count));

  // Source breakdown
  const sourceCounts = jobs.reduce((acc, j) => {
    const key = j.source || 'Unknown';
    acc[key] = (acc[key] || 0) + 1;
    return acc;
  }, {});
  const topSources = Object.entries(sourceCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      {/* Funnel Chart */}
      <div className="bg-white rounded-xl border border-slate-200/90 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <h3 className="text-sm font-semibold text-slate-900">Today's Pipeline Funnel</h3>
        <p className="text-xs text-slate-500 mb-4">Conversion from discovery to submission</p>
        <div className="space-y-3">
          {funnelData.map((item) => {
            const pct = Math.round((item.value / maxFunnel) * 100);
            return (
              <div key={item.label}>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-600 font-medium">{item.label}</span>
                  <span className="text-slate-900 font-semibold">{item.value}</span>
                </div>
                <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${item.color}`}
                    style={{ width: `${item.value === 0 ? 0 : Math.max(4, pct)}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Match Score SVG Bar Chart */}
      <div className="bg-white rounded-xl border border-slate-200/90 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] flex flex-col">
        <h3 className="text-sm font-semibold text-slate-900">Resume Match Distribution</h3>
        <p className="text-xs text-slate-500 mb-4">AI relevance score across evaluated roles</p>

        <div className="flex-1 flex items-end justify-between gap-3 pt-4 pb-1 min-h-[150px]">
          {buckets.map((b) => {
            const heightPct = b.count === 0 ? 6 : Math.max(14, Math.round((b.count / maxBucket) * 100));
            return (
              <div key={b.label} className="flex-1 flex flex-col items-center gap-2 h-full justify-end">
                <span className="text-xs font-semibold text-slate-700">{b.count}</span>
                <div className="w-full max-w-[44px] h-28 bg-slate-100 rounded-lg flex items-end overflow-hidden">
                  <div
                    className="w-full rounded-t-md transition-all duration-300"
                    style={{ height: `${heightPct}%`, backgroundColor: b.color }}
                  />
                </div>
                <span className="text-[11px] font-medium text-slate-500">{b.label}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Source Breakdown */}
      <div className="bg-white rounded-xl border border-slate-200/90 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <h3 className="text-sm font-semibold text-slate-900">Authorized Job Sources</h3>
        <p className="text-xs text-slate-500 mb-4">Evaluated opportunities by platform</p>

        {topSources.length === 0 ? (
          <div className="h-36 flex items-center justify-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-lg">
            Start automation to populate source analytics
          </div>
        ) : (
          <div className="space-y-2.5">
            {topSources.map(([src, count]) => (
              <div
                key={src}
                className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-50 border border-slate-200/70"
              >
                <span className="text-xs font-medium text-slate-700 truncate pr-2">{src}</span>
                <span className="text-xs font-semibold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-full">
                  {count}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
