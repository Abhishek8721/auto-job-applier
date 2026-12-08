export const DEFAULT_ROLES = [
  'Full-Stack Developer',
  'React Developer',
  'Node.js Developer',
  'Full-Stack Engineer',
  'Software Engineer',
];

export const DEFAULT_FILTERS = {
  roles: DEFAULT_ROLES,
  location: 'Remote ONLY',
  postedWithinHours: 24,
  applicationPreference: 'LinkedIn Easy Apply where automation is authorized',
  excludeInternships: true,
  excludeUnpaid: true,
  dailyLimit: 15,
  matchThreshold: 70,
};

export const EXCLUDED_TITLE_KEYWORDS = [
  'intern',
  'internship',
  'co-op',
  'coop',
  'unpaid',
  'volunteer',
  'apprentice',
  'trainee',
  'fellowship',
];

export const EXCLUDED_DESCRIPTION_KEYWORDS = [
  'unpaid position',
  'unpaid internship',
  'no compensation',
  'without pay',
  'college credit only',
  'for academic credit',
];

export const REMOTE_POSITIVE_SIGNALS = [
  'remote',
  'work from home',
  'wfh',
  'distributed',
  'anywhere',
  'telecommute',
  '100% remote',
  'fully remote',
];

export const ONSITE_HYBRID_SIGNALS = [
  'on-site only',
  'onsite only',
  'in-office only',
  'must relocate',
  'hybrid only',
  'in person required',
];

export const COMPLIANCE_POLICY = {
  neverInventQualifications: true,
  neverGuessLegalOrAuthAnswers: true,
  neverBypassCaptchaOrAuth: true,
  markUnauthorizedAsPrepared: true,
};
