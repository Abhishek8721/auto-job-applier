import React, { useState } from 'react';
import { Upload, CheckCircle2, ShieldCheck, Loader2, FileText } from 'lucide-react';
import { api } from '../services/api.js';
import { useAutomation } from '../context/AutomationContext.jsx';

export default function ProfilePage() {
  const { profile, updateProfile } = useAutomation();
  const [form, setForm] = useState(() => ({
    ...profile,
    skillsText: Array.isArray(profile.skills) ? profile.skills.join(', ') : '',
  }));
  const [parsing, setParsing] = useState(false);
  const [savedNotice, setSavedNotice] = useState('');
  const [parseNotice, setParseNotice] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const handleField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const applyParsedFields = (parsed, fileName = '') => {
    setForm((prev) => {
      const mergedSkills = Array.from(
        new Set([
          ...(prev.skillsText
            ? prev.skillsText
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean)
            : []),
          ...(parsed.skills || []),
        ])
      );

      return {
        ...prev,
        fullName: prev.fullName || parsed.fullName || '',
        email: prev.email || parsed.email || '',
        phone: prev.phone || parsed.phone || '',
        skillsText: mergedSkills.join(', '),
        experience: prev.experience || parsed.experience || '',
        projects: prev.projects || parsed.projects || '',
        education: prev.education || parsed.education || '',
        rawResumeText: parsed.rawResumeText || prev.rawResumeText || '',
        resumeFileName: fileName || prev.resumeFileName || '',
      };
    });
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg('');
    setParseNotice('');
    setParsing(true);
    try {
      const res = await api.parseResumeFile(file);
      applyParsedFields(res.parsed, file.name);
      setParseNotice(res.notice || 'Resume parsed factually.');
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setParsing(false);
    }
  };

  const handleParseRawText = async () => {
    if (!form.rawResumeText?.trim()) return;
    setErrorMsg('');
    setParseNotice('');
    setParsing(true);
    try {
      const res = await api.parseResumeText(form.rawResumeText);
      applyParsedFields(res.parsed, form.resumeFileName || 'pasted-resume.txt');
      setParseNotice(res.notice || 'Resume text parsed factually.');
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setParsing(false);
    }
  };

  const handleSave = (e) => {
    e.preventDefault();
    const skills = form.skillsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const saved = updateProfile({
      fullName: form.fullName.trim(),
      email: form.email.trim(),
      phone: form.phone.trim(),
      skills,
      experience: form.experience.trim(),
      projects: form.projects.trim(),
      education: form.education.trim(),
      workAuthorization: form.workAuthorization,
      sponsorshipPreference: form.sponsorshipPreference,
      rawResumeText: form.rawResumeText,
      resumeFileName: form.resumeFileName,
    });

    setForm({
      ...saved,
      skillsText: saved.skills.join(', '),
    });
    setSavedNotice('Profile saved to browser localStorage.');
    setTimeout(() => setSavedNotice(''), 3000);
  };

  return (
    <form onSubmit={handleSave} className="max-w-4xl space-y-6 animate-fade-slide">
      {/* Truthfulness Policy */}
      <div className="p-4 rounded-xl bg-indigo-50/70 border border-indigo-200 flex items-start gap-3 text-xs text-indigo-950">
        <ShieldCheck className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
        <div>
          <p className="font-semibold">Zero-Fabrication Profile Guarantee</p>
          <p className="mt-0.5 text-indigo-900/80 leading-relaxed">
            Your resume and profile are saved strictly in browser <code className="font-mono">localStorage</code>.
            Missing fields remain blank and are never invented. Any job asking unanswered legal,
            work authorization, sponsorship, or demographic questions is automatically marked{' '}
            <strong>Prepared</strong> for your direct review.
          </p>
        </div>
      </div>

      {/* Resume Upload */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Resume Upload</h2>
            <p className="text-xs text-slate-500">
              Upload PDF, TXT, or Markdown to extract explicitly stated details
            </p>
          </div>
          <label className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium cursor-pointer transition-colors">
            {parsing ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Upload className="w-4 h-4" />
            )}
            <span>{parsing ? 'Parsing Resume...' : 'Upload Resume File'}</span>
            <input
              type="file"
              accept=".pdf,.txt,.md"
              onChange={handleFileUpload}
              className="hidden"
            />
          </label>
        </div>

        {form.resumeFileName && (
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-100 text-xs text-slate-700">
            <FileText className="w-3.5 h-3.5 text-indigo-600" />
            <span>Loaded: {form.resumeFileName}</span>
          </div>
        )}

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-xs font-medium text-slate-700">
              Raw Resume Text (optional paste or extracted preview)
            </label>
            <button
              type="button"
              onClick={handleParseRawText}
              disabled={parsing || !form.rawResumeText?.trim()}
              className="text-xs font-medium text-indigo-600 hover:text-indigo-700 disabled:opacity-40 cursor-pointer"
            >
              Extract fields from text →
            </button>
          </div>
          <textarea
            rows={4}
            value={form.rawResumeText}
            onChange={(e) => handleField('rawResumeText', e.target.value)}
            placeholder="Paste your resume text here if you prefer not to upload a file..."
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
          />
        </div>

        {parseNotice && (
          <p className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
            {parseNotice}
          </p>
        )}
        {errorMsg && (
          <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
            {errorMsg}
          </p>
        )}
      </div>

      {/* Contact & Qualifications */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
        <h2 className="text-sm font-semibold text-slate-900">Candidate Information</h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Full Name *</label>
            <input
              type="text"
              required
              value={form.fullName}
              onChange={(e) => handleField('fullName', e.target.value)}
              placeholder="Jane Doe"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Email *</label>
            <input
              type="email"
              required
              value={form.email}
              onChange={(e) => handleField('email', e.target.value)}
              placeholder="jane@example.com"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Phone *</label>
            <input
              type="tel"
              required
              value={form.phone}
              onChange={(e) => handleField('phone', e.target.value)}
              placeholder="+1 (555) 123-4567"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Skills (comma-separated)
          </label>
          <input
            type="text"
            value={form.skillsText}
            onChange={(e) => handleField('skillsText', e.target.value)}
            placeholder="React, Node.js, Express.js, TypeScript, Tailwind CSS, REST API"
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Experience</label>
          <textarea
            rows={4}
            value={form.experience}
            onChange={(e) => handleField('experience', e.target.value)}
            placeholder="Summarize your real roles, companies, and shipped deliverables..."
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Projects</label>
            <textarea
              rows={3}
              value={form.projects}
              onChange={(e) => handleField('projects', e.target.value)}
              placeholder="Key full-stack, React, or Node.js projects..."
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Education</label>
            <textarea
              rows={3}
              value={form.education}
              onChange={(e) => handleField('education', e.target.value)}
              placeholder="Degree, institution, graduation year..."
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
            />
          </div>
        </div>
      </div>

      {/* Work Authorization & Sponsorship */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">
            Work Authorization & Sponsorship Preferences
          </h2>
          <p className="text-xs text-slate-500">
            Used verbatim only when explicitly saved; left as "Not specified" to trigger manual review
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Work Authorization
            </label>
            <select
              value={form.workAuthorization}
              onChange={(e) => handleField('workAuthorization', e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
            >
              <option value="Not specified">Not specified (require manual review)</option>
              <option value="Yes, legally authorized to work without restriction">
                Yes, legally authorized to work without restriction
              </option>
              <option value="Yes, authorized for current country only">
                Yes, authorized for current country only
              </option>
              <option value="No, not currently authorized">No, not currently authorized</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Sponsorship Preferences
            </label>
            <select
              value={form.sponsorshipPreference}
              onChange={(e) => handleField('sponsorshipPreference', e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
            >
              <option value="Not specified">Not specified (require manual review)</option>
              <option value="No, I do not require visa sponsorship">
                No, I do not require visa sponsorship
              </option>
              <option value="Yes, I will require visa sponsorship now or in the future">
                Yes, I will require visa sponsorship now or in the future
              </option>
            </select>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between gap-4">
        <div className="text-xs text-emerald-700 flex items-center gap-1.5">
          {savedNotice && (
            <>
              <CheckCircle2 className="w-4 h-4" />
              <span>{savedNotice}</span>
            </>
          )}
        </div>

        <button
          type="submit"
          className="px-5 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium shadow-sm cursor-pointer"
        >
          Save Profile
        </button>
      </div>
    </form>
  );
}
