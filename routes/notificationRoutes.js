const express = require('express');
const router = express.Router();
const { sendWhatsAppNotification, makeVoiceCallHandler } = require('../controllers/notificationController');

// POST /api/notifications/send-whatsapp
router.post('/send-whatsapp', sendWhatsAppNotification);

// POST /api/notifications/make-call
router.post('/make-call', makeVoiceCallHandler);

module.exports = router;
