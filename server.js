// ─── LOAD ENV FIRST ─────────────────────────────────────────────────────────
require('dotenv').config();

const express = require('express');
const cors    = require('cors');
const { sendWhatsAppMessage, sendSMS, makeVoiceCall } = require('./utils/twilioService');

const app = express();

// ─── MIDDLEWARE ──────────────────────────────────────────────────────────────
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ─── LOG TWILIO CONFIG ON STARTUP ────────────────────────────────────────────
console.log('\n🔑 [TWILIO CONFIG]');
console.log('  Account SID  :', process.env.TWILIO_ACCOUNT_SID || '❌ MISSING');
console.log('  Auth Token   :', process.env.TWILIO_AUTH_TOKEN ? '✅ Set' : '❌ MISSING');
console.log('  Phone Number :', process.env.TWILIO_PHONE_NUMBER || '❌ MISSING');
console.log('  WhatsApp No. :', process.env.TWILIO_WHATSAPP_NUMBER || '❌ MISSING');
console.log('  Recipient    :', process.env.RECIPIENT_NUMBER || 'Not set');
console.log('');

// ─── MOUNT API ROUTES ────────────────────────────────────────────────────────
app.use('/api/admin',          require('./routes/admin'));
app.use('/api/auth',           require('./routes/auth'));
app.use('/api/payment',        require('./routes/payment'));
app.use('/api/products',       require('./routes/products'));
app.use('/api/whatsapp',       require('./routes/whatsappRoutes'));
app.use('/api/orders',         require('./routes/orders'));
app.use('/api/wallet',         require('./routes/wallet'));
app.use('/api/referral',       require('./routes/referral'));
app.use('/api/membership',     require('./routes/membership'));
app.use('/api/rewards',        require('./routes/rewards'));
app.use('/api/notifications',  require('./routes/notificationRoutes'));
app.use('/api/cancellations',  require('./routes/cancellations'));
app.use('/api/returns',        require('./routes/returns'));

// ─── TWIML WEBHOOK ───────────────────────────────────────────────────────────
app.all('/voice-order-confirmation', (req, res) => {
  const twiml = `<?xml version="1.0" encoding="UTF-8"?>` +
    `<Response><Say voice="Polly.Aditi" language="hi-IN">` +
    `Namaste. DoseCart se aapka order safaltapoorvak confirm ho gaya hai. ` +
    `Aapka order jald hi process kiya jayega aur aapke pate par deliver kar diya jayega. ` +
    `DoseCart par vishwas karne ke liye dhanyavaad. Aapka din shubh ho.` +
    `</Say></Response>`;
  res.set('Content-Type', 'text/xml');
  res.send(twiml);
});

// ─── STATUS WEBHOOKS ─────────────────────────────────────────────────────────
app.post('/sms-status', (req, res) => {
  console.log(`📱 [SMS STATUS] ${req.body.MessageStatus} → ${req.body.To}`);
  res.sendStatus(200);
});

app.post('/call-status', (req, res) => {
  console.log(`📞 [CALL STATUS] ${req.body.CallStatus} → ${req.body.To}`);
  res.sendStatus(200);
});

// ════════════════════════════════════════════════════════════════════════════
// ─── SEND SMS — POST /api/send-sms ──────────────────────────────────────────
// ════════════════════════════════════════════════════════════════════════════
app.post('/api/send-sms', async (req, res) => {
  const { phone, trackingId, customerName } = req.body;
  if (!phone || !trackingId) {
    return res.status(400).json({ success: false, error: 'phone and trackingId are required' });
  }
  const name    = customerName || 'Customer';
  const shortId = String(trackingId).slice(0, 8).toUpperCase();
  const body    = `DoseCart: Hi ${name}, your order #${shortId} is confirmed! Track: https://dosecart.com/track/${trackingId}`;

  res.json({ success: true, message: 'SMS queued in background' });
  (async () => { await sendSMS(phone, body); })();
});

// ─── BROWSER TEST — GET /api/send-sms?to=+91XXXXXXXXXX ──────────────────────
app.get('/api/send-sms', async (req, res) => {
  const toParam = req.query.to || process.env.RECIPIENT_NUMBER;
  if (!toParam) return res.status(400).json({ success: false, error: 'Provide ?to=+91XXXXXXXXXX' });
  const result = await sendSMS(toParam, 'DoseCart test SMS ✅ — Order confirmed successfully!');
  res.json(result);
});

// ════════════════════════════════════════════════════════════════════════════
// ─── MAKE CALL — POST /api/make-call ────────────────────────────────────────
// ════════════════════════════════════════════════════════════════════════════
app.post('/api/make-call', async (req, res) => {
  const { phone } = req.body;
  if (!phone) return res.status(400).json({ success: false, error: 'phone is required' });
  res.json({ success: true, message: 'Voice call queued in background' });
  (async () => { await makeVoiceCall(phone); })();
});

// ─── BROWSER TEST — GET /api/make-call?to=+91XXXXXXXXXX ─────────────────────
app.get('/api/make-call', async (req, res) => {
  const toParam = req.query.to || process.env.RECIPIENT_NUMBER || '+918310499105';
  const result  = await makeVoiceCall(toParam);
  res.json(result);
});

// ════════════════════════════════════════════════════════════════════════════
// ─── SEND WHATSAPP — POST /api/send-whatsapp ────────────────────────────────
// ════════════════════════════════════════════════════════════════════════════
app.post('/api/send-whatsapp', async (req, res) => {
  const { phone, trackingId, customerName, totalAmount, estimatedDelivery, medicines } = req.body;
  if (!phone || !trackingId) {
    return res.status(400).json({ success: false, error: 'phone and trackingId are required' });
  }

  const name     = customerName    || 'Customer';
  const amount   = totalAmount     ? `₹${totalAmount}` : 'Paid';
  const delivery = estimatedDelivery || 'In 20-30 Minutes';
  const meds     = medicines       || 'Healthcare Essentials';

  const msgBody =
    `🏥 *DoseCart Pharmacy* 💊\n\n` +
    `✅ *Order Confirmed Successfully!*\n\n` +
    `Hi ${name},\n` +
    `Your payment of *${amount}* was processed and your healthcare essentials are being prepared.\n\n` +
    `🆔 *Order ID:* ${String(trackingId).slice(0, 12).toUpperCase()}\n` +
    `📦 *Items:* ${meds}\n` +
    `🚚 *Estimated Delivery:* ${delivery}\n\n` +
    `*Track your order live here:*\n` +
    `👉 https://dosecart.com/track/${trackingId}\n\n` +
    `_Thank you for trusting DoseCart for your health needs!_`;

  res.json({ success: true, message: 'WhatsApp notification queued in background' });
  (async () => { await sendWhatsAppMessage(phone, msgBody); })();
});

// ─── BROWSER TEST — GET /api/send-whatsapp?to=+91XXXXXXXXXX ─────────────────
app.get('/api/send-whatsapp', async (req, res) => {
  let toParam = req.query.to || process.env.RECIPIENT_NUMBER || '+918310499105';
  // URL-decode '+' which browsers encode as a space
  toParam = toParam.trim().replace(/^\s+/, '');
  if (!toParam.startsWith('+') && !toParam.startsWith('whatsapp:')) {
    toParam = `+${toParam}`;
  }
  const result = await sendWhatsAppMessage(toParam, 'Namaste! Aapka DoseCart order successfully confirm ho gaya hai. ✅');
  res.json(result);
});

// ─── HEALTH CHECK ────────────────────────────────────────────────────────────
app.get('/', (req, res) =>
  res.json({
    status: 'online',
    message: '🚀 DoseCart Backend Live',
    routes: [
      'POST /api/send-sms',
      'GET  /api/send-sms?to=+91XXXXXXXXXX',
      'POST /api/make-call',
      'GET  /api/make-call?to=+91XXXXXXXXXX',
      'POST /api/send-whatsapp',
      'GET  /api/send-whatsapp?to=+91XXXXXXXXXX',
    ],
    twilio: {
      account_sid: process.env.TWILIO_ACCOUNT_SID ? '✅ Set' : '❌ Missing',
      phone_number: process.env.TWILIO_PHONE_NUMBER || '❌ Missing',
      whatsapp_number: process.env.TWILIO_WHATSAPP_NUMBER || '❌ Missing',
    }
  })
);

// ─── START SERVER ────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 5000;
app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server running on port ${PORT}`);
  console.log(`\n🚀 DoseCart Backend running on http://0.0.0.0:${PORT}`);
  console.log('📋 Routes ready:');
  console.log('   GET  /api/send-sms?to=+91XXXXXXXXXX');
  console.log('   GET  /api/make-call?to=+91XXXXXXXXXX');
  console.log('   GET  /api/send-whatsapp?to=+91XXXXXXXXXX');
  console.log('   POST /api/send-sms | /api/make-call | /api/send-whatsapp');
  console.log('🎙️  Voice: Inline Hindi TwiML — works on localhost without public URL\n');
});
