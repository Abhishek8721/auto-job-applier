import {
  computeJobHash,
  deduplicateJobs,
  isInternshipOrUnpaid,
  isRemoteOnlyJob,
  isWithinPostedWindow,
  matchesTargetRoles,
  stripHtml,
} from './jobFilter.js';

const FETCH_TIMEOUT_MS = 9000;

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
 * Fetch remote developer jobs from Remotive public API.
 */
async function fetchRemotiveJobs() {
  const data = await fetchJsonWithTimeout(
    'https://remotive.com/api/remote-jobs?category=software-dev&limit=80'
  );
  const jobs = Array.isArray(data?.jobs) ? data.jobs : [];

  return jobs.map((item) => {
    const description = stripHtml(item.description || '');
    return {
      externalId: String(item.id),
      source: 'Remotive',
      title: item.title || '',
      company: item.company_name || 'Unknown Company',
      location: item.candidate_required_location || 'Remote',
      isRemoteExplicit: true,
      postedAt: item.publication_date || null,
      applyUrl: item.url || '',
      salary: item.salary || '',
      jobType: item.job_type || 'full_time',
      tags: Array.isArray(item.tags) ? item.tags : [],
      description,
      easyApplyStatus: 'not_applicable',
      automationAuthorized: false,
      authorizationReason:
        'Remotive public feed does not authorize automated third-party submissions; application must be submitted via the employer link.',
      requiresUserQuestions: [],
      isSandbox: false,
    };
  });
}

/**
 * Fetch remote jobs from Arbeitnow public job board API.
 */
async function fetchArbeitnowJobs() {
  const data = await fetchJsonWithTimeout('https://www.arbeitnow.com/api/job-board-api');
  const jobs = Array.isArray(data?.data) ? data.data : [];

  return jobs.map((item) => {
    const description = stripHtml(item.description || '');
    const createdAtIso = item.created_at
      ? new Date(Number(item.created_at) * 1000).toISOString()
      : null;

    return {
      externalId: String(item.slug || item.url || Math.random()),
      source: 'Arbeitnow',
      title: item.title || '',
      company: item.company_name || 'Unknown Company',
      location: item.remote ? `Remote (${item.location || 'Global'})` : item.location || '',
      isRemoteExplicit: Boolean(item.remote),
      postedAt: createdAtIso,
      applyUrl: item.url || '',
      salary: '',
      jobType: Array.isArray(item.job_types) ? item.job_types.join(', ') : '',
      tags: Array.isArray(item.tags) ? item.tags : [],
      description,
      easyApplyStatus: 'not_applicable',
      automationAuthorized: false,
      authorizationReason:
        'Arbeitnow public API provides read-only job listings; automated submission is not authorized.',
      requiresUserQuestions: [],
      isSandbox: false,
    };
  });
}

/**
 * Fetch jobs from configured public Greenhouse boards.
 */
async function fetchGreenhouseBoards(boards = []) {
  const results = [];
  for (const slug of boards) {
    const cleanSlug = slug.trim();
    if (!cleanSlug) continue;
    try {
      const data = await fetchJsonWithTimeout(
        `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(cleanSlug)}/jobs?content=true`
      );
      const jobs = Array.isArray(data?.jobs) ? data.jobs : [];
      for (const item of jobs) {
        const loc = item.location?.name || '';
        const description = stripHtml(item.content || '');
        results.push({
          externalId: `${cleanSlug}-${item.id}`,
          source: `Greenhouse (${cleanSlug})`,
          title: item.title || '',
          company: cleanSlug.charAt(0).toUpperCase() + cleanSlug.slice(1),
          location: loc,
          isRemoteExplicit: /remote/i.test(loc),
          postedAt: item.updated_at || null,
          applyUrl: item.absolute_url || '',
          salary: '',
          jobType: 'full_time',
          tags: [],
          description,
          easyApplyStatus: 'not_applicable',
          automationAuthorized: false,
          authorizationReason:
            'Greenhouse public board requires official employer Job Board API write credentials for automated submission.',
          requiresUserQuestions: [],
          isSandbox: false,
        });
      }
    } catch {
      // Individual board failure is reported at source level if needed
    }
  }
  return results;
}

/**
 * Fetch jobs from configured public Lever career sites.
 */
async function fetchLeverSites(sites = []) {
  const results = [];
  for (const site of sites) {
    const cleanSite = site.trim();
    if (!cleanSite) continue;
    try {
      const jobs = await fetchJsonWithTimeout(
        `https://api.lever.co/v0/postings/${encodeURIComponent(cleanSite)}?mode=json`
      );
      if (!Array.isArray(jobs)) continue;
      for (const item of jobs) {
        const loc = item.categories?.location || '';
        const description = stripHtml(item.descriptionPlain || item.description || '');
        results.push({
          externalId: String(item.id),
          source: `Lever (${cleanSite})`,
          title: item.text || '',
          company: cleanSite.charAt(0).toUpperCase() + cleanSite.slice(1),
          location: loc,
          isRemoteExplicit: /remote/i.test(loc) || item.workplaceType === 'remote',
          postedAt: item.createdAt ? new Date(item.createdAt).toISOString() : null,
          applyUrl: item.hostedUrl || item.applyUrl || '',
          salary: '',
          jobType: item.categories?.commitment || 'full_time',
          tags: [],
          description,
          easyApplyStatus: 'not_applicable',
          automationAuthorized: false,
          authorizationReason:
            'Lever postings feed is read-only; automated submission requires partner authorization.',
          requiresUserQuestions: [],
          isSandbox: false,
        });
      }
    } catch {
      // Skip failing individual site
    }
  }
  return results;
}

/**
 * Provide authorized ATS Partner sandbox listings so the user can test
 * end-to-end automated submission & retry handling safely without touching
 * unauthorized third-party platforms.
 */
function getAuthorizedSandboxJobs() {
  const now = Date.now();
  const hoursAgo = (h) => new Date(now - h * 60 * 60 * 1000).toISOString();

  return [
    {
      externalId: 'ats-partner-101',
      source: 'Authorized ATS Partner (Sandbox)',
      title: 'Full-Stack Engineer (React & Node.js)',
      company: 'Northstar Cloud Systems',
      location: 'Remote (Global / US-Compatible)',
      isRemoteExplicit: true,
      postedAt: hoursAgo(2),
      applyUrl: 'https://example.com/careers/northstar-fullstack-engineer',
      salary: '$130,000 - $160,000',
      jobType: 'full_time',
      tags: ['React', 'Node.js', 'TypeScript', 'Express', 'Tailwind CSS', 'REST API'],
      description:
        'Northstar Cloud Systems is seeking a Full-Stack Engineer to build modern SaaS dashboards and scalable backend APIs. Required skills: React, Node.js, Express.js, TypeScript or JavaScript, Tailwind CSS, RESTful APIs, and Git. Experience building responsive web applications and automated workflows is highly valued. 100% Remote position, full-time paid role.',
      easyApplyStatus: 'verified_authorized',
      automationAuthorized: true,
      authorizationReason:
        'Connected via Authorized ATS Partner Submission API (/api/authorized-ats/submit).',
      requiresUserQuestions: [
        'Why are you interested in building remote SaaS developer tools?',
        'Describe a full-stack React and Node.js project you shipped.',
      ],
      isSandbox: true,
    },
    {
      externalId: 'ats-partner-102',
      source: 'Authorized ATS Partner (Sandbox)',
      title: 'Senior React & Node.js Developer',
      company: 'Veridian Data Labs',
      location: 'Remote ONLY',
      isRemoteExplicit: true,
      postedAt: hoursAgo(5),
      applyUrl: 'https://example.com/careers/veridian-react-node',
      salary: '$140,000 - $175,000',
      jobType: 'full_time',
      tags: ['React', 'Node.js', 'Express.js', 'Tailwind CSS', 'OpenAI API'],
      description:
        'Join Veridian Data Labs as a React & Node.js Developer on our distributed engineering team. You will architect fast React interfaces with Tailwind CSS, Express.js microservices, and AI-assisted workflows using OpenAI APIs. Full-time remote role with competitive compensation.',
      easyApplyStatus: 'verified_authorized',
      automationAuthorized: true,
      authorizationReason:
        'Connected via Authorized ATS Partner Submission API (/api/authorized-ats/submit).',
      requiresUserQuestions: [
        'What is your experience with React state management and Tailwind CSS?',
      ],
      isSandbox: true,
    },
    {
      externalId: 'ats-partner-103',
      source: 'Authorized ATS Partner (Sandbox)',
      title: 'Software Engineer - Full-Stack Platform',
      company: 'Beacon Telemetry Inc.',
      location: 'Remote',
      isRemoteExplicit: true,
      postedAt: hoursAgo(8),
      applyUrl: 'https://example.com/careers/beacon-software-engineer',
      salary: '$120,000 - $150,000',
      jobType: 'full_time',
      tags: ['JavaScript', 'Node.js', 'React', 'CI/CD', 'Docker'],
      description:
        'Beacon Telemetry is hiring a Software Engineer to scale our observability platform. Stack includes Node.js, Express, React, Tailwind CSS, and cloud deployments. Must have strong problem-solving skills and experience with production web apps. Fully remote, salaried position.',
      easyApplyStatus: 'verified_authorized',
      automationAuthorized: true,
      authorizationReason:
        'Connected via Authorized ATS Partner Submission API (/api/authorized-ats/submit).',
      requiresUserQuestions: [
        'Are you legally authorized to work in your country of residence?',
        'Will you now or in the future require visa sponsorship?',
      ],
      isSandbox: true,
    },
  ];
}

/**
 * Discover jobs across all configured authorized sources, applying:
 * - Last 24 hours filter
 * - Remote ONLY filter
 * - Target role filter
 * - Exclude internships & unpaid
 * - Duplicate removal
 */
export async function discoverJobs({
  filters = {},
  existingKeys = [],
  includeAuthorizedSandbox = true,
  greenhouseBoards = [],
  leverSites = [],
} = {}) {
  const postedWithinHours = Number(filters.postedWithinHours || 24);
  const roles = Array.isArray(filters.roles) ? filters.roles : undefined;
  const excludeInternships = filters.excludeInternships !== false;
  const excludeUnpaid = filters.excludeUnpaid !== false;

  const envGreenhouse = (process.env.GREENHOUSE_BOARDS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const envLever = (process.env.LEVER_SITES || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  const allGreenhouse = [...new Set([...envGreenhouse, ...greenhouseBoards])];
  const allLever = [...new Set([...envLever, ...leverSites])];

  const sourceStatuses = [];
  const rawJobs = [];

  // 1. Remotive
  try {
    const remotive = await fetchRemotiveJobs();
    rawJobs.push(...remotive);
    sourceStatuses.push({
      source: 'Remotive Public API',
      status: 'connected',
      fetched: remotive.length,
      automationAuthorized: false,
      note: 'Public read-only remote job feed (marks matches as Prepared with direct apply links).',
    });
  } catch (err) {
    sourceStatuses.push({
      source: 'Remotive Public API',
      status: 'error',
      fetched: 0,
      automationAuthorized: false,
      error: err.message,
    });
  }

  // 2. Arbeitnow
  try {
    const arbeitnow = await fetchArbeitnowJobs();
    rawJobs.push(...arbeitnow);
    sourceStatuses.push({
      source: 'Arbeitnow Public API',
      status: 'connected',
      fetched: arbeitnow.length,
      automationAuthorized: false,
      note: 'Public read-only job board feed (marks matches as Prepared with direct apply links).',
    });
  } catch (err) {
    sourceStatuses.push({
      source: 'Arbeitnow Public API',
      status: 'error',
      fetched: 0,
      automationAuthorized: false,
      error: err.message,
    });
  }

  // 3. Optional Greenhouse boards
  if (allGreenhouse.length > 0) {
    const ghJobs = await fetchGreenhouseBoards(allGreenhouse);
    rawJobs.push(...ghJobs);
    sourceStatuses.push({
      source: `Greenhouse Boards (${allGreenhouse.join(', ')})`,
      status: 'connected',
      fetched: ghJobs.length,
      automationAuthorized: false,
      note: 'Public read-only Greenhouse Job Board feeds.',
    });
  }

  // 4. Optional Lever sites
  if (allLever.length > 0) {
    const leverJobs = await fetchLeverSites(allLever);
    rawJobs.push(...leverJobs);
    sourceStatuses.push({
      source: `Lever Career Sites (${allLever.join(', ')})`,
      status: 'connected',
      fetched: leverJobs.length,
      automationAuthorized: false,
      note: 'Public read-only Lever Postings feeds.',
    });
  }

  // 5. LinkedIn Easy Apply Authorization Check
  const hasLinkedInPartner = Boolean(process.env.LINKEDIN_PARTNER_TOKEN);
  sourceStatuses.push({
    source: 'LinkedIn Easy Apply (Official Partner API)',
    status: hasLinkedInPartner ? 'connected' : 'not_authorized',
    fetched: 0,
    automationAuthorized: hasLinkedInPartner,
    note: hasLinkedInPartner
      ? 'Authorized LinkedIn Partner token detected.'
      : 'No official LinkedIn Partner API token configured. Automated scraping and auth/CAPTCHA bypass are disabled by compliance policy.',
  });

  // 6. Authorized ATS Partner Integration (Built-in Sandbox or Custom Webhook)
  if (includeAuthorizedSandbox) {
    const sandboxJobs = getAuthorizedSandboxJobs();
    rawJobs.push(...sandboxJobs);
    sourceStatuses.push({
      source: 'Authorized ATS Partner API',
      status: 'connected',
      fetched: sandboxJobs.length,
      automationAuthorized: true,
      note: process.env.AUTHORIZED_ATS_ENDPOINT
        ? `Using configured endpoint: ${process.env.AUTHORIZED_ATS_ENDPOINT}`
        : 'Using built-in Authorized ATS Partner receiver (/api/authorized-ats/submit) for permitted automated submissions.',
    });
  }

  // Apply pipeline filters with detailed telemetry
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
