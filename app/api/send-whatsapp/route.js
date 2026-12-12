import { NextResponse } from 'next/server';
import twilio from 'twilio';

const accountSid = process.env.TWILIO_ACCOUNT_SID;
const authToken = process.env.TWILIO_AUTH_TOKEN;
const whatsappNumber = process.env.TWILIO_WHATSAPP_NUMBER || 'whatsapp:+14155238886';

export async function POST(req) {
  try {
    const body = await req.json();
    console.log('📡 [NEXT.JS DEBUG] Received WhatsApp Notification Request:', body);
    const { customerName, orderId, amount, phone, trackingLink } = body;

    if (!phone || !customerName || !orderId) {
      console.warn('⚠️ [NEXT.JS DEBUG] Missing required fields in WhatsApp request');
      return NextResponse.json({ success: false, message: 'Missing required fields' }, { status: 400 });
    }

    const client = twilio(accountSid, authToken);

    // Ensure international format
    let formattedPhone = phone.trim();
    if (!formattedPhone.startsWith('+')) {
      formattedPhone = `+91${formattedPhone}`;
    }
    const to = formattedPhone.startsWith('whatsapp:') ? formattedPhone : `whatsapp:${formattedPhone}`;

    const messageBody = `Hello ${customerName} 👋\n\nYour DoseCart order has been placed successfully ✅\n\n🧾 Order ID: ${orderId}\n💰 Amount: ₹${amount}\n🚚 Status: Order Confirmed\n\nTrack your order:\n${trackingLink}\n\nThank you for choosing DoseCart 💙`;

    const message = await client.messages.create({
      body: messageBody,
      from: whatsappNumber,
      to: to
    });

    console.log(`✅ WhatsApp sent via Next.js Route! SID: ${message.sid}`);
    return NextResponse.json({ success: true, sid: message.sid });
  } catch (error) {
    console.error('❌ Next.js WhatsApp Route Error:', error.message);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
