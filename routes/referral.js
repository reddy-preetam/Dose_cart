const express = require('express');
const router = express.Router();
const { protect, adminOnly } = require('../middleware/auth');
const { getReferral, applyReferralCode, adminGetTopReferrers } = require('../controllers/referralController');

router.get('/', protect, getReferral);
router.post('/apply', protect, applyReferralCode);
router.get('/admin/top-referrers', protect, adminOnly, adminGetTopReferrers);

module.exports = router;
