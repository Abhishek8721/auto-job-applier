import {
  computeJobHash,
  deduplicateJobs,
  isInternshipOrUnpaid,
  isRemoteOnlyJob,
  isWithinPostedWindow,
  matchesTargetRoles,
  stripHtml,
} from './jobFilter.js';

const FETCH_TIMEOUT_MS = 12000;

async function fetchJsonWithTimeout(url, options = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: {
        'User-Agent': 'AutoRemoteJobApplier/1.0 (Personal Authorized Client)',
        Accept: 'application/json',
        ...(options.headers || {}),
      },
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} from ${url}`);
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Determine whether a listing belongs strictly to LinkedIn or Naukri.
 */
function classifyTargetPlatform(publisher = '', applyUrl = '', applyOptions = []) {
  const pubLower = String(publisher || '').toLowerCase();
  const urlLower = String(applyUrl || '').toLowerCase();
  const optionLinks = Array.isArray(applyOptions)
    ? applyOptions.map((o) => `${o?.title || ''} ${o?.link || ''}`.toLowerCase())
    : [];

  const linkedInOpt = Array.isArray(applyOptions)
    ? applyOptions.find((o) => /linkedin\.com|linkedin/i.test(`${o?.title || ''} ${o?.link || ''}`))
    : null;
  const naukriOpt = Array.isArray(applyOptions)
    ? applyOptions.find((o) => /naukri\.com|naukri/i.test(`${o?.title || ''} ${o?.link || ''}`))
    : null;

  if (
    pubLower.includes('linkedin') ||
    urlLower.includes('linkedin.com') ||
    optionLinks.some((o) => o.includes('linkedin.com') || o.includes('linkedin'))
  ) {
    return {
      platform: 'LinkedIn',
      resolvedUrl:
        (urlLower.includes('linkedin.com') ? applyUrl : linkedInOpt?.link) || applyUrl,
    };
  }

  if (
    pubLower.includes('naukri') ||
    urlLower.includes('naukri.com') ||
    optionLinks.some((o) => o.includes('naukri.com') || o.includes('naukri'))
  ) {
    return {
      platform: 'Naukri',
      resolvedUrl:
        (urlLower.includes('naukri.com') ? applyUrl : naukriOpt?.link) || applyUrl,
    };
  }

  return null;
}

/**
 * Parse human-readable posted strings like "5 hours ago", "1 day ago" into ISO timestamps.
 */
function parseRelativePostedTime(text = '') {
  const s = String(text || '').toLowerCase();
  if (!s) return new Date().toISOString(); // Aggregator date_posted=today already filters <=24h
  if (s.includes('just now') || s.includes('minute')) {
    const mins = parseInt(s, 10) || 15;
    return new Date(Date.now() - mins * 60 * 1000).toISOString();
  }
  if (s.includes('hour')) {
    const hrs = parseInt(s, 10) || 1;
    return new Date(Date.now() - hrs * 60 * 60 * 1000).toISOString();
  }
  if (s.includes('day')) {
    const days = parseInt(s, 10) || 1;
    return new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
  }
  return new Date().toISOString();
}

/**
 * Fetch LinkedIn & Naukri remote developer jobs via JSearch RapidAPI (authorized aggregator).
 */
async function fetchViaJSearch(roles = [], postedWithinHours = 24) {
  const apiKey = (process.env.JSEARCH_RAPIDAPI_KEY || '').trim();
  if (!apiKey) return [];

  const datePosted = postedWithinHours <= 24 ? 'today' : '3days';
  const roleQuery =
    roles.length > 0
      ? roles.slice(0, 4).join(' OR ')
      : 'Full-Stack Developer OR React Developer OR Node.js Developer OR Software Engineer';

  const queries = [
    `${roleQuery} remote site:linkedin.com OR linkedin`,
    `${roleQuery} remote naukri`,
  ];

  const results = [];
  for (const q of queries) {
    const params = new URLSearchParams({
      query: q,
      page: '1',
      num_pages: '2',
      date_posted: datePosted,
      work_from_home: 'true',
    });

    const data = await fetchJsonWithTimeout(
      `https://jsearch.p.rapidapi.com/search?${params.toString()}`,
      {
        headers: {
          'X-RapidAPI-Key': apiKey,
          'X-RapidAPI-Host': 'jsearch.p.rapidapi.com',
        },
      }
    );

    const items = Array.isArray(data?.data) ? data.data : [];
    for (const item of items) {
      const classified = classifyTargetPlatform(
        item.job_publisher,
        item.job_apply_link,
        item.apply_options
      );
      if (!classified) continue;

      const isLinkedIn = classified.platform === 'LinkedIn';
      const hasPartnerWrite = isLinkedIn
        ? Boolean((process.env.LINKEDIN_PARTNER_TOKEN || '').trim())
        : Boolean((process.env.NAUKRI_PARTNER_TOKEN || '').trim());

      const locParts = [item.job_city, item.job_state, item.job_country].filter(Boolean);
      const locationStr = item.job_is_remote
        ? `Remote${locParts.length ? ` (${locParts.join(', ')})` : ''}`
        : locParts.join(', ') || 'Remote';

      results.push({
        externalId: String(item.job_id || classified.resolvedUrl),
        source: classified.platform,
        title: item.job_title || '',
        company: item.employer_name || 'Unknown Company',
        location: locationStr,
        isRemoteExplicit: Boolean(item.job_is_remote),
        postedAt: item.job_posted_at_datetime_utc || parseRelativePostedTime(item.job_posted_at),
        applyUrl: classified.resolvedUrl,
        salary:
          item.job_min_salary && item.job_max_salary
            ? `${item.job_salary_currency || ''} ${item.job_min_salary}-${item.job_max_salary}`
            : '',
        jobType: item.job_employment_type || 'full_time',
        tags: Array.isArray(item.job_highlights?.Qualifications)
          ? item.job_highlights.Qualifications.slice(0, 5)
          : [],
        description: stripHtml(item.job_description || ''),
        easyApplyStatus: isLinkedIn
          ? hasPartnerWrite
            ? 'verified_authorized'
            : 'unverified_requires_partner_api'
          : 'not_applicable',
        automationAuthorized: hasPartnerWrite,
        authorizationReason: hasPartnerWrite
          ? `Connected via official ${classified.platform} Partner API.`
          : `${classified.platform} does not authorize automated third-party submissions without official Partner API credentials. Prepared with direct ${classified.platform} link.`,
        requiresUserQuestions: [],
        isSandbox: false,
      });
    }
  }

  return results;
}

/**
 * Fetch LinkedIn & Naukri remote jobs via SerpApi Google Jobs (authorized aggregator).
 */
async function fetchViaSerpApi(roles = [], postedWithinHours = 24) {
  const apiKey = (process.env.SERPAPI_API_KEY || '').trim();
  if (!apiKey) return [];

  const dateChip = postedWithinHours <= 24 ? 'date_posted:today' : 'date_posted:3days';
  const rolePart =
    roles.length > 0
      ? `(${roles.slice(0, 4).join(' OR ')})`
      : '(Full-Stack Developer OR React Developer OR Node.js Developer OR Software Engineer)';

  const queries = [
    `${rolePart} remote LinkedIn`,
    `${rolePart} remote Naukri`,
  ];

  const results = [];
  for (const q of queries) {
    const params = new URLSearchParams({
      engine: 'google_jobs',
      q,
      chips: dateChip,
      ltype: '1', // Work from home / remote
      api_key: apiKey,
    });

    const data = await fetchJsonWithTimeout(`https://serpapi.com/search.json?${params.toString()}`);
    const items = Array.isArray(data?.jobs_results) ? data.jobs_results : [];

    for (const item of items) {
      const classified = classifyTargetPlatform(
        item.via,
        item.share_link || item.related_links?.[0]?.link || '',
        item.apply_options
      );
      if (!classified) continue;

      const isLinkedIn = classified.platform === 'LinkedIn';
      const hasPartnerWrite = isLinkedIn
        ? Boolean((process.env.LINKEDIN_PARTNER_TOKEN || '').trim())
        : Boolean((process.env.NAUKRI_PARTNER_TOKEN || '').trim());

      const postedText =
        item.detected_extensions?.posted_at ||
        (item.extensions || []).find((e) => /ago|hour|day|minute/i.test(e)) ||
        '';

      const workFromHome =
        Boolean(item.detected_extensions?.work_from_home) ||
        /remote|anywhere|work from home/i.test(item.location || '');

      results.push({
        externalId: String(item.job_id || `${item.company_name}-${item.title}`),
        source: classified.platform,
        title: item.title || '',
        company: item.company_name || 'Unknown Company',
        location: workFromHome ? `Remote (${item.location || 'Anywhere'})` : item.location || '',
        isRemoteExplicit: workFromHome,
        postedAt: parseRelativePostedTime(postedText),
        applyUrl: classified.resolvedUrl || item.share_link || '',
        salary: item.detected_extensions?.salary || '',
        jobType: item.detected_extensions?.schedule_type || 'full_time',
        tags: Array.isArray(item.extensions) ? item.extensions : [],
        description: stripHtml(item.description || ''),
        easyApplyStatus: isLinkedIn
          ? hasPartnerWrite
            ? 'verified_authorized'
            : 'unverified_requires_partner_api'
          : 'not_applicable',
        automationAuthorized: hasPartnerWrite,
        authorizationReason: hasPartnerWrite
          ? `Connected via official ${classified.platform} Partner API.`
          : `${classified.platform} does not authorize automated third-party submissions without official Partner API credentials. Prepared with direct ${classified.platform} link.`,
        requiresUserQuestions: [],
        isSandbox: false,
      });
    }
  }

  return results;
}

/**
 * Fetch from an optional official LinkedIn or Naukri Partner JSON endpoint if configured.
 */
async function fetchOfficialPartnerEndpoint(platform, endpointEnv, tokenEnv) {
  const endpoint = (process.env[endpointEnv] || '').trim();
  const token = (process.env[tokenEnv] || '').trim();
  if (!endpoint || !token) return [];

  const data = await fetchJsonWithTimeout(endpoint, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
  const items = Array.isArray(data?.jobs) ? data.jobs : Array.isArray(data) ? data : [];
  return items.map((item) => ({
    externalId: String(item.id || item.externalId || Math.random()),
    source: platform,
    title: item.title || '',
    company: item.company || 'Unknown Company',
    location: item.location || 'Remote',
    isRemoteExplicit: true,
    postedAt: item.postedAt || new Date().toISOString(),
    applyUrl: item.applyUrl || '',
    salary: item.salary || '',
    jobType: item.jobType || 'full_time',
    tags: Array.isArray(item.tags) ? item.tags : [],
    description: stripHtml(item.description || ''),
    easyApplyStatus: platform === 'LinkedIn' ? 'verified_authorized' : 'not_applicable',
    automationAuthorized: true,
    authorizationReason: `Authorized via official ${platform} Partner API.`,
    requiresUserQuestions: Array.isArray(item.questions) ? item.questions : [],
    isSandbox: false,
  }));
}

/**
 * Optional Authorized ATS Partner sandbox listings (disabled by default when LinkedIn/Naukri-only is active).
 */
function getAuthorizedSandboxJobs() {
  const now = Date.now();
  const hoursAgo = (h) => new Date(now - h * 60 * 60 * 1000).toISOString();

  return [
    {
      externalId: 'ats-partner-linkedin-101',
      source: 'LinkedIn (Authorized Sandbox)',
      title: 'Full-Stack Engineer (React & Node.js)',
      company: 'Northstar Cloud Systems',
      location: 'Remote',
      isRemoteExplicit: true,
      postedAt: hoursAgo(2),
      applyUrl: 'https://www.linkedin.com/jobs/',
      salary: '$130,000 - $160,000',
      jobType: 'full_time',
      tags: ['React', 'Node.js', 'TypeScript', 'Express', 'Tailwind CSS'],
      description:
        'Northstar Cloud Systems is seeking a Full-Stack Engineer to build modern SaaS dashboards and scalable backend APIs with React, Node.js, Express.js, TypeScript, and Tailwind CSS. 100% Remote full-time role.',
      easyApplyStatus: 'verified_authorized',
      automationAuthorized: true,
      authorizationReason:
        'Sandbox simulation for authorized Easy Apply submission testing (/api/authorized-ats/submit).',
      requiresUserQuestions: [
        'Describe a full-stack React and Node.js project you shipped.',
      ],
      isSandbox: true,
    },
    {
      externalId: 'ats-partner-naukri-102',
      source: 'Naukri (Authorized Sandbox)',
      title: 'React & Node.js Developer',
      company: 'Veridian Data Labs',
      location: 'Remote ONLY',
      isRemoteExplicit: true,
      postedAt: hoursAgo(4),
      applyUrl: 'https://www.naukri.com/',
      salary: '₹24L - ₹35L',
      jobType: 'full_time',
      tags: ['React', 'Node.js', 'Express.js', 'Tailwind CSS', 'REST API'],
      description:
        'Join Veridian Data Labs as a React & Node.js Developer on our remote engineering team. Build responsive React UIs with Tailwind CSS and Node.js / Express.js APIs. Full-time remote role.',
      easyApplyStatus: 'not_applicable',
      automationAuthorized: true,
      authorizationReason:
        'Sandbox simulation for authorized ATS submission testing (/api/authorized-ats/submit).',
      requiresUserQuestions: [
        'Are you legally authorized to work in your country of residence?',
        'Will you now or in the future require visa sponsorship?',
      ],
      isSandbox: true,
    },
  ];
}

/**
 * Discover ONLY LinkedIn (linkedin.com) and Naukri (naukri.com) jobs via authorized APIs.
 */
export async function discoverJobs({
  filters = {},
  existingKeys = [],
  includeAuthorizedSandbox = false,
} = {}) {
  const postedWithinHours = Number(filters.postedWithinHours || 24);
  const roles = Array.isArray(filters.roles) ? filters.roles : undefined;
  const excludeInternships = filters.excludeInternships !== false;
  const excludeUnpaid = filters.excludeUnpaid !== false;

  const hasJSearch = Boolean((process.env.JSEARCH_RAPIDAPI_KEY || '').trim());
  const hasSerpApi = Boolean((process.env.SERPAPI_API_KEY || '').trim());
  const hasLinkedInPartner = Boolean((process.env.LINKEDIN_PARTNER_TOKEN || '').trim());
  const hasNaukriPartner = Boolean((process.env.NAUKRI_PARTNER_TOKEN || '').trim());

  const sourceStatuses = [];
  const rawJobs = [];

  // 1. Authorized Aggregator: JSearch RapidAPI (filtered strictly to LinkedIn & Naukri)
  if (hasJSearch) {
    try {
      const jsearchJobs = await fetchViaJSearch(roles, postedWithinHours);
      rawJobs.push(...jsearchJobs);
      sourceStatuses.push({
        source: 'JSearch API (LinkedIn & Naukri filter)',
        status: 'connected',
        fetched: jsearchJobs.length,
        automationAuthorized: false,
        note: 'Fetched live LinkedIn and Naukri listings via authorized RapidAPI JSearch.',
      });
    } catch (err) {
      sourceStatuses.push({
        source: 'JSearch API (LinkedIn & Naukri filter)',
        status: 'error',
        fetched: 0,
        automationAuthorized: false,
        error: err.message,
      });
    }
  }

  // 2. Authorized Aggregator: SerpApi Google Jobs (filtered strictly to LinkedIn & Naukri)
  if (hasSerpApi) {
    try {
      const serpJobs = await fetchViaSerpApi(roles, postedWithinHours);
      rawJobs.push(...serpJobs);
      sourceStatuses.push({
        source: 'SerpApi Google Jobs (LinkedIn & Naukri filter)',
        status: 'connected',
        fetched: serpJobs.length,
        automationAuthorized: false,
        note: 'Fetched live LinkedIn and Naukri listings via authorized SerpApi Google Jobs.',
      });
    } catch (err) {
      sourceStatuses.push({
        source: 'SerpApi Google Jobs (LinkedIn & Naukri filter)',
        status: 'error',
        fetched: 0,
        automationAuthorized: false,
        error: err.message,
      });
    }
  }

  // 3. Official LinkedIn Partner API
  if (hasLinkedInPartner && process.env.LINKEDIN_PARTNER_JOBS_ENDPOINT) {
    try {
      const liJobs = await fetchOfficialPartnerEndpoint(
        'LinkedIn',
        'LINKEDIN_PARTNER_JOBS_ENDPOINT',
        'LINKEDIN_PARTNER_TOKEN'
      );
      rawJobs.push(...liJobs);
      sourceStatuses.push({
        source: 'LinkedIn (linkedin.com)',
        status: 'connected',
        fetched: liJobs.length,
        automationAuthorized: true,
        note: 'Connected via official LinkedIn Partner API.',
      });
    } catch (err) {
      sourceStatuses.push({
        source: 'LinkedIn (linkedin.com)',
        status: 'error',
        fetched: 0,
        automationAuthorized: true,
        error: err.message,
      });
    }
  } else if (!hasJSearch && !hasSerpApi) {
    sourceStatuses.push({
      source: 'LinkedIn (linkedin.com)',
      status: 'not_authorized',
      fetched: 0,
      automationAuthorized: hasLinkedInPartner,
      note: 'Direct scraping and login/CAPTCHA bypass are disabled. Add JSEARCH_RAPIDAPI_KEY, SERPAPI_API_KEY, or official LINKEDIN_PARTNER_TOKEN in .env / Render Environment.',
    });
  }

  // 4. Official Naukri Partner API
  if (hasNaukriPartner && process.env.NAUKRI_PARTNER_JOBS_ENDPOINT) {
    try {
      const nkJobs = await fetchOfficialPartnerEndpoint(
        'Naukri',
        'NAUKRI_PARTNER_JOBS_ENDPOINT',
        'NAUKRI_PARTNER_TOKEN'
      );
      rawJobs.push(...nkJobs);
      sourceStatuses.push({
        source: 'Naukri (naukri.com)',
        status: 'connected',
        fetched: nkJobs.length,
        automationAuthorized: true,
        note: 'Connected via official Naukri Partner API.',
      });
    } catch (err) {
      sourceStatuses.push({
        source: 'Naukri (naukri.com)',
        status: 'error',
        fetched: 0,
        automationAuthorized: true,
        error: err.message,
      });
    }
  } else if (!hasJSearch && !hasSerpApi) {
    sourceStatuses.push({
      source: 'Naukri (naukri.com)',
      status: 'not_authorized',
      fetched: 0,
      automationAuthorized: hasNaukriPartner,
      note: 'Direct scraping and anti-bot bypass are disabled. Add JSEARCH_RAPIDAPI_KEY, SERPAPI_API_KEY, or official NAUKRI_PARTNER_TOKEN in .env / Render Environment.',
    });
  }

  // 5. Optional Sandbox (for testing without external aggregator keys)
  if (includeAuthorizedSandbox) {
    const sandboxJobs = getAuthorizedSandboxJobs();
    rawJobs.push(...sandboxJobs);
    sourceStatuses.push({
      source: 'LinkedIn & Naukri Sandbox (Demo)',
      status: 'connected',
      fetched: sandboxJobs.length,
      automationAuthorized: true,
      note: 'Sandbox demo listings enabled in Settings for end-to-end submission testing.',
    });
  }

  const stats = {
    totalFetched: rawJobs.length,
    withinWindow: 0,
    remoteOnly: 0,
    roleMatched: 0,
    excludedInternshipsOrUnpaid: 0,
    duplicatesRemoved: 0,
    finalCandidates: 0,
  };

  const recentJobs = rawJobs.filter((job) => isWithinPostedWindow(job.postedAt, postedWithinHours));
  stats.withinWindow = recentJobs.length;

  const remoteJobs = recentJobs.filter((job) => isRemoteOnlyJob(job));
  stats.remoteOnly = remoteJobs.length;

  const nonExcludedJobs = remoteJobs.filter((job) => {
    if ((excludeInternships || excludeUnpaid) && isInternshipOrUnpaid(job)) {
      stats.excludedInternshipsOrUnpaid += 1;
      return false;
    }
    return true;
  });

  const roleMatchedJobs = nonExcludedJobs.filter((job) => matchesTargetRoles(job, roles));
  stats.roleMatched = roleMatchedJobs.length;

  const withHashes = roleMatchedJobs.map((job) => ({
    ...job,
    dedupeHash: computeJobHash(job),
  }));

  const { unique, duplicatesRemoved } = deduplicateJobs(withHashes, existingKeys);
  stats.duplicatesRemoved = duplicatesRemoved;
  stats.finalCandidates = unique.length;

  return {
    jobs: unique,
    stats,
    sourceStatuses,
    discoveredAt: new Date().toISOString(),
  };
}
