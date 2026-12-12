const axios = require('axios');

const testApi = async () => {
  try {
    console.log('Testing TOP-LEVEL /api/send-whatsapp route...');
    const response = await axios.post('http://localhost:5000/api/send-whatsapp', {
      customerName: 'Debugging User',
      orderId: 'DEBUG999',
      amount: '500.00',
      phone: '8310499105',
      trackingLink: 'https://dosecart.com/track/DEBUG999'
    });
    console.log('Response:', response.data);
  } catch (error) {
    console.error('API Test Failed:', error.response ? error.response.data : error.message);
  }
};

testApi();
