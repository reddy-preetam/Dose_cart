require('dotenv').config();
const twilio = require('twilio');

const client = twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);

async function checkStatus() {
  console.log("Checking WhatsApp status...");
  try {
    const waMessage = await client.messages('SM3d4b2c43064fdc9c88c7c6bab00c6e2c').fetch();
    console.log(`WhatsApp Status: ${waMessage.status}`);
    console.log(`Error Code: ${waMessage.errorCode}`);
    console.log(`Error Message: ${waMessage.errorMessage}`);
  } catch (e) {
    console.error(`Failed to fetch WhatsApp status: ${e.message}`);
  }

  console.log("\nChecking Call status...");
  try {
    const call = await client.calls('CA794b091850dcf80f3bf042d48019d48d').fetch();
    console.log(`Call Status: ${call.status}`);
    console.log(`Duration: ${call.duration}s`);
  } catch (e) {
    console.error(`Failed to fetch Call status: ${e.message}`);
  }
  
  console.log("\nChecking SMS status...");
  try {
    const sms = await client.messages('SM05b97e1d2d27247168eb27a85aad6bd8').fetch();
    console.log(`SMS Status: ${sms.status}`);
    console.log(`Error Code: ${sms.errorCode}`);
    console.log(`Error Message: ${sms.errorMessage}`);
  } catch (e) {
    console.error(`Failed to fetch SMS status: ${e.message}`);
  }
}

checkStatus();
