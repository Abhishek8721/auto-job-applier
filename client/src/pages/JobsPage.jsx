import React, { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import JobCard from '../components/JobCard.jsx';
import JobDetailModal from '../components/JobDetailModal.jsx';
import BrowserLaunchBar from '../components/BrowserLaunchBar.jsx';
import { useAutomation } from '../context/AutomationContext.jsx';

const FILTERS = [
  { id: 'all', label: 'All Jobs' },
  { id: 'submitted', label: 'Submitted' },
  { id: 'prepared', label: 'Prepared (Link)' },
  { id: 'failed', label: 'Failed' },
  { id: 'below_threshold', label: 'Below Threshold' },
];

export default function JobsPage() {
  const { jobs, retryJob, openJobInBrowser, markJobAppliedManually } = useAutomation();
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedJob, setSelectedJob] = useState(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return jobs.filter((job) => {
      if (statusFilter !== 'all' && job.status !== statusFilter) return false;
      if (!q) return true;
      return (
        (job.title || '').toLowerCase().includes(q) ||
        (job.company || '').toLowerCase().includes(q) ||
        (job.source || '').toLowerCase().includes(q) ||
        (job.matchedSkills || []).some((s) => s.toLowerCase().includes(q))
      );
    });
  }, [jobs, query, statusFilter]);

  return (
    <div className="space-y-5 animate-fade-slide">
      <BrowserLaunchBar />
      <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by role, company, source, or skill..."
            className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              onClick={() => setStatusFilter(f.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                statusFilter === f.id
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white rounded-xl border border-dashed border-slate-200 p-12 text-center text-sm text-slate-400">
          No matching jobs found. Run automation or adjust your filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((job) => (
            <JobCard
              key={job.dedupeHash || `${job.source}-${job.externalId}`}
              job={job}
              onInspect={setSelectedJob}
              onRetry={retryJob}
              onCopyAndOpen={openJobInBrowser}
              onMarkApplied={markJobAppliedManually}
            />
          ))}
        </div>
      )}

      <JobDetailModal job={selectedJob} onClose={() => setSelectedJob(null)} />
    </div>
  );
}
