import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

const KNOWN_TECH_SKILLS = [
  'JavaScript',
  'TypeScript',
  'React',
  'Next.js',
  'Node.js',
  'Express.js',
  'Express',
  'Tailwind CSS',
  'HTML',
  'CSS',
  'Redux',
  'GraphQL',
  'REST API',
  'PostgreSQL',
  'MongoDB',
  'MySQL',
  'Redis',
  'Docker',
  'Kubernetes',
  'AWS',
  'GCP',
  'Git',
  'GitHub',
  'CI/CD',
  'Python',
  'Java',
  'Go',
  'Jest',
  'Vitest',
  'Playwright',
  'Cypress',
  'Vite',
  'Webpack',
  'Prisma',
  'OpenAI API',
];

/**
 * Extract plain text from uploaded resume buffer (.txt, .md, .pdf).
 */
export async function extractTextFromResume(file) {
  if (!file || !file.buffer) {
    throw new Error('No resume file buffer provided.');
  }

  const ext = (file.originalname || '').split('.').pop()?.toLowerCase();
  const mime = (file.mimetype || '').toLowerCase();

  if (ext === 'pdf' || mime.includes('pdf')) {
    try {
      const pdfParse = require('pdf-parse/lib/pdf-parse.js');
      const parsed = await pdfParse(file.buffer);
      return (parsed.text || '').trim();
    } catch (err) {
      throw new Error(`Failed to parse PDF resume: ${err.message}`);
    }
  }

  // Plain text / markdown
  return file.buffer.toString('utf-8').trim();
}

/**
 * Extract factual profile fields from raw resume text without inventing anything.
 */
export function parseResumeTextFactually(rawText = '') {
  const text = String(rawText || '').trim();
  if (!text) {
    return {
      fullName: '',
      email: '',
      phone: '',
      skills: [],
      experience: '',
      projects: '',
      education: '',
      rawResumeText: '',
    };
  }

  const emailMatch = text.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  const phoneMatch = text.match(
    /(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{3}\)?[\s.-]?)?\d{3}[\s.-]?\d{4}/
  );

  // Extract first short line that looks like a name (2-4 words, no digits or @)
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  let fullName = '';
  for (const line of lines.slice(0, 5)) {
    if (
      line.length >= 4 &&
      line.length <= 45 &&
      !line.includes('@') &&
      !/\d/.test(line) &&
      !/resume|curriculum|vitae|summary|experience|skills/i.test(line) &&
      line.split(/\s+/).length >= 2 &&
      line.split(/\s+/).length <= 4
    ) {
      fullName = line;
      break;
    }
  }

  // Match explicitly mentioned skills (case-insensitive word boundary)
  const skills = KNOWN_TECH_SKILLS.filter((skill) => {
    const escaped = skill.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`(^|[^a-zA-Z0-9])${escaped}([^a-zA-Z0-9]|$)`, 'i');
    return regex.test(text);
  });

  // Extract rough sections if explicit headings exist
  const extractSection = (headingPattern) => {
    const regex = new RegExp(
      `(?:^|\\n)\\s*(?:${headingPattern})\\s*:?\\s*\\n([\\s\\S]*?)(?=\\n\\s*(?:experience|work experience|projects|education|skills|certifications|summary)\\s*:?\\s*\\n|$)`,
      'i'
    );
    const match = text.match(regex);
    return match ? match[1].trim().slice(0, 2500) : '';
  };

  const experience = extractSection('experience|work experience|employment');
  const projects = extractSection('projects|personal projects|key projects');
  const education = extractSection('education|academic background');

  return {
    fullName,
    email: emailMatch ? emailMatch[0] : '',
    phone: phoneMatch ? phoneMatch[0].trim() : '',
    skills,
    experience,
    projects,
    education,
    rawResumeText: text.slice(0, 12000),
  };
}
