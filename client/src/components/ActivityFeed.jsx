import React from 'react';
import { CheckCircle2, Info, AlertTriangle, XCircle } from 'lucide-react';
import { useAutomation } from '../context/AutomationContext.jsx';

const ICON_MAP = {
  success: { Icon: CheckCircle2, color: 'text-emerald-600 bg-emerald-50 border-emerald-200' },
  info: { Icon: Info, color: 'text-indigo-600 bg-indigo-50 border-indigo-200' },
  warning: { Icon: AlertTriangle, color: 'text-amber-600 bg-amber-50 border-amber-200' },
  error: { Icon: XCircle, color: 'text-rose-600 bg-rose-50 border-rose-200' },
};

function formatTime(iso) {
  try {
    return new Date(iso).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return '';
  }
}

export default function ActivityFeed({ limit = 25 }) {
  const { activity } = useAutomation();
  const items = activity.slice(0, limit);

  return (
    <div className="bg-white rounded-xl border border-slate-200/90 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] flex flex-col">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">Live Automation Activity Feed</h3>
          <p className="text-xs text-slate-500">Real-time discovery, AI evaluation, and submission events</p>
        </div>
        <span className="text-[11px] font-medium text-slate-500 bg-slate-100 px-2.5 py-0.5 rounded-full">
          {activity.length} events
        </span>
      </div>

      {items.length === 0 ? (
        <div className="py-12 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-lg">
          Click <strong>Start Automation</strong> to begin live job discovery and processing.
        </div>
      ) : (
        <div className="space-y-2.5 max-h-[360px] overflow-y-auto pr-1">
          {items.map((item) => {
            const cfg = ICON_MAP[item.type] || ICON_MAP.info;
            const Icon = cfg.Icon;
            return (
              <div
                key={item.id}
                className="flex items-start gap-3 p-2.5 rounded-lg border border-slate-100 bg-slate-50/50 hover:bg-slate-50 transition-colors animate-fade-slide"
              >
                <div
                  className={`w-7 h-7 rounded-lg border flex items-center justify-center shrink-0 mt-0.5 ${cfg.color}`}
                >
                  <Icon className="w-3.5 h-3.5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-slate-800 truncate">{item.title}</p>
                    <span className="text-[11px] text-slate-400 shrink-0 tabular-nums">
                      {formatTime(item.timestamp)}
                    </span>
                  </div>
                  {item.detail && (
                    <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">{item.detail}</p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
