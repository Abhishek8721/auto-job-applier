import express from 'express';
import { processAuthorizedAtsSubmission } from '../services/submissionService.js';

const router = express.Router();

router.post('/submit', (req, res) => {
  try {
    const result = processAuthorizedAtsSubmission(req.body);
    return res.status(200).json(result);
  } catch (err) {
    return res.status(err.statusCode || 400).json({
      accepted: false,
      error: err.message,
    });
  }
});

export default router;
