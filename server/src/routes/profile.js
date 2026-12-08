import express from 'express';
import multer from 'multer';
import {
  extractTextFromResume,
  parseResumeTextFactually,
} from '../services/resumeParser.js';

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 4 * 1024 * 1024 },
});

/**
 * POST /api/profile/parse-resume
 * Accepts multipart file (.pdf, .txt, .md) or JSON { rawText } and extracts only factual fields.
 */
router.post('/parse-resume', upload.single('resume'), async (req, res) => {
  try {
    let rawText = '';
    if (req.file) {
      rawText = await extractTextFromResume(req.file);
    } else if (req.body?.rawText) {
      rawText = String(req.body.rawText);
    } else {
      return res.status(400).json({
        error: 'Upload a resume file (.pdf, .txt, .md) or provide rawText.',
      });
    }

    const parsed = parseResumeTextFactually(rawText);
    res.json({
      parsed,
      notice:
        'Extracted only explicitly stated fields from your resume. Missing fields remain blank and are never invented.',
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

export default router;
