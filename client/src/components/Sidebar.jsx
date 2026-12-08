import React from 'react';
import {
  LayoutDashboard,
  Briefcase,
  History,
  UserCheck,
  SlidersHorizontal,
  AlertTriangle,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'jobs', label: 'Discovered Jobs', icon: Briefcase },
  { id: 'history', label: 'Application History', icon: History },
  { id: 'profile', label: 'Personal Profile', icon: UserCheck },
  { id: 'settings', label: 'Automation Rules', icon: SlidersHorizontal },
  { id: 'logs', label: 'Error Logs', icon: AlertTriangle },
];

export default function Sidebar({ activeTab, onSelectTab, counts = {}, serverHealth }) {
  return (
    <aside className="w-64 shrink-0 bg-[#0B1120] text-slate-300 flex flex-col border-r border-slate-800/80 min-h-screen">
      {/* Brand */}
      <div className="h-16 px-5 flex items-center gap-3 border-b border-slate-800/80">
        <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center shadow-sm shadow-indigo-500/30">
          <Sparkles className="w-4 h-4 text-white" />
        </div>
        <div>
          <div className="text-sm font-semibold text-white tracking-tight">RemoteApply AI</div>
          <div className="text-[11px] text-slate-400">Authorized Automation</div>
        </div>
      </div>

      {/* Nav Links */}
      <nav className="flex-1 px-3 py-5 space-y-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          const badge = counts[item.id];
          return (
            <button
              key={item.id}
              onClick={() => onSelectTab(item.id)}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-150 ${
                isActive
                  ? 'bg-indigo-600/15 text-white border border-indigo-500/30 shadow-sm'
                  : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/60 border border-transparent'
              }`}
            >
              <span className="flex items-center gap-3">
                <Icon
                  className={`w-4 h-4 ${isActive ? 'text-indigo-400' : 'text-slate-400'}`}
                />
                {item.label}
              </span>
              {typeof badge === 'number' && badge > 0 && (
                <span
                  className={`px-2 py-0.5 text-[11px] rounded-full font-semibold ${
                    item.id === 'logs'
                      ? 'bg-rose-500/20 text-rose-300'
                      : isActive
                      ? 'bg-indigo-500/30 text-indigo-200'
                      : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  {badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Compliance & Hosting Footer */}
      <div className="p-4 border-t border-slate-800/80 space-y-3">
        <div className="rounded-lg bg-slate-900/90 border border-slate-800 p-3">
          <div className="flex items-center gap-2 text-xs font-medium text-emerald-400 mb-1">
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
            <span>Compliance Guard Active</span>
          </div>
          <p className="text-[11px] text-slate-400 leading-relaxed">
            Never fabricates credentials, never guesses legal/auth answers, and respects platform API boundaries.
          </p>
        </div>

        <div className="flex items-center justify-between text-[11px] text-slate-400 px-1">
          <span>AI Engine</span>
          <span className="font-medium text-slate-200">
            {serverHealth?.aiConfigured
              ? serverHealth.aiProvider === 'azure-openai'
                ? `Azure (${serverHealth.aiModel})`
                : serverHealth.aiModel
              : 'Local Matcher'}
          </span>
        </div>
        <div className="flex items-center justify-between text-[11px] text-slate-400 px-1">
          <span>Storage</span>
          <span className="font-medium text-slate-200">Browser localStorage</span>
        </div>
      </div>
    </aside>
  );
}
