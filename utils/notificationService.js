const nodemailer = require('nodemailer');
const axios = require('axios');

/**
 * Create reusable email transporter
 */
const getTransporter = () => {
  return nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS,
    },
  });
};

/**
 * Send basic Email Notification
 */
const sendEmail = async (to, subject, html) => {
  try {
    if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
      console.log('⚠️ Email credentials missing, skipping email.');
      return false;
    }
    const transporter = getTransporter();
    const mailOptions = {
      from: `"DoseCart" <${process.env.EMAIL_USER}>`,
      to,
      subject,
      html,
    };
    await transporter.sendMail(mailOptions);
    console.log(`📧 Email sent to ${to}`);
    return true;
  } catch (error) {
    console.error('❌ Email Error:', error.message);
    return false;
  }
};

/**
 * Send beautiful HTML order confirmation email
 * @param {string} to - Recipient email
 * @param {object} order - Order object with items
 */
const sendOrderConfirmationEmail = async (to, order) => {
  try {
    if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
      console.log('⚠️ Email credentials missing, skipping order confirmation email.');
      return false;
    }

    const shortId = (order.id || '').slice(0, 8).toUpperCase();
    const orderDate = new Date(order.created_at || Date.now()).toLocaleDateString('en-IN', {
      year: 'numeric', month: 'long', day: 'numeric'
    });

    // Build items table rows
    const itemRows = (order.order_items || order.items || []).map(item => {
      const name = item.products?.name || item.product_name || item.name || 'Product';
      const qty = item.quantity || 1;
      const price = item.price || item.price_at_purchase || 0;
      return `
        <tr>
          <td style="padding:12px 16px;border-bottom:1px solid #f1f5f9;font-size:14px;color:#334155">${name}</td>
          <td style="padding:12px 16px;border-bottom:1px solid #f1f5f9;text-align:center;font-size:14px;color:#334155">${qty}</td>
          <td style="padding:12px 16px;border-bottom:1px solid #f1f5f9;text-align:right;font-size:14px;font-weight:600;color:#0f172a">₹${(price * qty).toFixed(2)}</td>
        </tr>`;
    }).join('');

    const html = `
    <!DOCTYPE html>
    <html>
    <head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"></head>
    <body style="margin:0;padding:0;background:#f8fafc;font-family:'Segoe UI',Tahoma,Geneva,Verdana,sans-serif">
      <div style="max-width:600px;margin:0 auto;background:white;border-radius:16px;overflow:hidden;box-shadow:0 4px 20px rgba(0,0,0,0.06);margin-top:24px;margin-bottom:24px">
        
        <!-- Header -->
        <div style="background:linear-gradient(135deg,#0284c7 0%,#06b6d4 100%);padding:40px 32px;text-align:center">
          <h1 style="color:white;font-size:28px;margin:0 0 8px;font-weight:800">💊 DoseCart</h1>
          <p style="color:rgba(255,255,255,0.85);font-size:14px;margin:0">Your Trusted Digital Pharmacy</p>
        </div>

        <!-- Success Badge -->
        <div style="text-align:center;padding:32px 32px 0">
          <div style="display:inline-block;background:#dcfce7;color:#166534;padding:12px 28px;border-radius:100px;font-weight:700;font-size:14px;border:1px solid #bbf7d0">
            ✅ Order Confirmed
          </div>
        </div>

        <!-- Order Info -->
        <div style="padding:24px 32px">
          <div style="background:#f8fafc;border-radius:16px;padding:20px;display:flex;justify-content:space-between;margin-bottom:24px">
            <div>
              <p style="margin:0 0 4px;font-size:12px;color:#64748b;font-weight:600">ORDER ID</p>
              <p style="margin:0;font-size:18px;font-weight:800;color:#0f172a">#${shortId}</p>
            </div>
            <div style="text-align:right">
              <p style="margin:0 0 4px;font-size:12px;color:#64748b;font-weight:600">DATE</p>
              <p style="margin:0;font-size:14px;font-weight:600;color:#334155">${orderDate}</p>
            </div>
          </div>

          <!-- Items Table -->
          <table style="width:100%;border-collapse:collapse;margin-bottom:24px">
            <thead>
              <tr style="background:#f8fafc">
                <th style="padding:12px 16px;text-align:left;font-size:12px;color:#64748b;font-weight:700;border-bottom:2px solid #e2e8f0">PRODUCT</th>
                <th style="padding:12px 16px;text-align:center;font-size:12px;color:#64748b;font-weight:700;border-bottom:2px solid #e2e8f0">QTY</th>
                <th style="padding:12px 16px;text-align:right;font-size:12px;color:#64748b;font-weight:700;border-bottom:2px solid #e2e8f0">AMOUNT</th>
              </tr>
            </thead>
            <tbody>
              ${itemRows || '<tr><td colspan="3" style="padding:16px;text-align:center;color:#94a3b8">Order items</td></tr>'}
            </tbody>
          </table>

          <!-- Total -->
          <div style="background:linear-gradient(135deg,#0284c7 0%,#06b6d4 100%);border-radius:16px;padding:20px;display:flex;justify-content:space-between;align-items:center">
            <span style="color:rgba(255,255,255,0.85);font-weight:600;font-size:14px">Total Amount</span>
            <span style="color:white;font-weight:900;font-size:24px">₹${Number(order.total_amount || 0).toFixed(2)}</span>
          </div>

          <!-- Payment & Delivery -->
          <div style="display:flex;gap:16px;margin-top:20px">
            <div style="flex:1;background:#f8fafc;border-radius:12px;padding:16px">
              <p style="margin:0 0 4px;font-size:11px;color:#64748b;font-weight:700">PAYMENT</p>
              <p style="margin:0;font-size:14px;font-weight:700;color:#0f172a">${order.payment_method === 'cod' || order.payment_method === 'COD' ? 'Cash on Delivery' : 'Online Payment'}</p>
            </div>
            <div style="flex:1;background:#f8fafc;border-radius:12px;padding:16px">
              <p style="margin:0 0 4px;font-size:11px;color:#64748b;font-weight:700">DELIVERY</p>
              <p style="margin:0;font-size:14px;font-weight:700;color:#0f172a">${order.estimated_delivery || '3-5 Business Days'}</p>
            </div>
          </div>
        </div>

        <!-- Footer -->
        <div style="background:#f8fafc;padding:24px 32px;text-align:center;border-top:1px solid #e2e8f0">
          <p style="margin:0 0 8px;font-size:13px;color:#64748b">Thank you for choosing DoseCart! We wish you good health. 💚</p>
          <p style="margin:0;font-size:12px;color:#94a3b8">This is an automated email. Please do not reply.</p>
        </div>
      </div>
    </body>
    </html>`;

    const transporter = getTransporter();
    await transporter.sendMail({
      from: `"DoseCart" <${process.env.EMAIL_USER}>`,
      to,
      subject: `✅ Order Confirmed #${shortId} — DoseCart`,
      html,
    });

    console.log(`📧 Order confirmation email sent to ${to}`);
    return true;
  } catch (error) {
    console.error('❌ Order confirmation email error:', error.message);
    return false;
  }
};

/**
 * Send SMS Notification via Twilio
 */
const sendSMS = async (phone, message) => {
  try {
    if (!process.env.TWILIO_ACCOUNT_SID || !process.env.TWILIO_AUTH_TOKEN) {
      console.log('⚠️ Twilio credentials missing, skipping SMS notification.');
      return false;
    }

    const twilio = require('twilio');
    const client = twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);
    
    // Ensure phone number has international format
    let formattedPhone = phone.trim();
    if (!formattedPhone.startsWith('+')) {
      formattedPhone = `+91${formattedPhone}`;
    }

    const response = await client.messages.create({
      body: message,
      from: process.env.TWILIO_PHONE_NUMBER,
      to: formattedPhone
    });
    
    console.log(`📱 SMS sent to ${formattedPhone}, SID: ${response.sid}`);
    return true;
  } catch (error) {
    console.error('❌ SMS Error:', error.message);
    return false;
  }
};

/**
 * Send WhatsApp Notification (Placeholder)
 * Integrate with WhatsApp Business API or Twilio when ready
 */
const { sendWhatsAppMessage } = require('./twilioService');

/**
 * Send Professional WhatsApp Notification via Twilio
 */
const sendWhatsApp = async (customerName, orderId, amount, phone, trackingLink) => {
  try {
    if (!process.env.TWILIO_ACCOUNT_SID || !process.env.TWILIO_AUTH_TOKEN) {
      console.log('⚠️ Twilio credentials missing, skipping WhatsApp notification.');
      return false;
    }

    // Ensure phone number has international format (default to +91 for India if no prefix)
    let formattedPhone = phone.trim();
    if (!formattedPhone.startsWith('+')) {
      formattedPhone = `+91${formattedPhone}`;
    }

    // Formatted exactly to match Twilio Sandbox pre-approved template:
    // "Your {{1}} order of {{2}} has shipped and should be delivered on {{3}}. Details: {{4}}"
    const message = `Your DoseCart order of #${orderId} (Amount: ₹${amount}) has shipped and should be delivered on 3-5 Business Days. Details: ${trackingLink}`;

    const result = await sendWhatsAppMessage(formattedPhone, message);
    return result.success;
  } catch (error) {
    console.error('❌ WhatsApp Error:', error.message);
    return false;
  }
};

/**
 * Send detailed WhatsApp tracking update
 */
const sendWhatsAppTrackingUpdate = async (customerName, orderId, status, location, delivery, phone, trackingLink) => {
  try {
    if (!process.env.TWILIO_ACCOUNT_SID || !process.env.TWILIO_AUTH_TOKEN) {
      console.log('⚠️ Twilio credentials missing, skipping WhatsApp update.');
      return false;
    }

    let formattedPhone = phone.trim();
    if (!formattedPhone.startsWith('+')) {
      formattedPhone = `+91${formattedPhone}`;
    }

    // Formatted exactly to match Twilio Sandbox pre-approved template:
    // "Your {{1}} order of {{2}} has shipped and should be delivered on {{3}}. Details: {{4}}"
    const message = `Your DoseCart order of #${orderId} (Status: ${status} in ${location || 'Transit'}) has shipped and should be delivered on ${delivery || 'Soon'}. Details: ${trackingLink}`;

    const result = await sendWhatsAppMessage(formattedPhone, message);
    return result.success;
  } catch (error) {
    console.error('❌ WhatsApp Update Error:', error.message);
    return false;
  }
};

/**
 * Send Order Status update notification (Email + SMS + WhatsApp)
 */
const sendOrderStatusNotification = async (email, phone, orderId, status) => {
  const shortId = (orderId || '').slice(0, 8).toUpperCase();
  const msg = `DoseCart: Your order #${shortId} status updated to "${status}". Track at DoseCart.`;

  const statusHtml = `
    <div style="max-width:500px;margin:0 auto;font-family:'Segoe UI',sans-serif;background:white;border-radius:16px;overflow:hidden;box-shadow:0 4px 20px rgba(0,0,0,0.06)">
      <div style="background:linear-gradient(135deg,#0284c7,#06b6d4);padding:28px;text-align:center">
        <h2 style="color:white;margin:0;font-size:20px">📦 Order Status Update</h2>
      </div>
      <div style="padding:28px;text-align:center">
        <p style="font-size:14px;color:#64748b;margin:0 0 16px">Order <strong>#${shortId}</strong></p>
        <div style="display:inline-block;background:${status === 'Delivered' ? '#dcfce7' : '#dbeafe'};color:${status === 'Delivered' ? '#166534' : '#1e40af'};padding:12px 28px;border-radius:100px;font-weight:800;font-size:16px">
          ${status.toUpperCase()}
        </div>
        <p style="margin:20px 0 0;font-size:13px;color:#94a3b8">Track your order on DoseCart</p>
      </div>
    </div>`;

  await Promise.allSettled([
    email ? sendEmail(email, `Order Update #${shortId} — ${status}`, statusHtml) : Promise.resolve(),
    phone ? sendSMS(phone, msg) : Promise.resolve(),
    phone ? sendWhatsAppMessage(phone, msg) : Promise.resolve(),
  ]);
};

/**
 * Send rich DoseCart order confirmation WhatsApp message
 * Exact format requested:
 *   🏥 *DoseCart Pharmacy* 💊
 *   ✅ *Order Confirmed Successfully!*
 *   Hi {name}, Your payment of ₹{amount} ...
 */
const sendWhatsAppOrderConfirmation = async (customerName, shortOrderId, amount, itemNames, estimatedDelivery, phone, trackingLink) => {
  try {
    const message =
`🏥 *DoseCart Pharmacy* 💊

✅ *Order Confirmed Successfully!*

Hi ${customerName},
Your payment of *₹${Number(amount).toFixed(2)}* was processed and your healthcare essentials are being prepared.

🆔 *Order ID:* ${shortOrderId}
📦 *Items:* ${itemNames}
🚚 *Estimated Delivery:* ${estimatedDelivery}

*Track your order live here:*
👉 ${trackingLink}

_Thank you for trusting DoseCart for your health needs!_`;

    const result = await sendWhatsAppMessage(phone, message);
    if (result.success) {
      console.log(`✅ [WA ORDER CONFIRM] Sent to ${phone}`);
    } else {
      console.warn(`⚠️ [WA ORDER CONFIRM] Failed for ${phone}: ${result.error}`);
    }
    return result;
  } catch (err) {
    console.error('❌ sendWhatsAppOrderConfirmation error:', err.message);
    return { success: false, error: err.message };
  }
};

/**
 * Place an automated voice call to the customer on order confirmation
 */
const makeOrderConfirmationCall = async (phone, customerName) => {
  try {
    const { makeVoiceCall } = require('./twilioService');
    const result = await makeVoiceCall(phone);
    if (result.success) {
      console.log(`✅ [VOICE CALL] Placed to ${phone} for ${customerName}`);
    } else {
      console.warn(`⚠️ [VOICE CALL] Failed for ${phone}: ${result.error}`);
    }
    return result;
  } catch (err) {
    console.error('❌ makeOrderConfirmationCall error:', err.message);
    return { success: false, error: err.message };
  }
};

module.exports = {
  sendEmail,
  sendSMS,
  sendWhatsApp,
  sendWhatsAppOrderConfirmation,
  makeOrderConfirmationCall,
  sendWhatsAppTrackingUpdate,
  sendOrderConfirmationEmail,
  sendOrderStatusNotification,
};
