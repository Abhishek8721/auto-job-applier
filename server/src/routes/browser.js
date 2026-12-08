import { execFile } from 'node:child_process';
import express from 'express';

const router = express.Router();

const ALLOWED_HOSTS = new Set([
  'www.linkedin.com',
  'linkedin.com',
  'www.naukri.com',
  'naukri.com',
]);

function validateTargetUrl(rawUrl) {
  const parsed = new URL(String(rawUrl || '').trim());
  if (parsed.protocol !== 'https:') {
    throw new Error('Only HTTPS URLs are permitted.');
  }
  if (!ALLOWED_HOSTS.has(parsed.hostname.toLowerCase())) {
    throw new Error('Only linkedin.com and naukri.com URLs are permitted.');
  }
  return parsed.toString();
}

function launchSystemBrowser(safeUrl) {
  return new Promise((resolve, reject) => {
    if (process.env.RENDER) {
      return reject(new Error('System browser launch is only available on localhost.'));
    }

    if (process.platform === 'win32') {
      // rundll32 passes URL as a raw argument without cmd shell parsing of '&'
      execFile('rundll32.exe', ['url.dll,FileProtocolHandler', safeUrl], (err) => {
        if (err) reject(err);
        else resolve();
      });
      return;
    }

    const opener = process.platform === 'darwin' ? 'open' : 'xdg-open';
    execFile(opener, [safeUrl], (err) => {
      if (err) reject(err);
      else resolve();
    });
  });
}

export function buildPlatformSearchUrls(roles = []) {
  const primaryRole = (Array.isArray(roles) && roles[0]) || 'Full-Stack Developer';
  const slugRole = primaryRole
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

  const linkedInParams = new URLSearchParams({
    keywords: primaryRole,
    f_TPR: 'r86400', // Last 24 hours
    f_WT: '2', // Remote
    f_AL: 'true', // Easy Apply
  });

  const naukriParams = new URLSearchParams({
    k: primaryRole,
    wfhType: '2', // Remote / Work from home
    jobAge: '1', // Last 1 day
  });

  return {
    linkedinUrl: `https://www.linkedin.com/jobs/search/?${linkedInParams.toString()}`,
    naukriUrl: `https://www.naukri.com/${slugRole}-jobs?${naukriParams.toString()}`,
  };
}

/**
 * POST /api/browser/open
 * Opens a single validated LinkedIn or Naukri URL in the user's local default browser.
 */
router.post('/open', async (req, res) => {
  try {
    const safeUrl = validateTargetUrl(req.body?.url);
    await launchSystemBrowser(safeUrl);
    res.json({ opened: true, url: safeUrl });
  } catch (err) {
    res.status(400).json({ opened: false, error: err.message });
  }
});

/**
 * POST /api/browser/open-searches
 * Opens filtered LinkedIn (24h Remote Easy Apply) and Naukri (24h WFH) searches in local browser.
 */
router.post('/open-searches', async (req, res) => {
  try {
    const { roles = [], platforms = ['linkedin', 'naukri'] } = req.body || {};
    const { linkedinUrl, naukriUrl } = buildPlatformSearchUrls(roles);
    const opened = [];

    if (platforms.includes('linkedin')) {
      await launchSystemBrowser(linkedinUrl);
      opened.push({ platform: 'LinkedIn', url: linkedinUrl });
    }
    if (platforms.includes('naukri')) {
      await launchSystemBrowser(naukriUrl);
      opened.push({ platform: 'Naukri', url: naukriUrl });
    }

    res.json({ opened, urls: { linkedinUrl, naukriUrl } });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

export default router;
