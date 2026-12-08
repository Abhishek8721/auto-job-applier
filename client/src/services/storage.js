const KEYS = {
  PROFILE: 'ra_profile_v1',
  SETTINGS: 'ra_settings_v1',
  JOBS: 'ra_jobs_v1',
  HISTORY: 'ra_history_v1',
  LOGS: 'ra_logs_v1',
  DAILY: 'ra_daily_v1',
  ACTIVITY: 'ra_activity_v1',
};

export const DEFAULT_PROFILE = {
  fullName: '',
  email: '',
  phone: '',
  skills: [],
  experience: '',
  projects: '',
  education: '',
  workAuthorization: 'Not specified',
  sponsorshipPreference: 'Not specified',
  rawResumeText: '',
  resumeFileName: '',
  updatedAt: null,
};

export const DEFAULT_SETTINGS = {
  roles: [
    'Full-Stack Developer',
    'React Developer',
    'Node.js Developer',
    'Full-Stack Engineer',
    'Software Engineer',
  ],
  location: 'Remote ONLY',
  postedWithinHours: 24,
  applicationPreference: 'LinkedIn Easy Apply where automation is authorized',
  excludeInternships: true,
  excludeUnpaid: true,
  dailyLimit: 15,
  matchThreshold: 70,
  maxRetries: 3,
  includeAuthorizedSandbox: true,
  greenhouseBoards: [],
  leverSites: [],
};

export function getTodayKey() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function createEmptyDailyStats() {
  return {
    date: getTodayKey(),
    discoveredToday: 0,
    remoteFoundToday: 0,
    matchedToday: 0,
    submittedToday: 0,
    failedToday: 0,
    pendingToday: 0,
    duplicatesRemovedToday: 0,
  };
}

function readJson(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    console.warn(`Failed to save ${key} to localStorage:`, err);
  }
}

export const storage = {
  loadProfile() {
    return { ...DEFAULT_PROFILE, ...readJson(KEYS.PROFILE, {}) };
  },
  saveProfile(profile) {
    const next = { ...DEFAULT_PROFILE, ...profile, updatedAt: new Date().toISOString() };
    writeJson(KEYS.PROFILE, next);
    return next;
  },

  loadSettings() {
    return { ...DEFAULT_SETTINGS, ...readJson(KEYS.SETTINGS, {}) };
  },
  saveSettings(settings) {
    const next = { ...DEFAULT_SETTINGS, ...settings };
    writeJson(KEYS.SETTINGS, next);
    return next;
  },

  loadJobs() {
    return readJson(KEYS.JOBS, []);
  },
  saveJobs(jobs) {
    writeJson(KEYS.JOBS, jobs.slice(0, 300));
  },

  loadHistory() {
    return readJson(KEYS.HISTORY, []);
  },
  saveHistory(history) {
    writeJson(KEYS.HISTORY, history.slice(0, 500));
  },

  loadLogs() {
    return readJson(KEYS.LOGS, []);
  },
  saveLogs(logs) {
    writeJson(KEYS.LOGS, logs.slice(0, 300));
  },

  loadActivity() {
    return readJson(KEYS.ACTIVITY, []);
  },
  saveActivity(activity) {
    writeJson(KEYS.ACTIVITY, activity.slice(0, 150));
  },

  loadDailyStats() {
    const saved = readJson(KEYS.DAILY, null);
    const today = getTodayKey();
    if (!saved || saved.date !== today) {
      const fresh = createEmptyDailyStats();
      writeJson(KEYS.DAILY, fresh);
      return fresh;
    }
    return saved;
  },
  saveDailyStats(stats) {
    writeJson(KEYS.DAILY, { ...createEmptyDailyStats(), ...stats, date: getTodayKey() });
  },

  clearAllRecords() {
    writeJson(KEYS.JOBS, []);
    writeJson(KEYS.HISTORY, []);
    writeJson(KEYS.LOGS, []);
    writeJson(KEYS.ACTIVITY, []);
    writeJson(KEYS.DAILY, createEmptyDailyStats());
  },
};
