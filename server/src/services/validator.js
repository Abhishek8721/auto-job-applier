const WORK_AUTH_PATTERN =
  /\b(authorized to work|work authorization|legally authorized|eligible to work|right to work)\b/i;
const SPONSORSHIP_PATTERN =
  /\b(sponsorship|visa|h-?1b|require sponsorship|immigration support)\b/i;
const DEMOGRAPHIC_OR_LEGAL_PATTERN =
  /\b(gender|sex|race|ethnicity|hispanic|latino|veteran|disability|disabled|age|date of birth|marital|religion|sexual orientation|lgbtq|criminal|felony|convicted|citizenship|ssn|social security|national origin)\b/i;

/**
 * Classify a screening question as sensitive/regulated if applicable.
 */
export function classifyQuestion(questionText = '') {
  const q = String(questionText || '');
  if (DEMOGRAPHIC_OR_LEGAL_PATTERN.test(q)) return 'demographic_or_legal';
  if (SPONSORSHIP_PATTERN.test(q)) return 'sponsorship';
  if (WORK_AUTH_PATTERN.test(q)) return 'work_authorization';
  return 'general';
}

/**
 * Resolve sensitive questions strictly from explicit user profile fields.
 * Never invents or guesses answers.
 */
export function resolveQuestionAnswer(questionText, generatedAnswer, profile = {}) {
  const category = classifyQuestion(questionText);

  if (category === 'demographic_or_legal') {
    return {
      question: questionText,
      category,
      answer: '',
      requiresUserInput: true,
      reason:
        'Demographic, legal, and EEO questions are never guessed or auto-submitted by policy.',
    };
  }

  if (category === 'work_authorization') {
    const explicitAuth = (profile.workAuthorization || '').trim();
    if (!explicitAuth || explicitAuth.toLowerCase() === 'not specified') {
      return {
        question: questionText,
        category,
        answer: '',
        requiresUserInput: true,
        reason:
          'Work authorization preference is not saved in your profile. Never guessed.',
      };
    }
    return {
      question: questionText,
      category,
      answer: explicitAuth,
      requiresUserInput: false,
      reason: 'Populated directly from saved profile work authorization.',
    };
  }

  if (category === 'sponsorship') {
    const explicitSponsor = (profile.sponsorshipPreference || '').trim();
    if (!explicitSponsor || explicitSponsor.toLowerCase() === 'not specified') {
      return {
        question: questionText,
        category,
        answer: '',
        requiresUserInput: true,
        reason:
          'Sponsorship preference is not saved in your profile. Never guessed.',
      };
    }
    return {
      question: questionText,
      category,
      answer: explicitSponsor,
      requiresUserInput: false,
      reason: 'Populated directly from saved profile sponsorship preference.',
    };
  }

  // General technical/role question
  const cleanAnswer = String(generatedAnswer || '').trim();
  if (!cleanAnswer) {
    return {
      question: questionText,
      category,
      answer: '',
      requiresUserInput: true,
      reason: 'Insufficient factual profile data to answer without fabricating.',
    };
  }

  return {
    question: questionText,
    category,
    answer: cleanAnswer,
    requiresUserInput: false,
    reason: 'Grounded in candidate profile.',
  };
}

/**
 * Validate complete application payload before any submission attempt.
 */
export function validateApplication({ job, profile = {}, coverLetter = '', answers = [] }) {
  const issues = [];
  const warnings = [];

  if (!profile.fullName?.trim()) issues.push('Missing candidate full name in profile.');
  if (!profile.email?.trim()) issues.push('Missing candidate email in profile.');
  if (!profile.phone?.trim()) issues.push('Missing candidate phone number in profile.');

  const hasResumeSubstance =
    (Array.isArray(profile.skills) && profile.skills.length > 0) ||
    Boolean(profile.experience?.trim()) ||
    Boolean(profile.rawResumeText?.trim());

  if (!hasResumeSubstance) {
    issues.push('Profile lacks resume text, skills, or experience.');
  }

  if (!coverLetter || coverLetter.trim().length < 40) {
    issues.push('Cover letter is missing or too short.');
  } else if (/\[(?:company|role|your name|insert)\]/i.test(coverLetter)) {
    issues.push('Cover letter contains unresolved template placeholders.');
  }

  const unresolvedQuestions = (answers || []).filter((a) => a.requiresUserInput);
  if (unresolvedQuestions.length > 0) {
    issues.push(
      `${unresolvedQuestions.length} question(s) require explicit user input (legal/work authorization/sponsorship/demographic or missing facts).`
    );
  }

  if (!job?.automationAuthorized) {
    warnings.push(
      job?.authorizationReason ||
        'Platform does not authorize automated submission; job must be marked Prepared with direct link.'
    );
  }

  return {
    validForAutoSubmit: issues.length === 0 && Boolean(job?.automationAuthorized),
    validProfileAndDraft: issues.length === 0,
    issues,
    warnings,
  };
}
