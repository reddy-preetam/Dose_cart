const axios = require('axios');

const testApi = async () => {
  try {
    console.log('Testing WhatsApp API route...');
    const response = await axios.post('http://localhost:5000/api/whatsapp/test', {
      to: 'whatsapp:+918310499105',
      message: 'DoseCart WhatsApp connection verified via API! ✅'
    });
    console.log('Response:', response.data);
  } catch (error) {
    console.error('API Test Failed:', error.response ? error.response.data : error.message);
  }
};

testApi();
