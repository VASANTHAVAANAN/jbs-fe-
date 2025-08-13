const express = require('express');
const Applicant = require('./applicant');
const authMiddleware = require('../middleware/auth');
const router = express.Router();

router.get('/:jobId', authMiddleware, async (req, res) => {
  try {
    const { search, status } = req.query;
    let query = { jobId: req.params.jobId };
    if (search) query.name = { $regex: search, $options: 'i' };
    if (status && status !== 'all') query.status = status;

    const applicants = await Applicant.find(query);
    res.json(applicants);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.put('/:id/status', authMiddleware, async (req, res) => {
  try {
    const { status } = req.body;
    const applicant = await Applicant.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true }
    );
    if (!applicant) return res.status(404).json({ error: 'Applicant not found' });
    res.json(applicant);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;