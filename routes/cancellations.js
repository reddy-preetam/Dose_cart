const express = require('express');
const router = express.Router();
const { protect, adminOnly } = require('../middleware/auth');
const {
  createCancellation,
  getAllCancellations,
  getMyCancellations,
  getCancellationById
} = require('../controllers/cancellationController');

// User routes
router.post('/', protect, createCancellation);
router.get('/my', protect, getMyCancellations);
router.get('/:id', protect, getCancellationById);

// Admin routes
router.get('/', protect, adminOnly, getAllCancellations);

module.exports = router;
