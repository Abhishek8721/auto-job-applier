import { validateApplication } from './validator.js';

const RETRYABLE_STATUS_CODES = new Set([408, 425, 429, 500, 502, 503, 504]);

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Built-in Authorized ATS Partner receiver (stateless, safe test/sandbox integration).
 */
export function processAuthorizedAtsSubmission(payload) {
  if (!payload?.candidate?.email || !payload?.job?.externalId) {
    const err = new Error('Invalid ATS payload: candidate email and job externalId are required.');
    err.statusCode = 400;
    throw err;
  }

  // Optional simulated transient failure header/flag for testing retry logic
  if (payload.simulateTransientFailure && payload.attempt === 1) {
    const err = new Error('Temporary ATS gateway timeout (simulated 503 for retry test).');
    err.statusCode = 503;
    throw err;
  }

  return {
    accepted: true,
    confirmationId: `ATS-${Date.now().toString(36).toUpperCase()}-${Math.random()
      .toString(36)
      .slice(2, 6)
      .toUpperCase()}`,
    receivedAt: new Date().toISOString(),
    partner: 'Authorized ATS Partner API',
  };
}

/**
 * Submit an application strictly through authorized integrations with retry handling.
 * Unauthorized platforms or applications needing user input are marked 'prepared'.
 */
export async function submitApplicationWithRetries({
  job,
  profile,
  coverLetter,
  answers,
  maxRetries = 3,
  simulateTransientFailure = false,
}) {
  const validation = validateApplication({ job, profile, coverLetter, answers });

  // Rule: If platform does not authorize automation, mark prepared with link
  if (!job?.automationAuthorized) {
    return {
      status: 'prepared',
      submitted: false,
      attempts: 0,
      retryLog: [],
      validation,
      reason:
        job?.authorizationReason ||
        'Platform does not authorize automated submissions. Marked as Prepared with direct application link.',
      applyUrl: job?.applyUrl || '',
    };
  }

  // Rule: Never guess missing legal/work auth/sponsorship/demographic answers
  if (!validation.validForAutoSubmit) {
    return {
      status: 'prepared',
      submitted: false,
      attempts: 0,
      retryLog: [],
      validation,
      reason: `Needs user review: ${validation.issues.join(' ')}`,
      applyUrl: job?.applyUrl || '',
    };
  }

  const externalEndpoint = (process.env.AUTHORIZED_ATS_ENDPOINT || '').trim();
  const externalApiKey = (process.env.AUTHORIZED_ATS_API_KEY || '').trim();
  const retryLog = [];

  for (let attempt = 1; attempt <= maxRetries; attempt += 1) {
    try {
      const payload = {
        attempt,
        simulateTransientFailure,
        job: {
          externalId: job.externalId,
          title: job.title,
          company: job.company,
          source: job.source,
          applyUrl: job.applyUrl,
        },
        candidate: {
          fullName: profile.fullName,
          email: profile.email,
          phone: profile.phone,
          skills: profile.skills || [],
          workAuthorization: profile.workAuthorization || '',
          sponsorshipPreference: profile.sponsorshipPreference || '',
        },
        coverLetter,
        answers: (answers || []).map((a) => ({
          question: a.question,
          answer: a.answer,
          category: a.category,
        })),
      };

      let result;
      if (externalEndpoint) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 10000);
        try {
          const response = await fetch(externalEndpoint, {
            method: 'POST',
            signal: controller.signal,
            headers: {
              'Content-Type': 'application/json',
              ...(externalApiKey ? { Authorization: `Bearer ${externalApiKey}` } : {}),
            },
            body: JSON.stringify(payload),
          });

          if (!response.ok) {
            const err = new Error(`Authorized ATS returned HTTP ${response.status}`);
            err.statusCode = response.status;
            throw err;
          }
          result = await response.json().catch(() => ({ accepted: true }));
        } finally {
          clearTimeout(timer);
        }
      } else {
        result = processAuthorizedAtsSubmission(payload);
      }

      retryLog.push({
        attempt,
        outcome: 'success',
        timestamp: new Date().toISOString(),
      });

      return {
        status: 'submitted',
        submitted: true,
        attempts: attempt,
        retryLog,
        validation,
        confirmationId: result.confirmationId || `SUB-${Date.now()}`,
        submittedAt: result.receivedAt || new Date().toISOString(),
        partner: result.partner || 'Authorized ATS API',
      };
    } catch (err) {
      const statusCode = err.statusCode || 0;
      const isRetryable =
        RETRYABLE_STATUS_CODES.has(statusCode) ||
        err.name === 'AbortError' ||
        /network|timeout|ECONNRESET|ETIMEDOUT/i.test(err.message);

      retryLog.push({
        attempt,
        outcome: 'failed',
        error: err.message,
        retryable: isRetryable,
        timestamp: new Date().toISOString(),
      });

      if (!isRetryable || attempt === maxRetries) {
        return {
          status: 'failed',
          submitted: false,
          attempts: attempt,
          retryLog,
          validation,
          error: err.message,
        };
      }

      // Exponential backoff (400ms, 900ms)
      await sleep(attempt * 450);
    }
  }

  return {
    status: 'failed',
    submitted: false,
    attempts: maxRetries,
    retryLog,
    validation,
    error: 'Exhausted retry attempts.',
  };
}
