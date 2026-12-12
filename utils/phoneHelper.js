/**
 * Phone Number Formatting Utilities for Twilio
 * Handles Indian numbers (+91) by default.
 */

/**
 * Format a raw phone number for SMS / Voice calls.
 * Returns a string like "+918310499105"
 */
const formatForCall = (phone) => {
  if (!phone) throw new Error('Phone number is required');
  // Strip case-insensitive "whatsapp:" prefix if present
  let cleaned = String(phone).replace(/^whatsapp:/i, '').trim();
  // Strip everything except digits and leading +
  cleaned = cleaned.replace(/[\s\-().]/g, '');
  // Remove leading zero (Indian local format)
  if (cleaned.startsWith('0')) cleaned = cleaned.substring(1);
  // Add country code if missing
  if (!cleaned.startsWith('+')) cleaned = `+91${cleaned}`;
  return cleaned;
};

/**
 * Format a raw phone number for WhatsApp (prefixed with "whatsapp:")
 * Returns a string like "whatsapp:+918310499105"
 */
const formatForWhatsApp = (phone) => {
  const base = formatForCall(phone);
  return `whatsapp:${base}`;
};

/**
 * Detect if we are running on a non-public host.
 * In that case, inline TwiML must be used for voice calls
 * because Twilio cannot reach localhost/private IPs.
 */
const isLocalHost = (url) => {
  if (!url) return true;
  return (
    url.includes('localhost') ||
    url.includes('127.0.0.1') ||
    /192\.168\.\d+\.\d+/.test(url) ||
    /10\.\d+\.\d+\.\d+/.test(url) ||
    /172\.(1[6-9]|2\d|3[01])\.\d+\.\d+/.test(url)
  );
};

module.exports = { formatForCall, formatForWhatsApp, isLocalHost };
