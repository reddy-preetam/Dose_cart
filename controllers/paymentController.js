const Razorpay = require('razorpay');
const crypto = require('crypto');
const supabase = require('../config/supabase');

// Initialize Razorpay with fallback for development
let razorpay;
try {
  if (process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_SECRET) {
    razorpay = new Razorpay({
      key_id: process.env.RAZORPAY_KEY_ID,
      key_secret: process.env.RAZORPAY_SECRET,
    });
    console.log('✅ Razorpay initialized');
  } else {
    console.warn('⚠️ Razorpay keys missing. Online payments will fail.');
  }
} catch (err) {
  console.error('❌ Razorpay initialization failed:', err.message);
}

/**
 * @desc    Create Razorpay Order
 * @route   POST /api/payments/create-order
 */
exports.createRazorpayOrder = async (req, res, next) => {
  try {
    if (!razorpay) {
      return res.status(500).json({ success: false, message: 'Razorpay not configured' });
    }
    const { amount, currency = 'INR', receipt } = req.body;

    const options = {
      amount: Math.round(amount * 100),
      currency,
      receipt: receipt || `receipt_${Date.now()}`,
    };

    const order = await razorpay.orders.create(options);
    res.json({ success: true, order });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Verify Razorpay Payment Signature
 * @route   POST /api/payments/verify
 */
exports.verifyPayment = async (req, res, next) => {
  try {
    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      order_id
    } = req.body;

    if (!process.env.RAZORPAY_SECRET) {
      return res.status(500).json({ success: false, message: 'Razorpay secret missing' });
    }

    const sign = razorpay_order_id + '|' + razorpay_payment_id;
    const expectedSign = crypto
      .createHmac('sha256', process.env.RAZORPAY_SECRET)
      .update(sign.toString())
      .digest('hex');

    if (razorpay_signature === expectedSign) {
      await supabase.from('orders').update({ payment_status: 'Paid', order_status: 'Confirmed' }).eq('id', order_id);
      await supabase.from('payments').insert([{
        order_id, razorpay_order_id, razorpay_payment_id, razorpay_signature,
        amount: req.body.amount, status: 'Captured'
      }]);

      // Trigger WhatsApp Notification
      try {
        const { data: order } = await supabase
          .from('orders')
          .select('*')
          .eq('id', order_id)
          .maybeSingle();

        if (order) {
          let addr = order.shipping_address;
          if (typeof addr === 'string') {
            try { addr = JSON.parse(addr); } catch {}
          }
          const customerName = addr?.fullName || addr?.full_name || 'Valued Customer';
          const customerPhone = addr?.phone || addr?.telephone;

          if (customerPhone) {
            const { sendWhatsApp } = require('../utils/notificationService');
            const trackingLink = `https://dosecart.com/track/${order.tracking_number}`;
            await sendWhatsApp(customerName, order.tracking_number, order.total_amount, customerPhone, trackingLink);
          } else {
            console.warn('⚠️ Payment WhatsApp Notification: No phone number found in shipping address');
          }
        }
      } catch (notifyError) {
        console.error('⚠️ Payment WhatsApp Notification Error:', notifyError.message);
      }

      return res.json({ success: true, message: 'Payment verified successfully' });
    } else {
      return res.status(400).json({ success: false, message: 'Invalid signature' });
    }
  } catch (error) {
    next(error);
  }
};
