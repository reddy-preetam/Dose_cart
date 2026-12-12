const express = require('express');
const router = express.Router();
const { sendTestMessage, sendManualNotification } = require('../controllers/whatsappController');

// Test route
router.post('/test', sendTestMessage);

// Manual notification route
router.post('/send', sendManualNotification);

module.exports = router;
