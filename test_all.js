require('dotenv').config();
const twilio = require('twilio');

const accountSid = process.env.TWILIO_ACCOUNT_SID;
const authToken = process.env.TWILIO_AUTH_TOKEN;
const twilioPhoneNumber = process.env.TWILIO_PHONE_NUMBER;
const whatsappNumber = process.env.TWILIO_WHATSAPP_NUMBER || 'whatsapp:+14155238886';

console.log("Configuration Loaded:");
console.log("Account SID:", accountSid);
console.log("Auth Token length:", authToken ? authToken.length : 0);
console.log("Twilio Phone Number:", twilioPhoneNumber);
console.log("WhatsApp Number:", whatsappNumber);

const client = twilio(accountSid, authToken);

const targetPhone = '+918310499105'; // Target number for testing

const HINDI_TWIML =
  '<Response><Say voice="Polly.Aditi" language="hi-IN">' +
  'Namaste. Aapka order safalta poorvak confirm ho gaya hai. ' +
  'DoseCart se order karne ke liye dhanyavaad.' +
  '</Say></Response>';

async function runTests() {
  console.log("\n--- TEST 1: Sending WhatsApp Message ---");
  try {
    const wa = await client.messages.create({
      body: "DoseCart WhatsApp Connection Test ✅",
      from: whatsappNumber,
      to: `whatsapp:${targetPhone}`
    });
    console.log("✅ WhatsApp Successful! SID:", wa.sid);
  } catch (err) {
    console.error("❌ WhatsApp Failed:", err.message);
  }

  console.log("\n--- TEST 2: Sending SMS ---");
  try {
    const sms = await client.messages.create({
      body: "DoseCart SMS Connection Test 💊",
      from: twilioPhoneNumber,
      to: targetPhone
    });
    console.log("✅ SMS Successful! SID:", sms.sid);
  } catch (err) {
    console.error("❌ SMS Failed:", err.message);
  }

  console.log("\n--- TEST 3: Initiating Voice Call ---");
  try {
    const call = await client.calls.create({
      twiml: HINDI_TWIML,
      from: twilioPhoneNumber,
      to: targetPhone
    });
    console.log("✅ Voice Call Successful! SID:", call.sid);
  } catch (err) {
    console.error("❌ Voice Call Failed:", err.message);
  }
}

runTests();
