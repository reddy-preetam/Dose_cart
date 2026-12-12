// ─── cancellationController.js ───────────────────────────────────────────────
// Handles order cancellation requests with inventory restore & SMS notification
// ─────────────────────────────────────────────────────────────────────────────
const supabase = require('../config/supabase');
const { sendSMS } = require('../utils/twilioService');

const CANCELLABLE_STATUSES = ['Pending', 'Confirmed', 'Processing'];

// @desc  Submit cancellation request
// @route POST /api/cancellations
exports.createCancellation = async (req, res, next) => {
  try {
    const { order_id, reason, description } = req.body;
    const userId = req.user?.id;

    if (!order_id || !reason) {
      return res.status(400).json({ success: false, message: 'order_id and reason are required' });
    }

    // 1. Fetch order
    const { data: order, error: orderErr } = await supabase
      .from('orders')
      .select('*, order_items(*)')
      .eq('id', order_id)
      .maybeSingle();

    if (orderErr || !order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }
    if (order.user_id !== userId && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Unauthorized' });
    }
    if (!CANCELLABLE_STATUSES.includes(order.order_status)) {
      return res.status(400).json({
        success: false,
        message: `Order cannot be cancelled. Current status: ${order.order_status}`
      });
    }
    if (order.order_status === 'Cancelled') {
      return res.status(400).json({ success: false, message: 'Order is already cancelled' });
    }

    // 2. Check for existing pending cancellation
    const { data: existingReq } = await supabase
      .from('cancellation_requests')
      .select('id, status')
      .eq('order_id', order_id)
      .neq('status', 'Rejected')
      .maybeSingle();

    if (existingReq) {
      return res.status(400).json({ success: false, message: 'A cancellation request already exists for this order' });
    }

    // 3. Create cancellation request record
    const { data: cancelReq, error: cancelErr } = await supabase
      .from('cancellation_requests')
      .insert([{ order_id, user_id: userId, reason, description }])
      .select()
      .maybeSingle();

    if (cancelErr) throw cancelErr;

    // 4. Immediately update order status to Cancelled
    const now = new Date().toISOString();
    const { error: updateErr } = await supabase
      .from('orders')
      .update({
        order_status: 'Cancelled',
        cancelled_at: now,
        cancellation_reason: reason,
        updated_at: now
      })
      .eq('id', order_id);

    if (updateErr) throw updateErr;

    // 5. Restore inventory for each order item
    const items = order.order_items || order.items || [];
    for (const item of items) {
      if (!item.product_id) continue;
      try {
        const { data: prod } = await supabase
          .from('products')
          .select('stock')
          .eq('id', item.product_id)
          .maybeSingle();

        if (prod) {
          const newStock = (parseInt(prod.stock) || 0) + (item.quantity || 1);
          await supabase
            .from('products')
            .update({ stock: newStock })
            .eq('id', item.product_id);
        }
      } catch (stockErr) {
        console.warn(`⚠️ Stock restore failed for product ${item.product_id}:`, stockErr.message);
      }
    }

    // 6. Send SMS notification
    try {
      let phone = order.customer_phone || order.phone;
      if (!phone && order.shipping_address) {
        const addr = typeof order.shipping_address === 'string'
          ? JSON.parse(order.shipping_address)
          : order.shipping_address;
        phone = addr?.phone;
      }

      if (phone) {
        const shortId = order_id.slice(0, 8).toUpperCase();
        const smsBody = `DoseCart: Your order #${shortId} has been cancelled. Reason: ${reason}. If you paid online, refund will be processed within 5-7 business days. For help call 1800-DOSECART.`;
        await sendSMS(phone, smsBody);
      }
    } catch (smsErr) {
      console.warn('⚠️ SMS notification failed:', smsErr.message);
    }

    // 7. Update cancellation request status
    await supabase
      .from('cancellation_requests')
      .update({ status: 'Approved' })
      .eq('id', cancelReq.id);

    res.status(201).json({
      success: true,
      message: 'Order cancelled successfully',
      cancellation_id: cancelReq.id
    });
  } catch (error) {
    next(error);
  }
};

// @desc  Get cancellation requests (admin)
// @route GET /api/cancellations
exports.getAllCancellations = async (req, res, next) => {
  try {
    const { status, search } = req.query;
    let query = supabase
      .from('cancellation_requests')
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

// @desc  Get user's own cancellation requests
// @route GET /api/cancellations/my
exports.getMyCancellations = async (req, res, next) => {
  try {
    const { data, error } = await supabase
      .from('cancellation_requests')
      .select('*, orders(id, order_status, total_amount, created_at)')
      .eq('user_id', req.user.id)
      .order('created_at', { ascending: false });

    if (error) throw error;
    res.json({ success: true, data: data || [] });
  } catch (error) {
    next(error);
  }
};

// @desc  Get single cancellation request
// @route GET /api/cancellations/:id
exports.getCancellationById = async (req, res, next) => {
  try {
    const { data, error } = await supabase
      .from('cancellation_requests')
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
