import OpenAI, { AzureOpenAI } from 'openai';
import { classifyQuestion, resolveQuestionAnswer } from './validator.js';

function getAIClient() {
  const azureEndpoint = (process.env.AZURE_OPENAI_ENDPOINT || '').trim();
  const azureApiKey = (process.env.AZURE_OPENAI_API_KEY || '').trim();
  const azureDeployment = (process.env.AZURE_OPENAI_DEPLOYMENT || '').trim();
  const azureApiVersion = (
    process.env.AZURE_OPENAI_API_VERSION || '2025-01-01-preview'
  ).trim();

  if (azureEndpoint && azureApiKey && azureDeployment) {
    return {
      client: new AzureOpenAI({
        endpoint: azureEndpoint,
        apiKey: azureApiKey,
        deployment: azureDeployment,
        apiVersion: azureApiVersion,
      }),
      model: azureDeployment,
      provider: 'azure-openai',
    };
  }

  const apiKey = (process.env.OPENAI_API_KEY || '').trim();
  if (apiKey) {
    return {
      client: new OpenAI({ apiKey }),
      model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
      provider: 'openai',
    };
  }

  return null;
}

function normalizeSkillToken(s = '') {
  return s.toLowerCase().replace(/[^a-z0-9+#.]/g, '');
}

const TECH_TERMS = [
  'JavaScript',
  'TypeScript',
  'React',
  'Next.js',
  'Node.js',
  'Express',
  'Express.js',
  'Tailwind CSS',
  'HTML',
  'CSS',
  'REST API',
  'GraphQL',
  'PostgreSQL',
  'MongoDB',
  'MySQL',
  'Redis',
  'Docker',
  'Kubernetes',
  'AWS',
  'GCP',
  'Git',
  'CI/CD',
  'Python',
  'Java',
  'Go',
  'Jest',
  'Vitest',
  'Testing',
  'OpenAI',
  'Microservices',
  'WebSockets',
];

function extractJobRequirements(job) {
  const text = `${job.title || ''} ${(job.tags || []).join(' ')} ${job.description || ''}`;
  const found = [];
  for (const term of TECH_TERMS) {
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`(^|[^a-zA-Z0-9])${escaped}([^a-zA-Z0-9]|$)`, 'i');
    if (regex.test(text)) {
      found.push(term);
    }
  }
  return [...new Set(found)];
}

/**
 * Deterministic fallback analyzer when OPENAI_API_KEY is not set.
 * Strictly factual — compares only saved profile data against job description.
 */
function deterministicAnalyze(job, profile) {
  const candidateSkills = Array.isArray(profile.skills) ? profile.skills : [];
  const profileBlob = [
    candidateSkills.join(' '),
    profile.experience || '',
    profile.projects || '',
    profile.education || '',
    profile.rawResumeText || '',
  ]
    .join(' ')
    .toLowerCase();

  const jobReqs = extractJobRequirements(job);
  const candidateNorms = new Set(candidateSkills.map(normalizeSkillToken));

  const matchedSkills = [];
  const missingSkills = [];

  for (const req of jobReqs) {
    const norm = normalizeSkillToken(req);
    const inSkills = candidateNorms.has(norm);
    const inText = profileBlob.includes(req.toLowerCase());
    if (inSkills || inText) {
      matchedSkills.push(req);
    } else {
      missingSkills.push(req);
    }
  }

  let score = 45;
  if (jobReqs.length > 0) {
    const ratio = matchedSkills.length / jobReqs.length;
    score = Math.round(35 + ratio * 60);
  } else if (candidateSkills.length > 0) {
    score = 65;
  }

  // Slight boost if title matches candidate skills/experience directly
  const titleLower = (job.title || '').toLowerCase();
  if (
    (titleLower.includes('react') && profileBlob.includes('react')) ||
    (titleLower.includes('node') && profileBlob.includes('node')) ||
    (titleLower.includes('full-stack') || titleLower.includes('fullstack'))
  ) {
    score = Math.min(98, score + 8);
  }

  if (!profileBlob.trim()) {
    score = 0;
  }

  score = Math.max(0, Math.min(100, score));

  const summary =
    matchedSkills.length > 0
      ? `Matched ${matchedSkills.length} of ${jobReqs.length || matchedSkills.length} detected technical requirements (${matchedSkills.slice(0, 5).join(', ')}).`
      : 'Limited overlap detected between saved resume skills and job description.';

  return {
    matchScore: score,
    matchedSkills,
    missingSkills,
    summary,
    roleFit: score >= 75 ? 'Strong' : score >= 55 ? 'Moderate' : 'Low',
    aiMode: 'deterministic-fallback',
    modelUsed: 'local-heuristic-v1',
  };
}

/**
 * Analyze a job against the candidate's saved resume/profile.
 */
export async function analyzeJobWithAI(job, profile = {}) {
  const ai = getAIClient();
  if (!ai) {
    return deterministicAnalyze(job, profile);
  }

  const { client, model, provider } = ai;

  const systemPrompt = `You are a strict, honest technical recruiting analyst.
Evaluate how well the candidate's ACTUAL profile matches the job description.
CRITICAL RULES:
1. NEVER invent, assume, or extrapolate qualifications, skills, years of experience, or projects not explicitly present in the candidate profile.
2. Return valid JSON ONLY with keys:
   - matchScore (integer 0-100)
   - matchedSkills (array of strings explicitly backed by candidate profile)
   - missingSkills (array of strings required by job but absent from candidate profile)
   - summary (concise 1-2 sentence factual assessment)
   - roleFit ("Strong" | "Moderate" | "Low")`;

  const userPayload = {
    job: {
      title: job.title,
      company: job.company,
      location: job.location,
      tags: job.tags,
      description: (job.description || '').slice(0, 3500),
    },
    candidateProfile: {
      skills: profile.skills || [],
      experience: (profile.experience || '').slice(0, 2000),
      projects: (profile.projects || '').slice(0, 1500),
      education: (profile.education || '').slice(0, 800),
      rawResumeExcerpt: (profile.rawResumeText || '').slice(0, 2000),
    },
  };

  try {
    const completion = await client.chat.completions.create({
      model,
      temperature: 0.2,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: JSON.stringify(userPayload) },
      ],
    });

    const raw = completion.choices?.[0]?.message?.content || '{}';
    const parsed = JSON.parse(raw);

    return {
      matchScore: Math.max(0, Math.min(100, Number(parsed.matchScore) || 0)),
      matchedSkills: Array.isArray(parsed.matchedSkills) ? parsed.matchedSkills : [],
      missingSkills: Array.isArray(parsed.missingSkills) ? parsed.missingSkills : [],
      summary: String(parsed.summary || 'AI evaluation complete.'),
      roleFit: ['Strong', 'Moderate', 'Low'].includes(parsed.roleFit)
        ? parsed.roleFit
        : 'Moderate',
      aiMode: provider,
      modelUsed: model,
    };
  } catch (err) {
    const fallback = deterministicAnalyze(job, profile);
    return {
      ...fallback,
      aiFallbackReason: `OpenAI error (${err.message}); used deterministic fallback.`,
    };
  }
}

/**
 * Deterministic cover letter & general answer generator grounded strictly in saved profile.
 */
function deterministicPrepare(job, profile, analysis) {
  const name = profile.fullName?.trim() || 'Candidate';
  const matched =
    analysis?.matchedSkills?.length > 0
      ? analysis.matchedSkills.slice(0, 6).join(', ')
      : (profile.skills || []).slice(0, 6).join(', ');

  const parts = [
    `Dear ${job.company} Hiring Team,`,
    '',
    `I am writing to apply for the ${job.title} role at ${job.company}.`,
  ];

  if (matched) {
    parts.push(
      `Based on my background in ${matched}, I am well-aligned with the core engineering requirements for this remote position.`
    );
  }

  if (profile.experience?.trim()) {
    const expSnippet = profile.experience.trim().split(/\r?\n/)[0].slice(0, 220);
    parts.push(`In my recent experience (${expSnippet}), I have delivered production web applications and backend services.`);
  }

  if (profile.projects?.trim()) {
    const projSnippet = profile.projects.trim().split(/\r?\n/)[0].slice(0, 200);
    parts.push(`My hands-on work also includes: ${projSnippet}.`);
  }

  parts.push(
    '',
    'Thank you for considering my application. I look forward to discussing how my background can contribute to your team.',
    '',
    'Sincerely,',
    name
  );

  const coverLetter = parts.join('\n');

  const questions = Array.isArray(job.requiresUserQuestions)
    ? job.requiresUserQuestions
    : [];

  const resolvedAnswers = questions.map((q) => {
    const category = classifyQuestion(q);
    if (category !== 'general') {
      return resolveQuestionAnswer(q, '', profile);
    }

    let draft = '';
    if (/project|shipped|built/i.test(q) && profile.projects?.trim()) {
      draft = profile.projects.trim().slice(0, 400);
    } else if (/react|node|tailwind|state|experience/i.test(q) && (profile.experience?.trim() || matched)) {
      draft = profile.experience?.trim()
        ? profile.experience.trim().slice(0, 400)
        : `My saved technical skills include ${matched}.`;
    } else if (/why|interested/i.test(q) && matched) {
      draft = `I am applying for the ${job.title} position because it aligns directly with my documented experience in ${matched} and my preference for remote engineering teams.`;
    }

    return resolveQuestionAnswer(q, draft, profile);
  });

  return {
    coverLetter,
    answers: resolvedAnswers,
    aiMode: 'deterministic-fallback',
    modelUsed: 'local-template-v1',
  };
}

/**
 * Generate customized cover letter and application answers without fabricating facts.
 */
export async function prepareApplicationWithAI(job, profile = {}, analysis = {}) {
  const ai = getAIClient();
  const questions = Array.isArray(job.requiresUserQuestions)
    ? job.requiresUserQuestions
    : [];

  if (!ai) {
    return deterministicPrepare(job, profile, analysis);
  }

  const { client, model, provider } = ai;

  const generalQuestions = questions.filter((q) => classifyQuestion(q) === 'general');

  const systemPrompt = `You are drafting a truthful, tailored job application on behalf of a software engineer.
CRITICAL RULES:
1. NEVER invent qualifications, metrics, employers, degrees, skills, or projects not explicitly present in candidateProfile.
2. NEVER use bracketed placeholders like [Company] or [Your Name]. Use the exact company name and candidate name if provided.
3. For any generalQuestions, answer concisely using ONLY facts in candidateProfile. If candidateProfile lacks facts to answer truthfully, return an empty string "" for that question.
4. Return valid JSON ONLY with keys:
   - coverLetter (string, 140-220 words, concise, professional, factual)
   - generalAnswers (object mapping exact question string -> concise truthful answer string)`;

  const userPayload = {
    job: {
      title: job.title,
      company: job.company,
      location: job.location,
      description: (job.description || '').slice(0, 2800),
    },
    candidateProfile: {
      fullName: profile.fullName || '',
      skills: profile.skills || [],
      experience: (profile.experience || '').slice(0, 1800),
      projects: (profile.projects || '').slice(0, 1400),
      education: (profile.education || '').slice(0, 600),
      rawResumeExcerpt: (profile.rawResumeText || '').slice(0, 1800),
    },
    matchedSkills: analysis.matchedSkills || [],
    generalQuestions,
  };

  try {
    const completion = await client.chat.completions.create({
      model,
      temperature: 0.3,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: JSON.stringify(userPayload) },
      ],
    });

    const raw = completion.choices?.[0]?.message?.content || '{}';
    const parsed = JSON.parse(raw);
    const generalAnswersMap = parsed.generalAnswers || {};

    const resolvedAnswers = questions.map((q) => {
      const cat = classifyQuestion(q);
      if (cat !== 'general') {
        return resolveQuestionAnswer(q, '', profile);
      }
      return resolveQuestionAnswer(q, generalAnswersMap[q] || '', profile);
    });

    return {
      coverLetter: String(parsed.coverLetter || '').trim(),
      answers: resolvedAnswers,
      aiMode: provider,
      modelUsed: model,
    };
  } catch (err) {
    const fallback = deterministicPrepare(job, profile, analysis);
    return {
      ...fallback,
      aiFallbackReason: `OpenAI error (${err.message}); used deterministic fallback.`,
    };
  }
}
