const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');

// GET /api/auth/profile — verify session and return profile data
router.get('/profile', protect, async (req, res) => {
  res.json({
    success: true,
    message: 'Profile fetched successfully',
    data: req.user
  });
});

module.exports = router;
