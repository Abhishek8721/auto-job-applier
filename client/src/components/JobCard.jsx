import React from 'react';
import {
  ExternalLink,
  FileText,
  RotateCw,
  ShieldCheck,
  ShieldAlert,
  MapPin,
  Clock,
  Check,
} from 'lucide-react';

const STATUS_BADGE = {
  submitted: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  prepared: 'bg-amber-50 text-amber-800 border-amber-200',
  failed: 'bg-rose-50 text-rose-700 border-rose-200',
  below_threshold: 'bg-slate-100 text-slate-600 border-slate-200',
  analyzing: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  discovered: 'bg-sky-50 text-sky-700 border-sky-200',
};

const STATUS_LABEL = {
  submitted: 'Submitted',
  prepared: 'Prepared (Ready Link)',
  failed: 'Failed',
  below_threshold: 'Below Threshold',
  analyzing: 'Analyzing...',
  discovered: 'Queued',
};

function timeAgo(iso) {
  if (!iso) return 'Recent';
  const diffHrs = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / (1000 * 60 * 60)));
  if (diffHrs < 1) return 'Just now';
  if (diffHrs === 1) return '1h ago';
  return `${diffHrs}h ago`;
}

export default function JobCard({ job, onInspect, onRetry, onCopyAndOpen, onMarkApplied }) {
  const initial = (job.company || 'C').charAt(0).toUpperCase();
  const score = typeof job.matchScore === 'number' ? job.matchScore : null;

  return (
    <div className="bg-white rounded-xl border border-slate-200/90 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] hover:border-indigo-300/80 hover:shadow-md transition-all duration-150 flex flex-col justify-between gap-4 animate-fade-slide">
      <div>
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-slate-900 text-white font-semibold text-sm flex items-center justify-center shrink-0">
              {initial}
            </div>
            <div className="min-w-0">
              <h4 className="text-sm font-semibold text-slate-900 truncate" title={job.title}>
                {job.title}
              </h4>
              <p className="text-xs text-slate-600 truncate mt-0.5">{job.company}</p>
            </div>
          </div>

          {score !== null && (
            <span
              className={`px-2.5 py-1 rounded-full text-xs font-semibold shrink-0 border ${
                score >= 75
                  ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                  : score >= 60
                  ? 'bg-slate-100 text-slate-700 border-slate-200'
                  : 'bg-slate-50 text-slate-500 border-slate-200'
              }`}
            >
              {score}% Match
            </span>
          )}
        </div>

        {/* Meta Badges */}
        <div className="flex flex-wrap items-center gap-2 mt-3 text-[11px] text-slate-600">
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 text-slate-700">
            <MapPin className="w-3 h-3 text-slate-500" />
            {job.location || 'Remote'}
          </span>
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 text-slate-700">
            <Clock className="w-3 h-3 text-slate-500" />
            {timeAgo(job.postedAt)}
          </span>
          <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-medium">
            {job.source}
          </span>

          {job.automationAuthorized ? (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 font-medium">
              <ShieldCheck className="w-3 h-3" />
              Authorized API
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200 font-medium">
              <ShieldAlert className="w-3 h-3" />
              Manual Link Only
            </span>
          )}
        </div>

        {/* Matched Skills */}
        {Array.isArray(job.matchedSkills) && job.matchedSkills.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mt-3">
            {job.matchedSkills.slice(0, 5).map((skill) => (
              <span
                key={skill}
                className="px-2 py-0.5 text-[11px] font-medium rounded-md bg-indigo-50/80 text-indigo-700 border border-indigo-100"
              >
                {skill}
              </span>
            ))}
          </div>
        )}

        {job.summary && (
          <p className="mt-3 text-xs text-slate-600 line-clamp-2 leading-relaxed">{job.summary}</p>
        )}
      </div>

      {/* Footer */}
      <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
        <span
          className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border ${
            STATUS_BADGE[job.status] || STATUS_BADGE.discovered
          }`}
        >
          {STATUS_LABEL[job.status] || job.status}
        </span>

        <div className="flex flex-wrap items-center gap-1.5">
          {job.status === 'failed' && onRetry && (
            <button
              onClick={() => onRetry(job)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
            >
              <RotateCw className="w-3 h-3" />
              Retry
            </button>
          )}
          {job.status === 'prepared' && onMarkApplied && (
            <button
              onClick={() => onMarkApplied(job)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 cursor-pointer"
              title="Mark as applied after submitting in your browser"
            >
              <Check className="w-3 h-3" />
              Mark Applied
            </button>
          )}
          <button
            onClick={() => onInspect(job)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
          >
            <FileText className="w-3 h-3" />
            Details
          </button>
          {job.applyUrl && (
            <button
              type="button"
              onClick={() =>
                onCopyAndOpen
                  ? onCopyAndOpen(job)
                  : window.open(job.applyUrl, '_blank', 'noopener,noreferrer')
              }
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer"
              title="Copies cover letter and opens application link in browser"
            >
              <span>{job.coverLetter ? 'Copy & Open' : 'Apply'}</span>
              <ExternalLink className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
