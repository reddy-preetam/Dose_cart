// ─── returnController.js ─────────────────────────────────────────────────────
// Handles return requests, status updates, pickup scheduling, refund processing
// ─────────────────────────────────────────────────────────────────────────────
const supabase = require('../config/supabase');
const { sendSMS } = require('../utils/twilioService');

const RETURN_REASONS = [
  'Wrong Product',
  'Damaged Product',
  'Expired Medicine',
  'Product Not Required',
  'Other'
];

const RETURN_WINDOW_DAYS = 7;

// Helper: send return status SMS
const sendReturnSMS = async (order, status, extra = '') => {
  try {
    let phone = order.customer_phone || order.phone;
    if (!phone && order.shipping_address) {
      const addr = typeof order.shipping_address === 'string'
        ? JSON.parse(order.shipping_address) : order.shipping_address;
      phone = addr?.phone;
    }
    if (!phone) return;

    const shortId = (order.id || '').slice(0, 8).toUpperCase();
    const messages = {
      'Requested': `DoseCart: Your return request for order #${shortId} has been received. We will review it within 24-48 hours.`,
      'Approved': `DoseCart: Great news! Your return for order #${shortId} is APPROVED. Our team will schedule a pickup soon. ${extra}`,
      'Rejected': `DoseCart: Your return request for order #${shortId} was not approved. Reason: ${extra || 'Does not meet return policy'}. Contact support for help.`,
      'Pickup Scheduled': `DoseCart: Pickup for your return #${shortId} is scheduled for ${extra}. Please keep items ready. ${extra}`,
      'Picked Up': `DoseCart: Items for return #${shortId} have been picked up. Refund will be processed within 5-7 business days.`,
      'Refunded': `DoseCart: Refund of ₹${extra} for order #${shortId} has been processed. Amount will reflect in 2-3 business days.`
    };

    const smsBody = messages[status] || `DoseCart: Your return request #${shortId} status: ${status}`;
    await sendSMS(phone, smsBody);
  } catch (err) {
    console.warn('⚠️ Return SMS failed:', err.message);
  }
};

// @desc  Create return request
// @route POST /api/returns
exports.createReturn = async (req, res, next) => {
  try {
    const { order_id, reason, description, image_url } = req.body;
    const userId = req.user?.id;

    if (!order_id || !reason) {
      return res.status(400).json({ success: false, message: 'order_id and reason are required' });
    }
    if (!RETURN_REASONS.includes(reason)) {
      return res.status(400).json({ success: false, message: `Invalid reason. Must be one of: ${RETURN_REASONS.join(', ')}` });
    }

    // 1. Fetch order
    const { data: order, error: orderErr } = await supabase
      .from('orders')
      .select('*')
      .eq('id', order_id)
      .maybeSingle();

    if (orderErr || !order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }
    if (order.user_id !== userId && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Unauthorized' });
    }
    if (order.order_status !== 'Delivered') {
      return res.status(400).json({ success: false, message: 'Returns are only allowed for delivered orders' });
    }

    // 2. Check 7-day return window
    const deliveredAt = order.delivered_at ? new Date(order.delivered_at) : new Date(order.updated_at);
    const daysSinceDelivery = (Date.now() - deliveredAt.getTime()) / (1000 * 60 * 60 * 24);
    if (daysSinceDelivery > RETURN_WINDOW_DAYS) {
      return res.status(400).json({
        success: false,
        message: `Return window has expired. Returns must be requested within ${RETURN_WINDOW_DAYS} days of delivery.`
      });
    }

    // 3. Check for existing active return
    const { data: existingReturn } = await supabase
      .from('return_requests')
      .select('id, status')
      .eq('order_id', order_id)
      .neq('status', 'Rejected')
      .maybeSingle();

    if (existingReturn) {
      return res.status(400).json({ success: false, message: 'A return request already exists for this order' });
    }

    // 4. Create return request
    const { data: returnReq, error: returnErr } = await supabase
      .from('return_requests')
      .insert([{ order_id, user_id: userId, reason, description, image_url }])
      .select()
      .maybeSingle();

    if (returnErr) throw returnErr;

    // 5. Update order return_status
    await supabase
      .from('orders')
      .update({ return_status: 'Requested', updated_at: new Date().toISOString() })
      .eq('id', order_id);

    // 6. Send SMS notification
    await sendReturnSMS(order, 'Requested');

    res.status(201).json({
      success: true,
      message: 'Return request submitted successfully',
      return_id: returnReq.id,
      data: returnReq
    });
  } catch (error) {
    next(error);
  }
};

// @desc  Get all return requests (admin)
// @route GET /api/returns
exports.getAllReturns = async (req, res, next) => {
  try {
    const { status, search } = req.query;
    let query = supabase
      .from('return_requests')
      .select('*, orders(id, order_status, total_amount, payment_method, shipping_address, created_at, user_id)')
      .order('created_at', { ascending: false });

    if (status && status !== 'All') query = query.eq('status', status);
    if (search) query = query.or(`order_id.ilike.%${search}%`);

    const { data, error } = await query;
    if (error) throw error;
    res.json({ success: true, data: data || [] });
  } catch (error) {
    next(error);
  }
};

// @desc  Get user's own return requests
// @route GET /api/returns/my
exports.getMyReturns = async (req, res, next) => {
  try {
    const { data, error } = await supabase
      .from('return_requests')
      .select('*, orders(id, order_status, total_amount, created_at)')
      .eq('user_id', req.user.id)
      .order('created_at', { ascending: false });

    if (error) throw error;
    res.json({ success: true, data: data || [] });
  } catch (error) {
    next(error);
  }
};

// @desc  Get single return by id
// @route GET /api/returns/:id
exports.getReturnById = async (req, res, next) => {
  try {
    const { data, error } = await supabase
      .from('return_requests')
      .select('*, orders(*)')
      .eq('id', req.params.id)
      .maybeSingle();

    if (error || !data) return res.status(404).json({ success: false, message: 'Not found' });
    if (data.user_id !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Unauthorized' });
    }
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

// @desc  Update return status (admin)
// @route PUT /api/returns/:id/status
exports.updateReturnStatus = async (req, res, next) => {
  try {
    const { status, admin_note, pickup_date, refund_amount } = req.body;

    const validStatuses = ['Requested', 'Approved', 'Rejected', 'Pickup Scheduled', 'Picked Up', 'Refunded'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid status' });
    }

    // Get current return request
    const { data: returnReq, error: fetchErr } = await supabase
      .from('return_requests')
      .select('*, orders(*)')
      .eq('id', req.params.id)
      .maybeSingle();

    if (fetchErr || !returnReq) return res.status(404).json({ success: false, message: 'Return request not found' });

    // Build update payload
    const updateData = { status, updated_at: new Date().toISOString() };
    if (admin_note !== undefined) updateData.admin_note = admin_note;
    if (pickup_date !== undefined) updateData.pickup_date = pickup_date;
    if (refund_amount !== undefined) updateData.refund_amount = refund_amount;

    const { data: updatedReturn, error: updateErr } = await supabase
      .from('return_requests')
      .update(updateData)
      .eq('id', req.params.id)
      .select()
      .maybeSingle();

    if (updateErr) throw updateErr;

    // Update order return_status and refund_status
    const orderUpdates = { return_status: status, updated_at: new Date().toISOString() };
    if (status === 'Refunded') {
      orderUpdates.refund_status = 'Refunded';
      orderUpdates.refund_amount = refund_amount;
    } else if (status === 'Approved') {
      orderUpdates.refund_status = 'Pending';
    }
    await supabase.from('orders').update(orderUpdates).eq('id', returnReq.order_id);

    // Send SMS
    const extraInfo = status === 'Pickup Scheduled' ? pickup_date
      : status === 'Refunded' ? refund_amount
      : status === 'Rejected' ? admin_note
      : '';
    await sendReturnSMS(returnReq.orders, status, extraInfo);

    res.json({ success: true, message: `Return status updated to ${status}`, data: updatedReturn });
  } catch (error) {
    next(error);
  }
};

// @desc  Get return request for a specific order
// @route GET /api/returns/order/:orderId
exports.getReturnByOrderId = async (req, res, next) => {
  try {
    const { data, error } = await supabase
      .from('return_requests')
      .select('*')
      .eq('order_id', req.params.orderId)
      .maybeSingle();

    if (error) throw error;
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
};
