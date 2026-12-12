require('dotenv').config();
const { sendSMS, makeVoiceCall } = require('./utils/twilioService');

const test = async () => {
  const phone = '+918310499105';

  console.log('Testing sendSMS...');
  const smsResult = await sendSMS(phone, 'DoseCart: Your SMS notification verification is working! ✅');
  console.log('SMS Result:', smsResult);

  console.log('Testing makeVoiceCall...');
  const callResult = await makeVoiceCall(phone);
  console.log('Call Result:', callResult);
};

test();
