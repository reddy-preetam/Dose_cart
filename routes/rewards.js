const express = require('express');
const router = express.Router();
const { protect, adminOnly } = require('../middleware/auth');
const {
  getAchievements, getCampaigns, getRewardHistory,
  adminCreateCashbackCampaign, adminToggleCampaign, adminCreateCoinCampaign, adminRewardsAnalytics,
} = require('../controllers/rewardsController');

router.get('/achievements', protect, getAchievements);
router.get('/campaigns', getCampaigns);
router.get('/history', protect, getRewardHistory);

// Admin routes
router.post('/admin/cashback-campaign', protect, adminOnly, adminCreateCashbackCampaign);
router.post('/admin/coin-campaign', protect, adminOnly, adminCreateCoinCampaign);
router.patch('/admin/campaign/:id', protect, adminOnly, adminToggleCampaign);
router.get('/admin/analytics', protect, adminOnly, adminRewardsAnalytics);

module.exports = router;
