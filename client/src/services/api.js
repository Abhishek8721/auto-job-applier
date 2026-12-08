const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Stateless API request helper with Render free-tier cold-start / sleep retry handling.
 */
async function requestWithWakeRetry(
  path,
  { method = 'GET', body, isFormData = false, timeoutMs = 45000, onWakeState } = {}
) {
  const url = `${API_BASE}${path}`;
  const maxAttempts = 3;
  let lastError;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const controller = new AbortController();
    const wakeWarningTimer = setTimeout(() => {
      if (onWakeState) onWakeState('waking');
    }, 3500);
    const timeoutTimer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const headers = {};
      if (!isFormData && body !== undefined) {
        headers['Content-Type'] = 'application/json';
      }

      const res = await fetch(url, {
        method,
        signal: controller.signal,
        headers,
        body: isFormData ? body : body !== undefined ? JSON.stringify(body) : undefined,
      });

      clearTimeout(wakeWarningTimer);
      clearTimeout(timeoutTimer);

      if ([502, 503, 504].includes(res.status)) {
        if (onWakeState) onWakeState('waking');
        throw new Error(`Service sleeping or waking up (HTTP ${res.status})`);
      }

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const err = new Error(data?.error || `Request failed with HTTP ${res.status}`);
        err.noRetry = res.status >= 400 && res.status < 500;
        throw err;
      }

      if (onWakeState) onWakeState('awake');
      return data;
    } catch (err) {
      clearTimeout(wakeWarningTimer);
      clearTimeout(timeoutTimer);
      lastError = err;

      if (err.noRetry || attempt === maxAttempts) {
        if (!err.noRetry && onWakeState) {
          onWakeState('offline');
        }
        throw err;
      }

      if (onWakeState) onWakeState('waking');
      await sleep(attempt * 1500);
    }
  }

  throw lastError;
}

export const api = {
  checkHealth(onWakeState) {
    return requestWithWakeRetry('/api/health', { method: 'GET', onWakeState });
  },

  discoverJobs(payload, onWakeState) {
    return requestWithWakeRetry('/api/jobs/discover', {
      method: 'POST',
      body: payload,
      onWakeState,
    });
  },

  analyzeJob(payload, onWakeState) {
    return requestWithWakeRetry('/api/jobs/analyze', {
      method: 'POST',
      body: payload,
      onWakeState,
    });
  },

  prepareApplication(payload, onWakeState) {
    return requestWithWakeRetry('/api/jobs/prepare', {
      method: 'POST',
      body: payload,
      onWakeState,
    });
  },

  submitApplication(payload, onWakeState) {
    return requestWithWakeRetry('/api/jobs/submit', {
      method: 'POST',
      body: payload,
      onWakeState,
    });
  },

  parseResumeFile(file, onWakeState) {
    const form = new FormData();
    form.append('resume', file);
    return requestWithWakeRetry('/api/profile/parse-resume', {
      method: 'POST',
      body: form,
      isFormData: true,
      onWakeState,
    });
  },

  parseResumeText(rawText, onWakeState) {
    return requestWithWakeRetry('/api/profile/parse-resume', {
      method: 'POST',
      body: { rawText },
      onWakeState,
    });
  },

  openInBrowser(url, onWakeState) {
    return requestWithWakeRetry('/api/browser/open', {
      method: 'POST',
      body: { url },
      onWakeState,
    });
  },

  openSearchTabs(payload, onWakeState) {
    return requestWithWakeRetry('/api/browser/open-searches', {
      method: 'POST',
      body: payload,
      onWakeState,
    });
  },
};
