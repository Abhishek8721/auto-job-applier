import crypto from 'node:crypto';
import {
  DEFAULT_ROLES,
  EXCLUDED_DESCRIPTION_KEYWORDS,
  EXCLUDED_TITLE_KEYWORDS,
  ONSITE_HYBRID_SIGNALS,
  REMOTE_POSITIVE_SIGNALS,
} from '../config/defaults.js';

/**
 * Normalize text for comparisons and deduplication.
 */
export function normalizeText(value = '') {
  return String(value)
    .toLowerCase()
    .replace(/[^\w\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Compute a stable deduplication hash based on normalized company + title.
 */
export function computeJobHash(job) {
  const company = normalizeText(job.company || '');
  const title = normalizeText(job.title || '');
  return crypto.createHash('sha256').update(`${company}::${title}`).digest('hex').slice(0, 16);
}

/**
 * Strip HTML tags safely to produce plain text job descriptions.
 */
export function stripHtml(html = '') {
  return String(html)
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Determine whether a job was posted within the configured hour window (default 24h).
 */
export function isWithinPostedWindow(postedAt, hours = 24) {
  if (!postedAt) return false;
  const postedMs = new Date(postedAt).getTime();
  if (Number.isNaN(postedMs)) return false;
  const cutoffMs = Date.now() - hours * 60 * 60 * 1000;
  return postedMs >= cutoffMs;
}

/**
 * Determine whether a job is strictly Remote ONLY.
 */
export function isRemoteOnlyJob(job) {
  if (job.isRemoteExplicit === true) {
    const combined = normalizeText(`${job.location || ''} ${job.title || ''}`);
    const hasOnsiteBlock = ONSITE_HYBRID_SIGNALS.some((sig) => combined.includes(sig));
    return !hasOnsiteBlock;
  }

  const locationText = normalizeText(job.location || '');
  const titleText = normalizeText(job.title || '');
  const descText = normalizeText((job.description || '').slice(0, 1200));
  const combined = `${locationText} ${titleText}`;

  if (ONSITE_HYBRID_SIGNALS.some((sig) => combined.includes(sig) || descText.includes(sig))) {
    return false;
  }

  return REMOTE_POSITIVE_SIGNALS.some(
    (sig) => locationText.includes(sig) || titleText.includes(sig)
  );
}

/**
 * Exclude internships and unpaid positions.
 */
export function isInternshipOrUnpaid(job) {
  const titleLower = normalizeText(job.title || '');
  const descLower = normalizeText((job.description || '').slice(0, 2000));
  const tagsLower = normalizeText((job.tags || []).join(' '));

  if (EXCLUDED_TITLE_KEYWORDS.some((kw) => titleLower.includes(kw) || tagsLower.includes(kw))) {
    return true;
  }

  if (EXCLUDED_DESCRIPTION_KEYWORDS.some((kw) => descLower.includes(kw))) {
    return true;
  }

  return false;
}

/**
 * Check if a job title/description aligns with target developer/engineer roles.
 */
export function matchesTargetRoles(job, targetRoles = DEFAULT_ROLES) {
  const roles = Array.isArray(targetRoles) && targetRoles.length > 0 ? targetRoles : DEFAULT_ROLES;
  const titleNorm = normalizeText(job.title || '');
  const tagsNorm = normalizeText((job.tags || []).join(' '));
  const combined = `${titleNorm} ${tagsNorm}`;

  // Direct match against configured roles or core role keywords
  const roleKeywords = roles.map((r) => normalizeText(r));
  if (roleKeywords.some((rk) => combined.includes(rk))) {
    return true;
  }

  const coreDeveloperPatterns = [
    /\bfull[\s-]?stack\b/i,
    /\breact\b/i,
    /\bnode\.?js\b/i,
    /\bsoftware engineer\b/i,
    /\bsoftware developer\b/i,
    /\bfrontend\b/i,
    /\bfront[\s-]?end\b/i,
    /\bbackend\b/i,
    /\bback[\s-]?end\b/i,
    /\bweb developer\b/i,
    /\btypescript\b/i,
    /\bjavascript\b/i,
  ];

  return coreDeveloperPatterns.some((re) => re.test(job.title || ''));
}

/**
 * Deduplicate jobs by sourceId, url, and normalized company+title hash.
 */
export function deduplicateJobs(jobs, existingKeys = []) {
  const seen = new Set(existingKeys);
  const unique = [];
  let duplicatesRemoved = 0;

  for (const job of jobs) {
    const hash = job.dedupeHash || computeJobHash(job);
    const sourceKey = `${job.source}::${job.externalId}`;
    const urlKey = job.applyUrl ? `url::${job.applyUrl.trim().toLowerCase()}` : null;

    if (seen.has(hash) || seen.has(sourceKey) || (urlKey && seen.has(urlKey))) {
      duplicatesRemoved += 1;
      continue;
    }

    seen.add(hash);
    seen.add(sourceKey);
    if (urlKey) seen.add(urlKey);

    unique.push({
      ...job,
      dedupeHash: hash,
    });
  }

  return { unique, duplicatesRemoved };
}
