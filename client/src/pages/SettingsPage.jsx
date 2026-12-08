import React, { useState } from 'react';
import { CheckCircle2, Trash2 } from 'lucide-react';
import { useAutomation } from '../context/AutomationContext.jsx';
import { DEFAULT_SETTINGS } from '../services/storage.js';

export default function SettingsPage() {
  const { settings, updateSettings, clearAllRecords } = useAutomation();
  const [form, setForm] = useState(() => ({
    ...settings,
    rolesText: (settings.roles || DEFAULT_SETTINGS.roles).join('\n'),
  }));
  const [savedNotice, setSavedNotice] = useState('');

  const handleSave = (e) => {
    e.preventDefault();
    const roles = form.rolesText
      .split(/\r?\n/)
      .map((r) => r.trim())
      .filter(Boolean);

    updateSettings({
      roles: roles.length > 0 ? roles : DEFAULT_SETTINGS.roles,
      location: 'Remote ONLY',
      postedWithinHours: Number(form.postedWithinHours || 24),
      applicationPreference: form.applicationPreference,
      excludeInternships: Boolean(form.excludeInternships),
      excludeUnpaid: Boolean(form.excludeUnpaid),
      dailyLimit: Math.max(1, Math.min(100, Number(form.dailyLimit || 15))),
      matchThreshold: Math.max(0, Math.min(100, Number(form.matchThreshold ?? 70))),
      maxRetries: Math.max(1, Math.min(5, Number(form.maxRetries || 3))),
      includeAuthorizedSandbox: Boolean(form.includeAuthorizedSandbox),
      autoOpenSearchTabsOnStart: Boolean(form.autoOpenSearchTabsOnStart),
    });

    setSavedNotice('Automation rules saved.');
    setTimeout(() => setSavedNotice(''), 2500);
  };

  return (
    <form onSubmit={handleSave} className="max-w-4xl space-y-6 animate-fade-slide">
      <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-5">
        <h2 className="text-sm font-semibold text-slate-900">Limits & Match Thresholds</h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Daily Application Limit
            </label>
            <input
              type="number"
              min={1}
              max={100}
              value={form.dailyLimit}
              onChange={(e) => setForm({ ...form, dailyLimit: e.target.value })}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Job Match Threshold ({form.matchThreshold}%)
            </label>
            <input
              type="range"
              min={30}
              max={95}
              value={form.matchThreshold}
              onChange={(e) => setForm({ ...form, matchThreshold: Number(e.target.value) })}
              className="w-full accent-indigo-600 mt-2"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Max Retries (Temporary Failures)
            </label>
            <input
              type="number"
              min={1}
              max={5}
              value={form.maxRetries}
              onChange={(e) => setForm({ ...form, maxRetries: e.target.value })}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
            />
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
        <h2 className="text-sm font-semibold text-slate-900">Default Job Filters</h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Target Roles (one per line)
            </label>
            <textarea
              rows={5}
              value={form.rolesText}
              onChange={(e) => setForm({ ...form, rolesText: e.target.value })}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
            />
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Location</label>
              <input
                type="text"
                disabled
                value="Remote ONLY"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Posted Date Window (Hours)
              </label>
              <select
                value={form.postedWithinHours}
                onChange={(e) => setForm({ ...form, postedWithinHours: Number(e.target.value) })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
              >
                <option value={24}>Last 24 hours (Default)</option>
                <option value={48}>Last 48 hours</option>
                <option value={72}>Last 72 hours</option>
              </select>
            </div>

            <div className="pt-1 space-y-2">
              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.excludeInternships}
                  onChange={(e) => setForm({ ...form, excludeInternships: e.target.checked })}
                  className="rounded accent-indigo-600"
                />
                Exclude internships
              </label>
              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.excludeUnpaid}
                  onChange={(e) => setForm({ ...form, excludeUnpaid: e.target.checked })}
                  className="rounded accent-indigo-600"
                />
                Exclude unpaid positions
              </label>
            </div>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
        <h2 className="text-sm font-semibold text-slate-900">
          Target Platforms: LinkedIn & Naukri ONLY
        </h2>

        <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700 space-y-1.5">
          <p className="font-semibold text-slate-900">
            Authorized API Discovery (No Scraping / No Auth Bypass)
          </p>
          <p className="text-slate-600 leading-relaxed">
            Discovery is restricted exclusively to <strong>linkedin.com</strong> and{' '}
            <strong>naukri.com</strong> listings via authorized APIs. Configure{' '}
            <code className="font-mono bg-slate-200/70 px-1 rounded">JSEARCH_RAPIDAPI_KEY</code>,{' '}
            <code className="font-mono bg-slate-200/70 px-1 rounded">SERPAPI_API_KEY</code>, or
            official Partner tokens in <code className="font-mono">.env</code> / Render Environment
            Variables.
          </p>
        </div>

        <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer p-3 rounded-lg bg-slate-50 border border-slate-200">
          <input
            type="checkbox"
            checked={Boolean(form.autoOpenSearchTabsOnStart)}
            onChange={(e) => setForm({ ...form, autoOpenSearchTabsOnStart: e.target.checked })}
            className="mt-0.5 rounded accent-indigo-600"
          />
          <div>
            <span className="font-semibold text-slate-900">
              Auto-open filtered LinkedIn & Naukri search tabs when starting automation (localhost)
            </span>
            <p className="text-slate-500 mt-0.5">
              Launches your default desktop browser to your filtered 24h Remote LinkedIn & Naukri
              searches when you click <strong>Start Automation</strong>.
            </p>
          </div>
        </label>

        <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer p-3 rounded-lg bg-slate-50 border border-slate-200">
          <input
            type="checkbox"
            checked={form.includeAuthorizedSandbox}
            onChange={(e) => setForm({ ...form, includeAuthorizedSandbox: e.target.checked })}
            className="mt-0.5 rounded accent-indigo-600"
          />
          <div>
            <span className="font-semibold text-slate-900">
              Enable LinkedIn & Naukri Sandbox Demo Listings
            </span>
            <p className="text-slate-500 mt-0.5">
              Optional demo listings for testing end-to-end automated submission via{' '}
              <code className="font-mono">/api/authorized-ats/submit</code> without external job
              API keys. Keep unchecked in production when using live JSearch / SerpApi / Partner
              credentials.
            </p>
          </div>
        </label>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => {
            if (window.confirm('Clear all discovered jobs, history, daily counters, and logs?')) {
              clearAllRecords();
            }
          }}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-medium cursor-pointer"
        >
          <Trash2 className="w-3.5 h-3.5" />
          Reset Local Records
        </button>

        <div className="flex items-center gap-4">
          {savedNotice && (
            <span className="text-xs text-emerald-700 flex items-center gap-1">
              <CheckCircle2 className="w-4 h-4" />
              {savedNotice}
            </span>
          )}
          <button
            type="submit"
            className="px-5 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium shadow-sm cursor-pointer"
          >
            Save Rules
          </button>
        </div>
      </div>
    </form>
  );
}
