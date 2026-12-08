import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { api } from '../services/api.js';
import { storage } from '../services/storage.js';

const AutomationContext = createContext(null);

function makeId(prefix = 'id') {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function AutomationProvider({ children }) {
  const [profile, setProfile] = useState(() => storage.loadProfile());
  const [settings, setSettings] = useState(() => storage.loadSettings());
  const [jobs, setJobs] = useState(() => storage.loadJobs());
  const [history, setHistory] = useState(() => storage.loadHistory());
  const [logs, setLogs] = useState(() => storage.loadLogs());
  const [activity, setActivity] = useState(() => storage.loadActivity());
  const [dailyStats, setDailyStats] = useState(() => storage.loadDailyStats());

  const [automationStatus, setAutomationStatus] = useState('Idle');
  const [wakeState, setWakeState] = useState('awake');
  const [serverHealth, setServerHealth] = useState(null);
  const [sourceStatuses, setSourceStatuses] = useState([]);
  const [pipelineProgress, setPipelineProgress] = useState({
    stage: 'Ready',
    currentStep: 0,
    totalSteps: 5,
    currentJobTitle: '',
    processedCount: 0,
    queueLength: 0,
  });

  const controlRef = useRef({
    running: false,
    paused: false,
    stopped: false,
  });

  const profileRef = useRef(profile);
  const settingsRef = useRef(settings);
  const jobsRef = useRef(jobs);
  const historyRef = useRef(history);
  const dailyStatsRef = useRef(dailyStats);

  useEffect(() => {
    profileRef.current = profile;
  }, [profile]);
  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);
  useEffect(() => {
    jobsRef.current = jobs;
  }, [jobs]);
  useEffect(() => {
    historyRef.current = history;
  }, [history]);
  useEffect(() => {
    dailyStatsRef.current = dailyStats;
  }, [dailyStats]);

  const addActivity = useCallback((type, title, detail = '') => {
    const entry = {
      id: makeId('act'),
      type, // 'info' | 'success' | 'warning' | 'error'
      title,
      detail,
      timestamp: new Date().toISOString(),
    };
    setActivity((prev) => {
      const next = [entry, ...prev].slice(0, 150);
      storage.saveActivity(next);
      return next;
    });
  }, []);

  const addErrorLog = useCallback((source, message, severity = 'error', retries = 0) => {
    const entry = {
      id: makeId('err'),
      source,
      message,
      severity,
      retries,
      timestamp: new Date().toISOString(),
    };
    setLogs((prev) => {
      const next = [entry, ...prev].slice(0, 300);
      storage.saveLogs(next);
      return next;
    });
  }, []);

  const updateProfile = useCallback((nextProfile) => {
    const saved = storage.saveProfile(nextProfile);
    setProfile(saved);
    return saved;
  }, []);

  const updateSettings = useCallback((nextSettings) => {
    const saved = storage.saveSettings(nextSettings);
    setSettings(saved);
    return saved;
  }, []);

  const updateDaily = useCallback((updater) => {
    setDailyStats((prev) => {
      const refreshed = storage.loadDailyStats();
      const base = refreshed.date === prev.date ? prev : refreshed;
      const next = typeof updater === 'function' ? updater(base) : { ...base, ...updater };
      storage.saveDailyStats(next);
      return next;
    });
  }, []);

  const refreshHealth = useCallback(async () => {
    try {
      const health = await api.checkHealth(setWakeState);
      setServerHealth(health);
      return health;
    } catch (err) {
      addErrorLog('Backend Health', err.message, 'warning');
      return null;
    }
  }, [addErrorLog]);

  useEffect(() => {
    refreshHealth();
  }, [refreshHealth]);

  const waitIfPaused = async () => {
    while (controlRef.current.paused && !controlRef.current.stopped) {
      await sleep(250);
    }
    return !controlRef.current.stopped;
  };

  const upsertJob = useCallback((jobRecord) => {
    setJobs((prev) => {
      const idx = prev.findIndex((j) => j.dedupeHash === jobRecord.dedupeHash);
      let next;
      if (idx >= 0) {
        next = [...prev];
        next[idx] = { ...prev[idx], ...jobRecord };
      } else {
        next = [jobRecord, ...prev];
      }
      storage.saveJobs(next);
      return next;
    });
  }, []);

  const appendHistory = useCallback((record) => {
    setHistory((prev) => {
      const filtered = prev.filter((h) => h.dedupeHash !== record.dedupeHash);
      const next = [record, ...filtered].slice(0, 500);
      storage.saveHistory(next);
      return next;
    });
  }, []);

  const buildExistingKeys = () => {
    const keys = new Set();
    for (const j of jobsRef.current) {
      if (j.dedupeHash) keys.add(j.dedupeHash);
      if (j.source && j.externalId) keys.add(`${j.source}::${j.externalId}`);
      if (j.applyUrl) keys.add(`url::${j.applyUrl.trim().toLowerCase()}`);
    }
    for (const h of historyRef.current) {
      if (h.dedupeHash) keys.add(h.dedupeHash);
      if (h.source && h.externalId) keys.add(`${h.source}::${h.externalId}`);
      if (h.applyUrl) keys.add(`url::${h.applyUrl.trim().toLowerCase()}`);
    }
    return Array.from(keys);
  };

  const processSingleJob = async (job, currentProfile, currentSettings) => {
    // Step 3: Analyze against resume
    setAutomationStatus('Analyzing');
    upsertJob({ ...job, status: 'analyzing' });

    const analysis = await api.analyzeJob(
      { job, profile: currentProfile },
      setWakeState
    );

    const threshold = Number(currentSettings.matchThreshold ?? 70);
    const matched = analysis.matchScore >= threshold;

    if (matched) {
      updateDaily((d) => ({ ...d, matchedToday: d.matchedToday + 1 }));
    }

    if (!matched) {
      const skippedJob = {
        ...job,
        ...analysis,
        status: 'below_threshold',
        processedAt: new Date().toISOString(),
      };
      upsertJob(skippedJob);
      addActivity(
        'info',
        `Skipped: ${job.title} @ ${job.company}`,
        `Match score ${analysis.matchScore}% is below ${threshold}% threshold.`
      );
      return { outcome: 'below_threshold' };
    }

    addActivity(
      'success',
      `Matched (${analysis.matchScore}%): ${job.title}`,
      `${job.company} • ${
        analysis.aiMode === 'azure-openai'
          ? `Azure OpenAI (${analysis.modelUsed})`
          : analysis.aiMode === 'openai'
          ? `OpenAI (${analysis.modelUsed})`
          : 'Local Matcher'
      }`
    );

    if (!(await waitIfPaused())) return { outcome: 'stopped' };

    // Step 4: Prepare customized cover letter, answers & validate
    setAutomationStatus('Preparing');
    const prepared = await api.prepareApplication(
      { job, profile: currentProfile, analysis },
      setWakeState
    );

    if (!(await waitIfPaused())) return { outcome: 'stopped' };

    // Step 5: Submit through authorized integration OR mark Prepared
    setAutomationStatus('Submitting');
    const submission = await api.submitApplication(
      {
        job,
        profile: currentProfile,
        coverLetter: prepared.coverLetter,
        answers: prepared.answers,
        maxRetries: Number(currentSettings.maxRetries || 3),
      },
      setWakeState
    );

    const finalJob = {
      ...job,
      ...analysis,
      coverLetter: prepared.coverLetter,
      answers: prepared.answers,
      validation: submission.validation || prepared.validation,
      status: submission.status, // 'submitted' | 'prepared' | 'failed'
      confirmationId: submission.confirmationId || null,
      submittedAt: submission.submittedAt || null,
      statusReason: submission.reason || submission.error || '',
      attempts: submission.attempts || 0,
      retryLog: submission.retryLog || [],
      processedAt: new Date().toISOString(),
    };

    upsertJob(finalJob);

    appendHistory({
      id: makeId('app'),
      dedupeHash: finalJob.dedupeHash,
      externalId: finalJob.externalId,
      title: finalJob.title,
      company: finalJob.company,
      source: finalJob.source,
      location: finalJob.location,
      applyUrl: finalJob.applyUrl,
      matchScore: finalJob.matchScore,
      status: finalJob.status,
      confirmationId: finalJob.confirmationId,
      statusReason: finalJob.statusReason,
      coverLetter: finalJob.coverLetter,
      answers: finalJob.answers,
      attempts: finalJob.attempts,
      easyApplyStatus: finalJob.easyApplyStatus,
      automationAuthorized: finalJob.automationAuthorized,
      timestamp: finalJob.processedAt,
    });

    if (finalJob.status === 'submitted') {
      updateDaily((d) => ({ ...d, submittedToday: d.submittedToday + 1 }));
      addActivity(
        'success',
        `Submitted: ${finalJob.title} @ ${finalJob.company}`,
        `Confirmation ${finalJob.confirmationId} (${finalJob.attempts} attempt${
          finalJob.attempts > 1 ? 's' : ''
        })`
      );
    } else if (finalJob.status === 'prepared') {
      updateDaily((d) => ({ ...d, pendingToday: d.pendingToday + 1 }));
      addActivity(
        'warning',
        `Prepared (Manual Link): ${finalJob.title} @ ${finalJob.company}`,
        finalJob.statusReason ||
          'Platform does not authorize automation — ready with cover letter & link.'
      );
    } else {
      updateDaily((d) => ({ ...d, failedToday: d.failedToday + 1 }));
      addActivity(
        'error',
        `Failed: ${finalJob.title} @ ${finalJob.company}`,
        finalJob.statusReason || 'Submission failed after retries.'
      );
      addErrorLog(
        finalJob.source,
        `${finalJob.title} @ ${finalJob.company}: ${finalJob.statusReason}`,
        'error',
        finalJob.attempts
      );
    }

    return { outcome: finalJob.status };
  };

  const startAutomation = useCallback(async () => {
    if (controlRef.current.running) return;

    const currentProfile = profileRef.current;
    const currentSettings = settingsRef.current;
    const currentDaily = storage.loadDailyStats();
    setDailyStats(currentDaily);

    if (!currentProfile.fullName?.trim() || !currentProfile.email?.trim() || !currentProfile.phone?.trim()) {
      const msg =
        'Complete your Personal Profile (Full name, Email, Phone, and Resume/Skills) before starting automation.';
      addActivity('error', 'Profile Incomplete', msg);
      addErrorLog('Profile Validation', msg, 'warning');
      setAutomationStatus('Error');
      return;
    }

    if (currentDaily.submittedToday >= Number(currentSettings.dailyLimit || 15)) {
      setAutomationStatus('Limit Reached');
      addActivity(
        'warning',
        'Daily application limit reached',
        `Submitted ${currentDaily.submittedToday}/${currentSettings.dailyLimit} applications today.`
      );
      return;
    }

    controlRef.current = { running: true, paused: false, stopped: false };
    setAutomationStatus('Discovering');
    setPipelineProgress({
      stage: 'Searching authorized job sources (Last 24h, Remote ONLY)...',
      currentStep: 1,
      totalSteps: 5,
      currentJobTitle: '',
      processedCount: 0,
      queueLength: 0,
    });
    addActivity(
      'info',
      'Automation Started',
      `Target roles: ${currentSettings.roles.join(', ')} • Remote ONLY • Last ${currentSettings.postedWithinHours}h`
    );

    if (currentSettings.autoOpenSearchTabsOnStart) {
      api
        .openSearchTabs({ roles: currentSettings.roles, platforms: ['linkedin', 'naukri'] })
        .then(() => {
          addActivity(
            'info',
            'Opened LinkedIn & Naukri search tabs in local browser',
            'Filtered for last 24h & remote/WFH roles.'
          );
        })
        .catch(() => {
          // Non-fatal if running in cloud/headless environment
        });
    }

    try {
      const existingKeys = buildExistingKeys();
      const discovery = await api.discoverJobs(
        {
          filters: {
            roles: currentSettings.roles,
            postedWithinHours: currentSettings.postedWithinHours,
            excludeInternships: currentSettings.excludeInternships,
            excludeUnpaid: currentSettings.excludeUnpaid,
          },
          existingKeys,
          includeAuthorizedSandbox: currentSettings.includeAuthorizedSandbox,
        },
        setWakeState
      );

      setSourceStatuses(discovery.sourceStatuses || []);

      const dStats = discovery.stats || {};
      updateDaily((d) => ({
        ...d,
        discoveredToday: d.discoveredToday + (dStats.withinWindow || 0),
        remoteFoundToday: d.remoteFoundToday + (dStats.remoteOnly || 0),
        duplicatesRemovedToday: d.duplicatesRemovedToday + (dStats.duplicatesRemoved || 0),
      }));

      addActivity(
        'info',
        `Discovered ${dStats.finalCandidates || 0} new remote candidates`,
        `Fetched ${dStats.totalFetched || 0} • Last 24h: ${dStats.withinWindow || 0} • Remote: ${
          dStats.remoteOnly || 0
        } • Deduped: ${dStats.duplicatesRemoved || 0}`
      );

      const queue = discovery.jobs || [];
      if (queue.length === 0) {
        for (const src of discovery.sourceStatuses || []) {
          if (src.status !== 'connected' || src.fetched === 0) {
            addActivity(
              src.status === 'error' ? 'error' : 'warning',
              `Source ${src.source}: ${src.status}`,
              src.error || src.note || 'Returned 0 matching jobs.'
            );
          }
        }
        setPipelineProgress({
          stage: 'No new unseen remote jobs matched filters in the last 24h.',
          currentStep: 5,
          totalSteps: 5,
          currentJobTitle: '',
          processedCount: 0,
          queueLength: 0,
        });
        setAutomationStatus('Completed');
        controlRef.current.running = false;
        return;
      }

      // Store newly discovered jobs immediately
      for (const item of queue) {
        upsertJob({ ...item, status: 'discovered', discoveredAt: new Date().toISOString() });
      }

      for (let i = 0; i < queue.length; i += 1) {
        if (!(await waitIfPaused())) {
          setAutomationStatus('Idle');
          addActivity('info', 'Automation stopped by user', `Processed ${i} of ${queue.length} jobs.`);
          controlRef.current.running = false;
          return;
        }

        const latestDaily = storage.loadDailyStats();
        const limit = Number(settingsRef.current.dailyLimit || 15);
        if (latestDaily.submittedToday >= limit) {
          setAutomationStatus('Limit Reached');
          addActivity('warning', 'Daily Limit Reached', `Reached ${limit} submitted applications today.`);
          controlRef.current.running = false;
          return;
        }

        const job = queue[i];
        setPipelineProgress({
          stage: `Evaluating & preparing (${i + 1} of ${queue.length})`,
          currentStep: 3,
          totalSteps: 5,
          currentJobTitle: `${job.title} — ${job.company}`,
          processedCount: i,
          queueLength: queue.length,
        });

        try {
          await processSingleJob(job, profileRef.current, settingsRef.current);
        } catch (jobErr) {
          addErrorLog(
            job.source,
            `Error processing ${job.title} @ ${job.company}: ${jobErr.message}`,
            'error',
            0
          );
          addActivity('error', `Error on ${job.title}`, jobErr.message);
        }

        setPipelineProgress((prev) => ({
          ...prev,
          processedCount: i + 1,
        }));
      }

      setPipelineProgress((prev) => ({
        ...prev,
        stage: 'Automation cycle finished',
        currentStep: 5,
        currentJobTitle: '',
      }));
      setAutomationStatus('Completed');
      addActivity('success', 'Automation cycle completed', `Processed ${queue.length} candidates.`);
    } catch (err) {
      setAutomationStatus('Error');
      addErrorLog('Automation Pipeline', err.message, 'error');
      addActivity('error', 'Automation stopped due to error', err.message);
    } finally {
      controlRef.current.running = false;
      controlRef.current.paused = false;
    }
  }, [addActivity, addErrorLog, appendHistory, updateDaily, upsertJob]);

  const pauseAutomation = useCallback(() => {
    if (!controlRef.current.running) return;
    controlRef.current.paused = true;
    setAutomationStatus('Paused');
    addActivity('warning', 'Automation Paused', 'Current queue preserved in browser.');
  }, [addActivity]);

  const resumeAutomation = useCallback(() => {
    if (!controlRef.current.running) return;
    controlRef.current.paused = false;
    setAutomationStatus('Analyzing');
    addActivity('info', 'Automation Resumed', 'Continuing from paused job.');
  }, [addActivity]);

  const stopAutomation = useCallback(() => {
    if (!controlRef.current.running) {
      setAutomationStatus('Idle');
      return;
    }
    controlRef.current.stopped = true;
    controlRef.current.paused = false;
    setAutomationStatus('Stopping');
  }, []);

  const retryJob = useCallback(
    async (job) => {
      try {
        addActivity('info', `Retrying: ${job.title}`, job.company);
        await processSingleJob(job, profileRef.current, settingsRef.current);
      } catch (err) {
        addErrorLog(job.source, `Retry failed for ${job.title}: ${err.message}`, 'error');
      }
    },
    [addActivity, addErrorLog]
  );

  const openPlatformSearch = useCallback(
    async (platform) => {
      try {
        const res = await api.openSearchTabs({
          roles: settingsRef.current.roles,
          platforms: [platform],
        });
        addActivity(
          'info',
          `Opened ${platform === 'linkedin' ? 'LinkedIn' : 'Naukri'} search in browser`,
          res.urls?.[platform === 'linkedin' ? 'linkedinUrl' : 'naukriUrl'] || ''
        );
      } catch (err) {
        addErrorLog('Browser Launcher', err.message, 'warning');
      }
    },
    [addActivity, addErrorLog]
  );

  const openJobInBrowser = useCallback(
    async (job) => {
      if (job.coverLetter && navigator.clipboard) {
        try {
          await navigator.clipboard.writeText(job.coverLetter);
        } catch {
          // Ignore clipboard permissions error
        }
      }
      if (!job.applyUrl) return;
      try {
        await api.openInBrowser(job.applyUrl);
      } catch {
        window.open(job.applyUrl, '_blank', 'noopener,noreferrer');
      }
    },
    []
  );

  const markJobAppliedManually = useCallback(
    (job) => {
      const nowIso = new Date().toISOString();
      const updated = {
        ...job,
        status: 'submitted',
        confirmationId: 'MANUAL-BROWSER',
        submittedAt: nowIso,
        statusReason: 'Confirmed submitted manually in your browser session.',
      };
      upsertJob(updated);
      appendHistory({
        id: makeId('app'),
        dedupeHash: updated.dedupeHash,
        externalId: updated.externalId,
        title: updated.title,
        company: updated.company,
        source: updated.source,
        location: updated.location,
        applyUrl: updated.applyUrl,
        matchScore: updated.matchScore,
        status: 'submitted',
        confirmationId: 'MANUAL-BROWSER',
        statusReason: updated.statusReason,
        coverLetter: updated.coverLetter,
        answers: updated.answers,
        attempts: 1,
        easyApplyStatus: updated.easyApplyStatus,
        automationAuthorized: updated.automationAuthorized,
        timestamp: nowIso,
      });
      updateDaily((d) => ({
        ...d,
        submittedToday: d.submittedToday + 1,
        pendingToday: Math.max(0, d.pendingToday - 1),
      }));
      addActivity('success', `Marked Applied: ${job.title}`, `${job.company} (Browser)`);
    },
    [addActivity, appendHistory, updateDaily, upsertJob]
  );

  const clearLogs = useCallback(() => {
    storage.saveLogs([]);
    setLogs([]);
  }, []);

  const clearAllRecords = useCallback(() => {
    storage.clearAllRecords();
    setJobs([]);
    setHistory([]);
    setLogs([]);
    setActivity([]);
    setDailyStats(storage.loadDailyStats());
    setAutomationStatus('Idle');
  }, []);

  return (
    <AutomationContext.Provider
      value={{
        profile,
        updateProfile,
        settings,
        updateSettings,
        jobs,
        history,
        logs,
        activity,
        dailyStats,
        automationStatus,
        wakeState,
        serverHealth,
        sourceStatuses,
        pipelineProgress,
        isRunning: controlRef.current.running || ['Discovering', 'Analyzing', 'Preparing', 'Submitting', 'Paused', 'Stopping'].includes(automationStatus),
        isPaused: automationStatus === 'Paused',
        startAutomation,
        pauseAutomation,
        resumeAutomation,
        stopAutomation,
        retryJob,
        openPlatformSearch,
        openJobInBrowser,
        markJobAppliedManually,
        refreshHealth,
        clearLogs,
        clearAllRecords,
      }}
    >
      {children}
    </AutomationContext.Provider>
  );
}

export function useAutomation() {
  const ctx = useContext(AutomationContext);
  if (!ctx) throw new Error('useAutomation must be used within AutomationProvider');
  return ctx;
}
