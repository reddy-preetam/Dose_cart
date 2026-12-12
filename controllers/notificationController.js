// ─── notificationController.js ───────────────────────────────────────────────
// Express controllers for WhatsApp notification and Voice Call endpoints.
// Mounted at /api/notifications by notificationRoutes.js
// ────────────────────────────────────────────────────────────────────────────
require('dotenv').config();
const { sendWhatsAppMessage, makeVoiceCall } = require('../utils/twilioService');

// ── POST /api/notifications/send-whatsapp ────────────────────────────────────
exports.sendWhatsAppNotification = async (req, res) => {
  const { phone, trackingId, customerName, totalAmount, estimatedDelivery, medicines } = req.body;

  if (!phone || !trackingId) {
    return res.status(400).json({ success: false, message: 'phone and trackingId are required' });
  }

  const name     = customerName    || 'Valued Customer';
  const amount   = totalAmount     ? `₹${totalAmount}` : 'Paid';
  const delivery = estimatedDelivery || 'In 20-30 Minutes';
  const meds     = medicines       || 'Healthcare Essentials';

  const messageBody =
    `🏥 *DoseCart Pharmacy* 💊\n\n` +
    `✅ *Order Confirmed!*\n\n` +
    `Hi ${name},\n` +
    `Your payment of *${amount}* was processed and your healthcare essentials are being prepared.\n\n` +
    `🆔 *Order ID:* ${String(trackingId).slice(0, 12).toUpperCase()}\n` +
    `📦 *Items:* ${meds}\n` +
    `🚚 *Estimated Delivery:* ${delivery}\n\n` +
    `Track your order:\n` +
    `👉 https://dosecart.com/track/${trackingId}\n\n` +
    `_Thank you for trusting DoseCart for your health needs!_ 💙`;

  // Respond immediately so API doesn't time out
  res.json({ success: true, message: 'WhatsApp notification queued' });

  // Send in background
  (async () => {
    const result = await sendWhatsAppMessage(phone, messageBody);
    if (!result.success) {
      console.error(`❌ [NOTIFICATION] WhatsApp failed for order ${trackingId}: ${result.error}`);
    }
  })();
};

// ── POST /api/notifications/make-call ────────────────────────────────────────
exports.makeVoiceCallHandler = async (req, res) => {
  const { phone, trackingId } = req.body;

  if (!phone) {
    return res.status(400).json({ success: false, message: 'phone is required' });
  }

  // Respond immediately so API doesn't time out
  res.json({ success: true, message: 'Voice call queued' });

  (async () => {
    const result = await makeVoiceCall(phone);
    if (!result.success) {
      console.error(`❌ [NOTIFICATION] Voice call failed for order ${trackingId}: ${result.error}`);
    }
  })();
};

// Legacy alias used by older routes
exports.makeVoiceCall = exports.makeVoiceCallHandler;
