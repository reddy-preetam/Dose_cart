require('dotenv').config();
const { sendWhatsAppMessage } = require('./utils/twilioService');

const testMessage = async () => {
  const to = 'whatsapp:+918310499105';
  const message = 'DoseCart WhatsApp connected successfully ✅';
  
  console.log('Sending test message...');
  const result = await sendWhatsAppMessage(to, message);
  
  if (result.success) {
    console.log('SUCCESS: Test message sent!');
  } else {
    console.log('FAILED: ' + result.error);
  }
};

testMessage();
