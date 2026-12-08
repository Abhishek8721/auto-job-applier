import React, { useMemo, useState } from 'react';
import { ExternalLink, FileText, Search } from 'lucide-react';
import JobDetailModal from '../components/JobDetailModal.jsx';
import { useAutomation } from '../context/AutomationContext.jsx';

const STATUS_STYLE = {
  submitted: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  prepared: 'bg-amber-50 text-amber-800 border-amber-200',
  failed: 'bg-rose-50 text-rose-700 border-rose-200',
};

export default function HistoryPage() {
  const { history } = useAutomation();
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return history;
    return history.filter(
      (h) =>
        (h.title || '').toLowerCase().includes(q) ||
        (h.company || '').toLowerCase().includes(q) ||
        (h.status || '').toLowerCase().includes(q)
    );
  }, [history, query]);

  return (
    <div className="space-y-4 animate-fade-slide">
      <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter history by role, company, or status..."
            className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
          />
        </div>
        <span className="text-xs font-medium text-slate-500">
          {filtered.length} recorded application{filtered.length === 1 ? '' : 's'}
        </span>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                <th className="py-3 px-4">Role & Company</th>
                <th className="py-3 px-4">Source</th>
                <th className="py-3 px-4">Match</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Confirmation / Notes</th>
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    No application records yet.
                  </td>
                </tr>
              ) : (
                filtered.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-900">{item.title}</div>
                      <div className="text-slate-500">{item.company}</div>
                    </td>
                    <td className="py-3 px-4 text-slate-600">{item.source}</td>
                    <td className="py-3 px-4 font-semibold text-indigo-700">
                      {item.matchScore ?? '-'}%
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                          STATUS_STYLE[item.status] || 'bg-slate-100 text-slate-700 border-slate-200'
                        }`}
                      >
                        {item.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-600 max-w-xs truncate">
                      {item.confirmationId || item.statusReason || '—'}
                    </td>
                    <td className="py-3 px-4 text-slate-500 whitespace-nowrap">
                      {new Date(item.timestamp).toLocaleString()}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          onClick={() => setSelected(item)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium cursor-pointer"
                        >
                          <FileText className="w-3 h-3" />
                          View
                        </button>
                        {item.applyUrl && (
                          <a
                            href={item.applyUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-medium"
                          >
                            Link
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <JobDetailModal job={selected} onClose={() => setSelected(null)} />
    </div>
  );
}
