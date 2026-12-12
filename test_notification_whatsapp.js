require('dotenv').config();
const { sendWhatsApp, sendWhatsAppTrackingUpdate } = require('./utils/notificationService');

const test = async () => {
  const phone = '+918310499105';
  const customerName = 'Valued Customer';
  const orderId = '99058D75';
  const amount = '1299.00';
  const trackingLink = 'https://dosecart.com/track/99058d75-5068-485a-9ab1-ba4122ebe9ce';

  console.log('Testing sendWhatsApp...');
  const success1 = await sendWhatsApp(customerName, orderId, amount, phone, trackingLink);
  console.log('sendWhatsApp result:', success1);

  console.log('Testing sendWhatsAppTrackingUpdate...');
  const success2 = await sendWhatsAppTrackingUpdate(customerName, orderId, 'Confirmed', 'Processing Center', '3-5 Business Days', phone, trackingLink);
  console.log('sendWhatsAppTrackingUpdate result:', success2);
};

test();
