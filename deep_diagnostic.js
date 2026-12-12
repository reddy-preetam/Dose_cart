/**
 * DEEP TWILIO DIAGNOSTIC — Full audit of account, phone numbers, messages, calls, errors
 * Run: node deep_diagnostic.js
 */
require('dotenv').config();
const twilio = require('twilio');

const accountSid = process.env.TWILIO_ACCOUNT_SID;
const authToken  = process.env.TWILIO_AUTH_TOKEN;
const fromPhone  = process.env.TWILIO_PHONE_NUMBER;
const fromWA     = process.env.TWILIO_WHATSAPP_NUMBER || 'whatsapp:+14155238886';
const toPhone    = process.env.RECIPIENT_NUMBER || '+918310499105';

const SEP = '═'.repeat(60);

console.log('\n' + SEP);
console.log('🔍  TWILIO DEEP DIAGNOSTIC — ' + new Date().toISOString());
console.log(SEP);

// ─── 1. ENV Check ────────────────────────────────────────────
console.log('\n📋 STEP 1 — Environment Variables');
console.log('  TWILIO_ACCOUNT_SID    :', accountSid  || '❌ MISSING');
console.log('  TWILIO_AUTH_TOKEN len :', authToken ? authToken.length : '❌ MISSING');
console.log('  TWILIO_PHONE_NUMBER   :', fromPhone   || '❌ MISSING');
console.log('  TWILIO_WHATSAPP_NUMBER:', fromWA      || '❌ MISSING');
console.log('  RECIPIENT_NUMBER      :', toPhone     || '❌ MISSING');

if (!accountSid || !authToken) {
  console.error('\n❌ FATAL: Missing credentials. Cannot proceed.');
  process.exit(1);
}

const client = twilio(accountSid, authToken);

async function run() {

  // ─── 2. Account Info ──────────────────────────────────────
  console.log('\n' + SEP);
  console.log('📋 STEP 2 — Account Information');
  try {
    const acc = await client.api.v2010.accounts(accountSid).fetch();
    console.log('  Account Name  :', acc.friendlyName);
    console.log('  Status        :', acc.status);
    console.log('  Type          :', acc.type);
    console.log('  Date Created  :', acc.dateCreated);
    if (acc.type === 'Trial') {
      console.log('\n  ⚠️  TRIAL ACCOUNT DETECTED!');
      console.log('  Trial accounts can ONLY send SMS/calls to VERIFIED numbers.');
      console.log('  WhatsApp sandbox also requires the recipient to opt-in.');
    }
  } catch (e) {
    console.error('  ❌ Account fetch failed:', e.message, '| Code:', e.code, '| Status:', e.status);
  }

  // ─── 3. Incoming Phone Numbers ───────────────────────────
  console.log('\n' + SEP);
  console.log('📋 STEP 3 — Purchased Phone Numbers in Account');
  try {
    const numbers = await client.incomingPhoneNumbers.list({ limit: 20 });
    if (numbers.length === 0) {
      console.log('  ⚠️  No phone numbers found in this account!');
    } else {
      numbers.forEach(n => {
        console.log(`  📞 ${n.phoneNumber} | Friendly: ${n.friendlyName} | SMS: ${n.capabilities.sms} | Voice: ${n.capabilities.voice} | MMS: ${n.capabilities.mms}`);
      });
    }
  } catch (e) {
    console.error('  ❌ Phone numbers fetch failed:', e.message, '| Code:', e.code);
  }

  // ─── 4. Verified Caller IDs ──────────────────────────────
  console.log('\n' + SEP);
  console.log('📋 STEP 4 — Verified Caller IDs (Outgoing Caller IDs)');
  try {
    const callerIds = await client.outgoingCallerIds.list({ limit: 20 });
    if (callerIds.length === 0) {
      console.log('  ⚠️  No verified caller IDs! SMS/Calls to unverified numbers WILL FAIL on trial accounts.');
    } else {
      callerIds.forEach(c => console.log(`  ✅ Verified: ${c.phoneNumber} — ${c.friendlyName}`));
    }
  } catch (e) {
    console.error('  ❌ Caller IDs fetch failed:', e.message, '| Code:', e.code);
  }

  // ─── 5. Account Balance ──────────────────────────────────
  console.log('\n' + SEP);
  console.log('📋 STEP 5 — Account Balance');
  try {
    const balance = await client.balance.fetch();
    console.log('  Balance   :', balance.balance, balance.currency);
    if (parseFloat(balance.balance) === 0) {
      console.log('  ⚠️  ZERO BALANCE! Paid accounts with zero balance cannot send messages.');
    }
  } catch (e) {
    console.error('  ❌ Balance fetch failed:', e.message);
  }

  // ─── 6. Recent Messages (last 10) ───────────────────────
  console.log('\n' + SEP);
  console.log('📋 STEP 6 — Recent Message Logs (last 10)');
  try {
    const messages = await client.messages.list({ limit: 10 });
    if (messages.length === 0) {
      console.log('  No messages found in account log.');
    } else {
      messages.forEach(m => {
        const errInfo = m.errorCode ? ` | ❌ Error ${m.errorCode}: ${m.errorMessage}` : '';
        console.log(`  [${m.dateSent || m.dateCreated}] ${m.direction} | ${m.from} → ${m.to} | Status: ${m.status}${errInfo}`);
      });
    }
  } catch (e) {
    console.error('  ❌ Messages fetch failed:', e.message, '| Code:', e.code);
  }

  // ─── 7. Recent Calls (last 5) ───────────────────────────
  console.log('\n' + SEP);
  console.log('📋 STEP 7 — Recent Call Logs (last 5)');
  try {
    const calls = await client.calls.list({ limit: 5 });
    if (calls.length === 0) {
      console.log('  No calls found in account log.');
    } else {
      calls.forEach(c => {
        console.log(`  [${c.dateCreated}] ${c.from} → ${c.to} | Status: ${c.status} | Duration: ${c.duration}s`);
      });
    }
  } catch (e) {
    console.error('  ❌ Calls fetch failed:', e.message, '| Code:', e.code);
  }

  // ─── 8. Twilio Notifications/Errors ─────────────────────
  console.log('\n' + SEP);
  console.log('📋 STEP 8 — Recent Twilio Error Notifications (last 10)');
  try {
    const notifications = await client.monitor.v1.alerts.list({ limit: 10 });
    if (notifications.length === 0) {
      console.log('  ✅ No alerts or errors found in Twilio Monitor.');
    } else {
      notifications.forEach(n => {
        console.log(`  ⚠️  [${n.dateCreated}] ErrorCode: ${n.errorCode} | Severity: ${n.alertText?.substring(0, 120)}`);
      });
    }
  } catch (e) {
    console.error('  ❌ Alerts fetch failed:', e.message);
  }

  // ─── 9. Live SMS Test ───────────────────────────────────
  console.log('\n' + SEP);
  console.log(`📋 STEP 9 — Live SMS Test → ${toPhone}`);
  try {
    const sms = await client.messages.create({
      body: `[DoseCart Diagnostic] SMS test at ${new Date().toLocaleTimeString('en-IN')}`,
      from: fromPhone,
      to: toPhone
    });
    console.log(`  SID     : ${sms.sid}`);
    console.log(`  Status  : ${sms.status}`);
    console.log(`  To      : ${sms.to}`);
    console.log(`  From    : ${sms.from}`);
    if (sms.errorCode) {
      console.log(`  ❌ Error : ${sms.errorCode} — ${sms.errorMessage}`);
    } else {
      console.log(`  ✅ SMS queued successfully!`);
    }
  } catch (e) {
    console.error(`  ❌ SMS FAILED`);
    console.error(`  Status  : ${e.status}`);
    console.error(`  Code    : ${e.code}`);
    console.error(`  Message : ${e.message}`);
    console.error(`  More    : ${e.moreInfo || 'N/A'}`);
  }

  // ─── 10. Live WhatsApp Test ─────────────────────────────
  const toWA = toPhone.startsWith('whatsapp:') ? toPhone : `whatsapp:${toPhone}`;
  console.log('\n' + SEP);
  console.log(`📋 STEP 10 — Live WhatsApp Test → ${toWA}`);
  try {
    const wa = await client.messages.create({
      body: `[DoseCart Diagnostic] WhatsApp test at ${new Date().toLocaleTimeString('en-IN')} ✅`,
      from: fromWA,
      to: toWA
    });
    console.log(`  SID     : ${wa.sid}`);
    console.log(`  Status  : ${wa.status}`);
    console.log(`  To      : ${wa.to}`);
    console.log(`  From    : ${wa.from}`);
    if (wa.errorCode) {
      console.log(`  ❌ Error : ${wa.errorCode} — ${wa.errorMessage}`);
    } else {
      console.log(`  ✅ WhatsApp queued successfully!`);
    }
  } catch (e) {
    console.error(`  ❌ WhatsApp FAILED`);
    console.error(`  Status  : ${e.status}`);
    console.error(`  Code    : ${e.code}`);
    console.error(`  Message : ${e.message}`);
    console.error(`  More    : ${e.moreInfo || 'N/A'}`);
  }

  // ─── 11. Live Voice Call Test ───────────────────────────
  console.log('\n' + SEP);
  console.log(`📋 STEP 11 — Live Voice Call Test → ${toPhone}`);
  try {
    const HINDI_TWIML = '<Response><Say voice="Polly.Aditi" language="hi-IN">Namaste. DoseCart se aapka order safaltapoorvak confirm ho gaya hai. Dhanyavaad.</Say></Response>';
    const call = await client.calls.create({
      twiml: HINDI_TWIML,
      from: fromPhone,
      to: toPhone
    });
    console.log(`  SID     : ${call.sid}`);
    console.log(`  Status  : ${call.status}`);
    console.log(`  To      : ${call.to}`);
    console.log(`  From    : ${call.from}`);
    console.log(`  ✅ Voice call initiated!`);
  } catch (e) {
    console.error(`  ❌ VOICE CALL FAILED`);
    console.error(`  Status  : ${e.status}`);
    console.error(`  Code    : ${e.code}`);
    console.error(`  Message : ${e.message}`);
    console.error(`  More    : ${e.moreInfo || 'N/A'}`);
  }

  // ─── 12. Message Delivery Status (Poll last 3 messages) ─
  console.log('\n' + SEP);
  console.log('📋 STEP 12 — Final Message Delivery Status Check (polling last 3 messages)');
  await new Promise(r => setTimeout(r, 4000)); // wait 4s for delivery
  try {
    const recent = await client.messages.list({ limit: 3 });
    recent.forEach(m => {
      const errInfo = m.errorCode ? ` | ❌ Error ${m.errorCode}: ${m.errorMessage}` : ' | ✅ No Error';
      console.log(`  [${m.direction}] ${m.from} → ${m.to} | Final Status: ${m.status}${errInfo}`);
    });
  } catch (e) {
    console.error('  ❌ Final status check failed:', e.message);
  }

  console.log('\n' + SEP);
  console.log('🏁  DIAGNOSTIC COMPLETE — ' + new Date().toISOString());
  console.log(SEP + '\n');
}

run().catch(e => {
  console.error('❌ FATAL DIAGNOSTIC ERROR:', e.message);
  process.exit(1);
});
