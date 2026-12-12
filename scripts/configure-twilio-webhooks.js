require('dotenv').config({ path: '../.env' });
const twilio = require('twilio');

const accountSid = process.env.TWILIO_ACCOUNT_SID;
const authToken = process.env.TWILIO_AUTH_TOKEN;
const phoneNumber = process.env.TWILIO_PHONE_NUMBER;

const client = twilio(accountSid, authToken);

async function configureWebhooks() {
  try {
    console.log(`🔍 Searching for Twilio Phone Number: ${phoneNumber}`);
    
    // Find the SID for the configured phone number
    const numbers = await client.incomingPhoneNumbers.list({ phoneNumber });
    
    if (numbers.length === 0) {
      console.error(`❌ Could not find phone number ${phoneNumber} in this Twilio account.`);
      return;
    }

    const numberSid = numbers[0].sid;
    console.log(`✅ Found Phone Number SID: ${numberSid}`);

    const publicUrl = process.env.PUBLIC_BACKEND_URL;
    if (!publicUrl || publicUrl.includes("localhost")) {
      console.warn("⚠️ PUBLIC_BACKEND_URL is not set or is localhost. Webhooks cannot be configured with localhost.");
      return;
    }

    // Update the webhooks
    console.log('⏳ Updating Webhooks...');
    await client.incomingPhoneNumbers(numberSid).update({
      voiceUrl: `${publicUrl}/voice-order-confirmation`,
      voiceMethod: 'POST',
      smsUrl: `${publicUrl}/sms-status`,
      smsMethod: 'POST'
    });

    console.log('✅ Successfully configured Voice and Messaging Webhooks!');
  } catch (error) {
    console.error('❌ Failed to configure webhooks:', error.message);
  }
}

configureWebhooks();
