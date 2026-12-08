import React, { useState } from 'react';
import { X, ExternalLink, Copy, Check, ShieldAlert, ShieldCheck } from 'lucide-react';

export default function JobDetailModal({ job, onClose }) {
  const [copied, setCopied] = useState(false);

  if (!job) return null;

  const copyCoverLetter = async () => {
    if (!job.coverLetter) return;
    try {
      await navigator.clipboard.writeText(job.coverLetter);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard fallback ignored
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-2xl w-full max-h-[88vh] flex flex-col overflow-hidden animate-fade-slide">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h3 className="text-base font-semibold text-slate-900">{job.title}</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {job.company} • {job.location} • {job.source}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-5 text-sm">
          {/* Authorization & Status Banner */}
          <div
            className={`p-3.5 rounded-xl border text-xs flex items-start gap-2.5 ${
              job.automationAuthorized
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-amber-50 border-amber-200 text-amber-900'
            }`}
          >
            {job.automationAuthorized ? (
              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            ) : (
              <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            )}
            <div>
              <p className="font-semibold">
                Status: {job.status} {job.confirmationId ? `(${job.confirmationId})` : ''}
              </p>
              <p className="mt-0.5 opacity-90">
                {job.statusReason || job.authorizationReason}
              </p>
            </div>
          </div>

          {/* AI Match Details */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <p className="text-xs font-semibold text-slate-700 mb-1.5">
                Matched Skills ({job.matchScore ?? 0}%)
              </p>
              <div className="flex flex-wrap gap-1.5">
                {(job.matchedSkills || []).length > 0 ? (
                  job.matchedSkills.map((s) => (
                    <span
                      key={s}
                      className="px-2 py-0.5 text-[11px] rounded bg-indigo-100 text-indigo-800 font-medium"
                    >
                      {s}
                    </span>
                  ))
                ) : (
                  <span className="text-xs text-slate-400">None detected</span>
                )}
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <p className="text-xs font-semibold text-slate-700 mb-1.5">
                Unmatched / Missing Skills
              </p>
              <div className="flex flex-wrap gap-1.5">
                {(job.missingSkills || []).length > 0 ? (
                  job.missingSkills.map((s) => (
                    <span
                      key={s}
                      className="px-2 py-0.5 text-[11px] rounded bg-slate-200 text-slate-700"
                    >
                      {s}
                    </span>
                  ))
                ) : (
                  <span className="text-xs text-slate-400">None</span>
                )}
              </div>
            </div>
          </div>

          {/* Cover Letter */}
          {job.coverLetter && (
            <div>
              <div className="flex items-center justify-between mb-2">
                <h4 className="text-xs font-semibold text-slate-700 uppercase tracking-wider">
                  Generated Cover Letter
                </h4>
                <button
                  onClick={copyCoverLetter}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-100 hover:bg-slate-200 text-xs font-medium text-slate-700 cursor-pointer"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Copy
                    </>
                  )}
                </button>
              </div>
              <pre className="whitespace-pre-wrap font-sans text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-xl p-4 leading-relaxed">
                {job.coverLetter}
              </pre>
            </div>
          )}

          {/* Application Questions */}
          {Array.isArray(job.answers) && job.answers.length > 0 && (
            <div>
              <h4 className="text-xs font-semibold text-slate-700 uppercase tracking-wider mb-2">
                Application Questions & Compliance Check
              </h4>
              <div className="space-y-2.5">
                {job.answers.map((item, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 text-xs"
                  >
                    <p className="font-semibold text-slate-800">{item.question}</p>
                    {item.requiresUserInput ? (
                      <p className="mt-1 text-amber-700 font-medium">
                        Requires user input — {item.reason}
                      </p>
                    ) : (
                      <p className="mt-1 text-slate-600">{item.answer}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Description excerpt */}
          {job.description && (
            <div>
              <h4 className="text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                Job Description Excerpt
              </h4>
              <p className="text-xs text-slate-600 leading-relaxed max-h-40 overflow-y-auto bg-slate-50 border border-slate-200 rounded-xl p-3">
                {job.description.slice(0, 1500)}
              </p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-3">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            Close
          </button>
          {job.applyUrl && (
            <a
              href={job.applyUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium"
            >
              <span>Open Application Page</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
