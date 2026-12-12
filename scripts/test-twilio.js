require('dotenv').config({ path: '../.env' });
const twilio = require('twilio');

const accountSid = process.env.TWILIO_ACCOUNT_SID;
const authToken = process.env.TWILIO_AUTH_TOKEN;
const phoneNumber = process.env.TWILIO_PHONE_NUMBER;
const whatsappNumber = process.env.TWILIO_WHATSAPP_NUMBER || 'whatsapp:+14155238886';

// The user should provide a test number via command line args, otherwise we use a fallback
const testNumber = process.argv[2] || '+918310499105'; 

if (!accountSid || !authToken) {
  console.error('❌ Missing Twilio Credentials in .env');
  process.exit(1);
}

const client = twilio(accountSid, authToken);

async function runTests() {
  console.log(`🚀 Starting Twilio Tests targeting ${testNumber}\n`);

  try {
    // 1. Test SMS
    console.log('⏳ Testing SMS API...');
    const sms = await client.messages.create({
      body: 'Twilio new account connected successfully',
      from: phoneNumber,
      to: testNumber
    });
    console.log(`✅ SMS Sent successfully! SID: ${sms.sid}\n`);
  } catch (error) {
    console.error(`❌ SMS Test Failed: ${error.message}\n`);
  }

  try {
    // 2. Test WhatsApp
    console.log('⏳ Testing WhatsApp API...');
    const formattedWhatsappTo = testNumber.startsWith('whatsapp:') ? testNumber : `whatsapp:${testNumber}`;
    const wa = await client.messages.create({
      body: 'Twilio new account connected successfully via WhatsApp',
      from: whatsappNumber,
      to: formattedWhatsappTo
    });
    console.log(`✅ WhatsApp Sent successfully! SID: ${wa.sid}\n`);
  } catch (error) {
    console.error(`❌ WhatsApp Test Failed: ${error.message}\n`);
  }

  try {
    // 3. Test Voice Call
    const call = await client.calls.create({
      twiml: `<Response><Say voice="alice" language="hi-IN">Namaste. Aapka DoseCart order safalta poorvak confirm ho gaya hai.</Say></Response>`,
      to: testNumber,
      from: phoneNumber
    });
    console.log(`✅ Voice Call initiated successfully! SID: ${call.sid}\n`);
  } catch (error) {
    console.error(`❌ Voice Call Test Failed: ${error.message}\n`);
  }

  console.log('🎉 All requested tests completed.');
}

runTests();
