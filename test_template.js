require('dotenv').config();
const twilio = require('twilio');

const accountSid = process.env.TWILIO_ACCOUNT_SID;
const authToken = process.env.TWILIO_AUTH_TOKEN;
const whatsappNumber = process.env.TWILIO_WHATSAPP_NUMBER || 'whatsapp:+14155238886';
const targetPhone = 'whatsapp:+918310499105';

const client = twilio(accountSid, authToken);

// Exact pre-approved Twilio Sandbox template matching:
// "Your {{1}} order of {{2}} has shipped and should be delivered on {{3}}. Details: {{4}}"
const templateMessage = `Your DoseCart order of Paracetamol & Vitamins has shipped and should be delivered on In 20-30 Minutes. Details: https://dosecart.com/track/test-id`;

async function testTemplate() {
  console.log("📤 Attempting to send pre-approved template message...");
  try {
    const res = await client.messages.create({
      body: templateMessage,
      from: whatsappNumber,
      to: targetPhone
    });
    console.log("✅ SUCCESS! Message SID:", res.sid);
    console.log("Status:", res.status);
  } catch (err) {
    console.error("❌ FAILED:", err.message);
  }
}

testTemplate();
