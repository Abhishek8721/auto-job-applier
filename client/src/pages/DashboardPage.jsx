import React, { useState } from 'react';
import StatCards from '../components/StatCards.jsx';
import PipelineProgress from '../components/PipelineProgress.jsx';
import ChartsSection from '../components/ChartsSection.jsx';
import ActivityFeed from '../components/ActivityFeed.jsx';
import JobCard from '../components/JobCard.jsx';
import JobDetailModal from '../components/JobDetailModal.jsx';
import BrowserLaunchBar from '../components/BrowserLaunchBar.jsx';
import { useAutomation } from '../context/AutomationContext.jsx';

export default function DashboardPage({ onNavigate }) {
  const {
    jobs,
    retryJob,
    openJobInBrowser,
    markJobAppliedManually,
    sourceStatuses,
  } = useAutomation();
  const [selectedJob, setSelectedJob] = useState(null);

  const recentJobs = jobs.slice(0, 6);

  return (
    <div className="space-y-6 animate-fade-slide">
      <StatCards />
      <BrowserLaunchBar />
      <PipelineProgress />
      <ChartsSection />

      <div className="grid grid-cols-1 xl:grid-cols-5 gap-6">
        <div className="xl:col-span-2">
          <ActivityFeed limit={30} />
        </div>

        <div className="xl:col-span-3 bg-white rounded-xl border border-slate-200/90 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Recent Evaluated Roles</h3>
              <p className="text-xs text-slate-500">
                Submitted via authorized APIs or prepared with direct links
              </p>
            </div>
            {jobs.length > 0 && (
              <button
                onClick={() => onNavigate('jobs')}
                className="text-xs font-medium text-indigo-600 hover:text-indigo-700 cursor-pointer"
              >
                View all ({jobs.length}) →
              </button>
            )}
          </div>

          {recentJobs.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-lg">
              No evaluated jobs yet. Save your Personal Profile and click{' '}
              <strong>Start Automation</strong>.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {recentJobs.map((job) => (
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
        </div>
      </div>

      {/* Source Status Overview */}
      {sourceStatuses.length > 0 && (
        <div className="bg-white rounded-xl border border-slate-200/90 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          <h3 className="text-sm font-semibold text-slate-900 mb-3">
            Configured Job Source Connections
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {sourceStatuses.map((src) => (
              <div
                key={src.source}
                className="p-3 rounded-lg border border-slate-200 bg-slate-50/70 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-slate-800">{src.source}</span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                      src.status === 'connected'
                        ? 'bg-emerald-100 text-emerald-800'
                        : src.status === 'not_authorized'
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-rose-100 text-rose-800'
                    }`}
                  >
                    {src.status === 'connected'
                      ? `${src.fetched} fetched`
                      : src.status === 'not_authorized'
                      ? 'Not Authorized'
                      : 'Error'}
                  </span>
                </div>
                <p className="mt-1.5 text-slate-500 leading-relaxed">
                  {src.note || src.error}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      <JobDetailModal job={selectedJob} onClose={() => setSelectedJob(null)} />
    </div>
  );
}
