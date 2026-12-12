require('dotenv').config();
const { sendWhatsAppMessage } = require('./utils/twilioService');

const test = async () => {
  const phone = '+918310499105';
  
  const body =
    `🏥 *DoseCart Pharmacy* 💊\n\n` +
    `✅ *Order Confirmed Successfully!*\n\n` +
    `Hi pretam reddy,\n` +
    `Your payment of *₹945.00* was processed and your healthcare essentials are being prepared.\n\n` +
    `🆔 *Order ID:* 01F33C47-6D0\n` +
    `📦 *Items:* Accu-Chek Active Strips\n` +
    `🚚 *Estimated Delivery:* 2026-06-23\n\n` +
    `*Track your order live here:*\n` +
    `👉 https://dosecart.com/track/01f33c47-6d06-4559-abb0-fe390e74804c\n\n` +
    `_Thank you for trusting DoseCart for your health needs!_`;

  console.log('Sending user request message...');
  const result = await sendWhatsAppMessage(phone, body);
  console.log('Result:', result);
};

test();
