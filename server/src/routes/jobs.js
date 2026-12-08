import express from 'express';
import { discoverJobs } from '../services/jobSources.js';
import { analyzeJobWithAI, prepareApplicationWithAI } from '../services/aiService.js';
import { submitApplicationWithRetries } from '../services/submissionService.js';
import { validateApplication } from '../services/validator.js';

const router = express.Router();

/**
 * POST /api/jobs/discover
 * Fetch, filter (24h, Remote ONLY, roles, no internships/unpaid), and deduplicate jobs.
 */
router.post('/discover', async (req, res) => {
  try {
    const {
      filters = {},
      existingKeys = [],
      includeAuthorizedSandbox = true,
      greenhouseBoards = [],
      leverSites = [],
    } = req.body || {};

    const result = await discoverJobs({
      filters,
      existingKeys,
      includeAuthorizedSandbox,
      greenhouseBoards,
      leverSites,
    });

    res.json(result);
  } catch (err) {
    res.status(500).json({ error: `Job discovery failed: ${err.message}` });
  }
});

/**
 * POST /api/jobs/analyze
 * Evaluate a single job against candidate resume/profile.
 */
router.post('/analyze', async (req, res) => {
  try {
    const { job, profile } = req.body || {};
    if (!job || !job.title) {
      return res.status(400).json({ error: 'Valid job object is required.' });
    }
    const analysis = await analyzeJobWithAI(job, profile || {});
    res.json(analysis);
  } catch (err) {
    res.status(500).json({ error: `Job analysis failed: ${err.message}` });
  }
});

/**
 * POST /api/jobs/prepare
 * Generate customized cover letter & answers (never inventing qualifications or guessing legal/auth/demographic answers).
 */
router.post('/prepare', async (req, res) => {
  try {
    const { job, profile, analysis } = req.body || {};
    if (!job || !job.title) {
      return res.status(400).json({ error: 'Valid job object is required.' });
    }
    const prepared = await prepareApplicationWithAI(job, profile || {}, analysis || {});
    const validation = validateApplication({
      job,
      profile: profile || {},
      coverLetter: prepared.coverLetter,
      answers: prepared.answers,
    });

    res.json({
      ...prepared,
      validation,
    });
  } catch (err) {
    res.status(500).json({ error: `Application preparation failed: ${err.message}` });
  }
});

/**
 * POST /api/jobs/submit
 * Submit through authorized integration with retry handling, or mark 'prepared' if unauthorized/needs input.
 */
router.post('/submit', async (req, res) => {
  try {
    const {
      job,
      profile,
      coverLetter,
      answers,
      maxRetries = 3,
      simulateTransientFailure = false,
    } = req.body || {};

    if (!job || !job.title) {
      return res.status(400).json({ error: 'Valid job object is required.' });
    }

    const result = await submitApplicationWithRetries({
      job,
      profile: profile || {},
      coverLetter: coverLetter || '',
      answers: answers || [],
      maxRetries: Math.min(5, Math.max(1, Number(maxRetries) || 3)),
      simulateTransientFailure: Boolean(simulateTransientFailure),
    });

    res.json(result);
  } catch (err) {
    res.status(500).json({ error: `Submission failed: ${err.message}` });
  }
});

export default router;
