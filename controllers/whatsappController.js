const { sendWhatsAppMessage } = require('../utils/twilioService');

/**
 * @desc    Send a test WhatsApp message
 * @route   POST /api/whatsapp/test
 * @access  Public (for testing, should be protected in production)
 */
exports.sendTestMessage = async (req, res) => {
  try {
    const { to, message } = req.body;
    
    const targetTo = to || 'whatsapp:+918310499105';
    const body = message || "DoseCart WhatsApp connected successfully ✅";

    const result = await sendWhatsAppMessage(targetTo, body);

    if (result.success) {
      res.status(200).json({
        success: true,
        message: 'Test WhatsApp message sent successfully',
        sid: result.sid
      });
    } else {
      res.status(500).json({
        success: false,
        message: 'Failed to send WhatsApp message',
        error: result.error
      });
    }
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error while sending WhatsApp message',
      error: error.message
    });
  }
};

/**
 * @desc    Send manual WhatsApp notification
 * @route   POST /api/whatsapp/send
 * @access  Admin
 */
exports.sendManualNotification = async (req, res) => {
  try {
    const { phone, name, orderId, amount, trackingLink } = req.body;

    if (!phone || !name || !orderId) {
      return res.status(400).json({
        success: false,
        message: 'Please provide phone, name, and orderId'
      });
    }

    const message = `Hello ${name}! 💊\n\nYour DoseCart order #${orderId.slice(0, 8).toUpperCase()} has been placed successfully!\n\n💰 Amount: ₹${amount}\n\n🚚 You can track your order here: ${trackingLink || 'https://dosecart.com/track'}\n\nThank you for choosing DoseCart! 💚`;

    const result = await sendWhatsAppMessage(phone, message);

    if (result.success) {
      res.status(200).json({
        success: true,
        message: 'WhatsApp notification sent successfully',
        sid: result.sid
      });
    } else {
      res.status(500).json({
        success: false,
        message: 'Failed to send WhatsApp notification',
        error: result.error
      });
    }
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error while sending WhatsApp notification',
      error: error.message
    });
  }
};
