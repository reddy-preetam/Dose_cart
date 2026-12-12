const express = require('express');
const router = express.Router();
const { protect, adminOnly } = require('../middleware/auth');
const {
  getWallet, getTransactions, creditWallet, useWalletAtCheckout,
  adminGetAllTransactions, adminCreditCoins, processRewards
} = require('../controllers/walletController');

router.get('/', protect, getWallet);
router.get('/transactions', protect, getTransactions);
router.post('/credit', protect, creditWallet);
router.post('/use', protect, useWalletAtCheckout);
router.post('/process-rewards', protect, processRewards);

// Admin routes
router.get('/admin/transactions', protect, adminOnly, adminGetAllTransactions);
router.post('/admin/credit-coins', protect, adminOnly, adminCreditCoins);
router.post('/admin/credit-wallet', protect, adminOnly, creditWallet);

module.exports = router;
