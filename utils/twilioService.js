// ─── twilioService.js ───────────────────────────────────────────────────────
// Central Twilio helper used by notificationService.js and controllers.
// Handles: WhatsApp messages, SMS, Voice Calls
// ────────────────────────────────────────────────────────────────────────────
require('dotenv').config();
const twilio = require('twilio');
const { formatForCall, formatForWhatsApp, isLocalHost } = require('./phoneHelper');
const supabase = require('../config/supabase');

// ── Client Initialization ────────────────────────────────────────────────────
const accountSid  = process.env.TWILIO_ACCOUNT_SID;
const authToken   = process.env.TWILIO_AUTH_TOKEN;
const WHATSAPP_FROM = process.env.TWILIO_WHATSAPP_NUMBER || 'whatsapp:+14155238886';
const SMS_FROM      = process.env.TWILIO_PHONE_NUMBER    || '+19498506915';
const PUBLIC_URL    = process.env.PUBLIC_BACKEND_URL     || 'http://localhost:5000';

if (!accountSid || !authToken) {
  console.error('❌ [TWILIO] Missing TWILIO_ACCOUNT_SID or TWILIO_AUTH_TOKEN in .env');
}

const client = twilio(accountSid, authToken);

// ── Inline TwiML (works on localhost — no public URL needed) ─────────────────
const HINDI_TWIML = `<Response><Say voice="Polly.Aditi" language="hi-IN">` +
  `Namaste. DoseCart se aapka order safaltapoorvak confirm ho gaya hai. ` +
  `Aapka order jald hi process kiya jayega aur aapke pate par deliver kar diya jayega. ` +
  `DoseCart par vishwas karne ke liye dhanyavaad. Aapka din shubh ho.` +
  `</Say></Response>`;

// ── Retry Helper ─────────────────────────────────────────────────────────────
const withRetry = async (fn, retries = 2, delay = 1500) => {
  try {
    return await fn();
  } catch (err) {
    if (retries === 0 || err.noRetry) throw err;
    console.warn(`⚠️  [TWILIO] Retrying in ${delay}ms… (${retries} left) — ${err.message}`);
    await new Promise(r => setTimeout(r, delay));
    return withRetry(fn, retries - 1, delay * 2);
  }
};

// ── Sandbox Template Formatter ───────────────────────────────────────────────
/**
 * Automatically format any freeform message to match Twilio WhatsApp Sandbox
 * pre-approved templates. This ensures the message delivers even when the
 * 24-hour user-initiated conversation window is closed.
 */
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

    // Check for Payment / Amount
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

// ── WhatsApp ──────────────────────────────────────────────────────────────────
/**
 * Send a WhatsApp message via Twilio Sandbox.
 * NOTE: recipient MUST have opted-in by sending "join <keyword>"
 *       to +14155238886 on WhatsApp first (one-time setup).
 * @param {string} toPhone  - Raw phone number (e.g. "8310499105" or "+918310499105")
 * @param {string} body     - Message text
 */
const sendWhatsAppMessage = async (toPhone, body) => {
  let logId;
  try {
    const to = formatForWhatsApp(toPhone);
    console.log(`📤 [WHATSAPP] Sending to ${to} …`);

    let msg;
    let finalBody = body;
    let isFallback = false;

    // Insert pending log into db safely
    try {
      const { data: logData, error: dbErr } = await supabase
        .from('twilio_logs')
        .insert([{
          type: 'whatsapp',
          recipient: to,
          body: body,
          status: 'Pending'
        }])
        .select()
        .maybeSingle();
      if (dbErr) {
        console.warn('⚠️  Database logging warning (Twilio Log pending insert):', dbErr.message);
      }
      if (logData) logId = logData.id;
    } catch (dbErr) {
      console.warn('⚠️  Database logging warning (Twilio Log pending insert exception):', dbErr.message);
    }

    try {
      console.log(`📤 [WHATSAPP] Attempting raw freeform message...`);
      msg = await withRetry(async () => {
        try {
          return await client.messages.create({ body: body, from: WHATSAPP_FROM, to });
        } catch (err) {
          // 63015 = recipient not opted-in, 63016 = freeform session closed, 21211 = invalid phone number
          if ([63015, 63016, 21211].includes(err.code)) err.noRetry = true;
          throw err;
        }
      });
      console.log(`✅ [WHATSAPP] Sent raw message! SID: ${msg.sid}`);
    } catch (err) {
      // 63016 = Freeform message not allowed (outside 24hr window in sandbox)
      if (err.code === 63016 && WHATSAPP_FROM.includes('+14155238886')) {
        console.warn(`⚠️  [WHATSAPP] Freeform failed (63016). Trying sandbox template fallback...`);
        isFallback = true;
        finalBody = formatForSandboxTemplate(body);
        
        msg = await withRetry(async () => {
          try {
            return await client.messages.create({ body: finalBody, from: WHATSAPP_FROM, to });
          } catch (retryErr) {
            if ([63015, 21211].includes(retryErr.code)) retryErr.noRetry = true;
            throw retryErr;
          }
        });
        console.log(`✅ [WHATSAPP] Sent template fallback! SID: ${msg.sid}`);
      } else {
        throw err;
      }
    }

    if (logId) {
      try {
        const { error: dbErr } = await supabase
          .from('twilio_logs')
          .update({ 
            status: 'Sent', 
            sid: msg.sid,
            ...(isFallback && { body: finalBody })
          })
          .eq('id', logId);
        if (dbErr) {
          console.warn('⚠️  Database logging warning (Twilio Log update):', dbErr.message);
        }
      } catch (dbErr) {
        console.warn('⚠️  Database logging warning (Twilio Log update exception):', dbErr.message);
      }
    }

    return { success: true, sid: msg.sid };
  } catch (err) {
    if (err.code === 63015) {
      console.error(`❌ [WHATSAPP] ERROR 63015 — Recipient has NOT joined the Twilio Sandbox.`);
      console.error(`   ➡  Ask the customer to open WhatsApp and send the word "join <your-keyword>"`);
      console.error(`   ➡  to the Twilio sandbox number: +14155238886`);
      console.error(`   ➡  Then find your keyword at: https://console.twilio.com → Messaging → Try it out → WhatsApp`);
    } else if (err.code === 21211) {
      console.error(`❌ [WHATSAPP] ERROR 21211 — Invalid phone number: ${toPhone}`);
    } else {
      console.error(`❌ [WHATSAPP] Failed — Code: ${err.code} | ${err.message}`);
    }

    if (logId) {
      try {
        const { error: dbErr } = await supabase
          .from('twilio_logs')
          .update({ status: 'Failed', error: `${err.code || ''}: ${err.message}` })
          .eq('id', logId);
        if (dbErr) {
          console.warn('⚠️  Database logging warning (Twilio Log error update):', dbErr.message);
        }
      } catch (dbErr) {
        console.warn('⚠️  Database logging warning (Twilio Log error update exception):', dbErr.message);
      }
    }

    return { success: false, error: err.message, code: err.code };
  }
};

// ── SMS ───────────────────────────────────────────────────────────────────────
/**
 * Send an SMS via Twilio.
 * @param {string} toPhone - Raw phone number
 * @param {string} body    - Message text
 */
const sendSMS = async (toPhone, body) => {
  let logId;
  try {
    const to = formatForCall(toPhone);
    console.log(`📱 [SMS] Sending to ${to} …`);

    // Insert pending log into db safely
    try {
      const { data: logData, error: dbErr } = await supabase
        .from('twilio_logs')
        .insert([{
          type: 'sms',
          recipient: to,
          body: body,
          status: 'Pending'
        }])
        .select()
        .maybeSingle();
      if (dbErr) {
        console.warn('⚠️  Database logging warning (Twilio Log pending insert):', dbErr.message);
      }
      if (logData) logId = logData.id;
    } catch (dbErr) {
      console.warn('⚠️  Database logging warning (Twilio Log pending insert exception):', dbErr.message);
    }

    const msg = await withRetry(() =>
      client.messages.create({ body, from: SMS_FROM, to })
    );

    console.log(`✅ [SMS] Sent! SID: ${msg.sid} | Status: ${msg.status}`);

    if (logId) {
      try {
        const { error: dbErr } = await supabase
          .from('twilio_logs')
          .update({ status: 'Sent', sid: msg.sid })
          .eq('id', logId);
        if (dbErr) {
          console.warn('⚠️  Database logging warning (Twilio Log update):', dbErr.message);
        }
      } catch (dbErr) {
        console.warn('⚠️  Database logging warning (Twilio Log update exception):', dbErr.message);
      }
    }

    return { success: true, sid: msg.sid };
  } catch (err) {
    console.error(`❌ [SMS] Failed — Code: ${err.code} | ${err.message}`);

    if (logId) {
      try {
        const { error: dbErr } = await supabase
          .from('twilio_logs')
          .update({ status: 'Failed', error: `${err.code || ''}: ${err.message}` })
          .eq('id', logId);
        if (dbErr) {
          console.warn('⚠️  Database logging warning (Twilio Log error update):', dbErr.message);
        }
      } catch (dbErr) {
        console.warn('⚠️  Database logging warning (Twilio Log error update exception):', dbErr.message);
      }
    }

    return { success: false, error: err.message, code: err.code };
  }
};

// ── Voice Call ────────────────────────────────────────────────────────────────
/**
 * Initiate a voice call with a Hindi TwiML message.
 * Uses inline TwiML always (works on localhost without a public URL / ngrok).
 * @param {string} toPhone - Raw phone number
 */
const makeVoiceCall = async (toPhone) => {
  let logId;
  try {
    const to = formatForCall(toPhone);
    console.log(`📞 [CALL] Initiating call to ${to} …`);

    // Insert pending log into db safely
    try {
      const { data: logData, error: dbErr } = await supabase
        .from('twilio_logs')
        .insert([{
          type: 'call',
          recipient: to,
          body: 'Voice Order Confirmation - Polly Aditi',
          status: 'Pending'
        }])
        .select()
        .maybeSingle();
      if (dbErr) {
        console.warn('⚠️  Database logging warning (Twilio Log pending insert):', dbErr.message);
      }
      if (logData) logId = logData.id;
    } catch (dbErr) {
      console.warn('⚠️  Database logging warning (Twilio Log pending insert exception):', dbErr.message);
    }

    const callOptions = { to, from: SMS_FROM };

    // Always use inline TwiML on local/private hosts (no public webhook required)
    if (isLocalHost(PUBLIC_URL)) {
      callOptions.twiml = HINDI_TWIML;
      console.log('🎙️  [CALL] Using inline Hindi TwiML (no public URL needed)');
    } else {
      callOptions.url = `${PUBLIC_URL}/voice-order-confirmation`;
      console.log(`🔗 [CALL] Using webhook URL: ${callOptions.url}`);
    }

    const call = await withRetry(async () => {
      try {
        return await client.calls.create(callOptions);
      } catch (err) {
        // non-retryable errors
        if ([21211, 21215, 21219, 21401].includes(err.code)) err.noRetry = true;
        throw err;
      }
    });

    console.log(`✅ [CALL] Initiated! SID: ${call.sid} | Status: ${call.status}`);

    if (logId) {
      try {
        const { error: dbErr } = await supabase
          .from('twilio_logs')
          .update({ status: 'Sent', sid: call.sid })
          .eq('id', logId);
        if (dbErr) {
          console.warn('⚠️  Database logging warning (Twilio Log update):', dbErr.message);
        }
      } catch (dbErr) {
        console.warn('⚠️  Database logging warning (Twilio Log update exception):', dbErr.message);
      }
    }

    return { success: true, sid: call.sid };
  } catch (err) {
    console.error(`❌ [CALL] Failed — Code: ${err.code} | ${err.message}`);

    if (logId) {
      try {
        const { error: dbErr } = await supabase
          .from('twilio_logs')
          .update({ status: 'Failed', error: `${err.code || ''}: ${err.message}` })
          .eq('id', logId);
        if (dbErr) {
          console.warn('⚠️  Database logging warning (Twilio Log error update):', dbErr.message);
        }
      } catch (dbErr) {
        console.warn('⚠️  Database logging warning (Twilio Log error update exception):', dbErr.message);
      }
    }

    return { success: false, error: err.message, code: err.code };
  }
};

module.exports = { sendWhatsAppMessage, sendSMS, makeVoiceCall };
