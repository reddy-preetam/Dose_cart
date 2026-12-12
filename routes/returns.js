const express = require('express');
const router = express.Router();
const { protect, adminOnly } = require('../middleware/auth');
const {
  createReturn,
  getAllReturns,
  getMyReturns,
  getReturnById,
  updateReturnStatus,
  getReturnByOrderId
} = require('../controllers/returnController');

// User routes
router.post('/', protect, createReturn);
router.get('/my', protect, getMyReturns);
router.get('/order/:orderId', protect, getReturnByOrderId);
router.get('/:id', protect, getReturnById);

// Admin routes
router.get('/', protect, adminOnly, getAllReturns);
router.put('/:id/status', protect, adminOnly, updateReturnStatus);

module.exports = router;
