const express = require('express');
const router = express.Router();
const { getSalesStats, getJobStats } = require('../controllers/analyticsController');
const { authenticateToken } = require('../middleware/auth');

router.use(authenticateToken);

router.get('/sales', getSalesStats);
router.get('/jobs', getJobStats);

module.exports = router;
