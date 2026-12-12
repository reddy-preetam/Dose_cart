const express = require('express');
const router = express.Router();
const { protect, adminOnly } = require('../middleware/auth');
const {
  getStats,
  getAllUsers,
  updateUserStatus,
  getAllCategories,
  createCategory,
  deleteCategory,
  getAllReviews,
  updateReviewStatus,
  getInventory,
  updateStock,
  getAllPayments,
  getTwilioLogs,
  retryTwilioLog,
  getDeliveryBoys,
  assignDeliveryBoy,
  updateDeliveryBoy
} = require('../controllers/adminController');

// All admin routes require auth + admin role
router.use(protect, adminOnly);

// Stats
router.get('/stats', getStats);

// Users
router.get('/users', getAllUsers);
router.put('/users/:id', updateUserStatus);

// Categories
router.get('/categories', getAllCategories);
router.post('/categories', createCategory);
router.delete('/categories/:id', deleteCategory);

// Reviews
router.get('/reviews', getAllReviews);
router.put('/reviews/:id', updateReviewStatus);

// Inventory
router.get('/inventory', getInventory);
router.put('/inventory/:id', updateStock);

// Payments
router.get('/payments', getAllPayments);

// Twilio Logs
router.get('/twilio-logs', getTwilioLogs);
router.post('/twilio-logs/:id/retry', retryTwilioLog);

// Delivery Boys (Riders)
router.get('/delivery-boys', getDeliveryBoys);
router.put('/delivery-boys/:id', updateDeliveryBoy);
router.post('/orders/:orderId/assign-rider', assignDeliveryBoy);

module.exports = router;
