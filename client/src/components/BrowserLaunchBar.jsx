import React from 'react';
import { ExternalLink, Globe } from 'lucide-react';
import { useAutomation } from '../context/AutomationContext.jsx';

export default function BrowserLaunchBar() {
  const { openPlatformSearch, settings } = useAutomation();
  const primaryRole = settings.roles?.[0] || 'Full-Stack Developer';

  return (
    <div className="bg-white rounded-xl border border-slate-200/90 p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="flex items-start gap-3">
        <div className="w-9 h-9 rounded-lg bg-indigo-50 border border-indigo-100 flex items-center justify-center shrink-0">
          <Globe className="w-4 h-4 text-indigo-600" />
        </div>
        <div>
          <h3 className="text-xs font-semibold text-slate-900">
            Localhost Browser Quick Launch ({primaryRole} • Remote • Last 24h)
          </h3>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Opens your filtered LinkedIn & Naukri searches directly in your logged-in desktop browser.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={() => openPlatformSearch('linkedin')}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0A66C2] hover:bg-[#004182] text-white text-xs font-medium cursor-pointer transition-colors"
        >
          <span>Open LinkedIn Jobs</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={() => openPlatformSearch('naukri')}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium cursor-pointer transition-colors"
        >
          <span>Open Naukri Jobs</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
