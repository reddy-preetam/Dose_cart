const formatForSandboxTemplate = (body) => {
  if (typeof body !== 'string') return body;

  // 1. Check if the body already matches the template structure
  if (
    body.startsWith('Your ') &&
    body.includes(' order of ') &&
    body.includes(' has shipped and should be delivered on ') &&
    body.includes('. Details: ')
  ) {
    return body;
  }

  // 2. Check if this is an OTP / verification code message
  const otpMatch = body.match(/(?:code|OTP|verification|pin|password)\s*(?:is|:|:-)\s*([A-Za-z0-9]+)/i);
  if (otpMatch) {
    return `Your DoseCart code is ${otpMatch[1]}`;
  }

  // 3. Otherwise, parse details line-by-line
  let orderId = '';
  let amount = '';
  let status = '';
  let delivery = '';
  let detailsUrl = '';

  // Extract all URLs
  const urlMatch = body.match(/https?:\/\/[^\s]+/i);
  if (urlMatch) {
    detailsUrl = urlMatch[0].trim();
  }

  const lines = body.split('\n');
  for (const line of lines) {
    const cleanLine = line.replace(/[*_`🆔📦🚚👉]/g, '').trim();

    // Check for Order ID
    if (/order\s+id/i.test(cleanLine)) {
      const match = cleanLine.match(/order\s+id\s*:\s*([a-z0-9-]+)/i);
      if (match) orderId = match[1].trim().toUpperCase();
    } else if (cleanLine.startsWith('#') && cleanLine.length > 1 && cleanLine.length < 20) {
      orderId = cleanLine.substring(1).trim().toUpperCase();
    } else if (/order\s+#/i.test(cleanLine)) {
      const match = cleanLine.match(/order\s+#\s*([a-z0-9-]+)/i);
      if (match) orderId = match[1].trim().toUpperCase();
    }

    // Check for Payment / Amount (extract only the amount value: digits, decimals, currency symbols)
    if (/payment\s+of/i.test(cleanLine)) {
      const match = cleanLine.match(/payment\s+of\s*([₹$A-Za-z0-9.,]+)/i);
      if (match) amount = match[1].trim();
    } else if (/amount/i.test(cleanLine)) {
      const match = cleanLine.match(/amount\s*:\s*([₹$A-Za-z0-9.,]+)/i);
      if (match) amount = match[1].trim();
    }

    // Check for Status
    if (/status\s+updated\s+to/i.test(cleanLine)) {
      const match = cleanLine.match(/status\s+updated\s+to\s*["']?([^"'\n\r]+)["']?/i);
      if (match) status = match[1].trim();
    } else if (/status/i.test(cleanLine)) {
      const match = cleanLine.match(/status\s*:\s*([^,\n\r]+)/i);
      if (match) status = match[1].trim();
    }

    // Check for Delivery
    if (/estimated\s+delivery/i.test(cleanLine)) {
      const match = cleanLine.match(/estimated\s+delivery\s*:\s*([^\n\r]+)/i);
      if (match) delivery = match[1].trim();
    } else if (/delivery/i.test(cleanLine)) {
      const match = cleanLine.match(/delivery\s*:\s*([^\n\r]+)/i);
      if (match) delivery = match[1].trim();
    }
  }

  // Fallbacks if not found by line-by-line parsing
  if (!orderId) {
    const hashMatch = body.match(/#([a-z0-9-]{6,15})/i);
    if (hashMatch) {
      orderId = hashMatch[1].toUpperCase();
    } else {
      orderId = 'Order';
    }
  }

  if (orderId && !orderId.startsWith('#') && orderId !== 'Order') {
    orderId = `#${orderId}`;
  }

  if (!delivery) {
    delivery = '3-5 Business Days';
  }

  if (!detailsUrl) {
    detailsUrl = 'https://dosecart.com/track';
  }

  // Ensure amount has currency symbol prefix
  if (amount && !amount.startsWith('₹') && !amount.toLowerCase().includes('rs') && !amount.startsWith('$')) {
    amount = `₹${amount}`;
  }

  // Build details section
  let detailsText = orderId;
  if (status && amount) {
    detailsText = `${orderId} (Status: ${status}, Amount: ${amount})`;
  } else if (status) {
    detailsText = `${orderId} (Status: ${status})`;
  } else if (amount) {
    detailsText = `${orderId} (Amount: ${amount})`;
  }

  return `Your DoseCart order of ${detailsText} has shipped and should be delivered on ${delivery}. Details: ${detailsUrl}`;
};

// Test 1: checkout message
const msgBody1 =
  `🏥 *DoseCart Pharmacy* 💊\n\n` +
  `✅ *Order Confirmed Successfully!*\n\n` +
  `Hi John Doe,\n` +
  `Your payment of *₹1299.00* was processed and your healthcare essentials are being prepared.\n\n` +
  `🆔 *Order ID:* 99058D75-506\n` +
  `📦 *Items:* Paracetamol\n` +
  `🚚 *Estimated Delivery:* 3-5 Business Days\n\n` +
  `*Track your order live here:*\n` +
  `👉 https://dosecart.com/track/99058d75-5068-485a-9ab1-ba4122ebe9ce\n\n` +
  `_Thank you for trusting DoseCart for your health needs!_`;

// Test 2: status update message
const msgBody2 = `DoseCart: Your order #99058D75 status updated to "Delivered". Track at DoseCart.`;

// Test 3: OTP message
const msgBody3 = `Your verification code is 482910`;

console.log("Test 1 Result:\n", formatForSandboxTemplate(msgBody1));
console.log("\nTest 2 Result:\n", formatForSandboxTemplate(msgBody2));
console.log("\nTest 3 Result:\n", formatForSandboxTemplate(msgBody3));
