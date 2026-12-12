const express = require('express');
const router = express.Router();
const { protect, adminOnly } = require('../middleware/auth');
const {
  getMembership, createMembershipOrder, verifyMembershipPayment, adminMembershipStats,
} = require('../controllers/membershipController');

router.get('/', protect, getMembership);
router.post('/subscribe', protect, createMembershipOrder);
router.post('/verify', protect, verifyMembershipPayment);
router.get('/admin/stats', protect, adminOnly, adminMembershipStats);

module.exports = router;
