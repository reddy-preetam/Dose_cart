const supabase = require('../config/supabase');
const { sendOrderConfirmationEmail, sendOrderStatusNotification } = require('../utils/notificationService');
const PDFDocument = require('pdfkit');

// @desc    Create new order
// @route   POST /api/orders
exports.createOrder = async (req, res, next) => {
  try {
    const { items, shipping_address, payment_method, total_amount } = req.body;
    const userId = req.user?.id;

    if (!userId) {
      return res.status(401).json({ success: false, message: 'Authentication required' });
    }

    if (!items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ success: false, message: 'No items in order' });
    }

    // Determine initial statuses
    const order_status = payment_method === 'online' ? 'Pending' : 'Confirmed';
    const payment_status = payment_method === 'online' ? 'Pending' : 'Pending';

    const trackingNumber = 'DC' + Date.now().toString(36).toUpperCase();
    const estimatedDelivery = new Date(Date.now() + 5 * 86400000).toISOString().split('T')[0];

    // 1. Check stock availability
    for (const item of items) {
      const { data: prod, error: prodErr } = await supabase
        .from('products')
        .select('product_name, stock')
        .eq('id', item.product_id || item.id)
        .maybeSingle();

      if (prodErr || !prod) {
        return res.status(404).json({ success: false, message: `Product not found: ${item.product_name || 'Unknown'}` });
      }

      const currentStock = parseInt(prod.stock) || 0;
      if (currentStock < item.quantity) {
        return res.status(400).json({ success: false, message: `Insufficient stock for ${prod.product_name}. Available: ${currentStock}` });
      }
    }

    // 2. Create order
    const { data: order, error: orderError } = await supabase
      .from('orders')
      .insert([{
        user_id: userId,
        order_status,
        payment_status,
        total_amount,
        shipping_address,
        payment_method: payment_method || 'cod',
        estimated_delivery: estimatedDelivery,
        tracking_number: trackingNumber,
        delivery_partner: 'DoseCart Express'
      }])
      .select()
      .maybeSingle();

    if (orderError) throw orderError;

    // 3. Create order items & Update stock
    const orderItems = items.map(item => ({
      order_id: order.id,
      product_id: item.product_id || item.id,
      quantity: item.quantity,
      price: item.price_inr || item.price,
      product_name: item.product_name || item.name || 'Product'
    }));

    await supabase.from('order_items').insert(orderItems);

    for (const item of items) {
      const { data: prod } = await supabase.from('products').select('stock').eq('id', item.product_id || item.id).single();
      if (prod) {
        const newStock = Math.max(0, (parseInt(prod.stock) || 0) - item.quantity);
        await supabase.from('products').update({ stock: newStock }).eq('id', item.product_id || item.id);
      }
    }

    await supabase.from('cart').delete().eq('user_id', userId).catch(() => {});

    // 4. Send WhatsApp + Voice Call Notifications
    try {
      let addr = shipping_address;
      if (typeof addr === 'string') {
        try { addr = JSON.parse(addr); } catch {}
      }
      const customerName  = addr?.fullName || addr?.full_name || 'Valued Customer';
      const customerPhone = addr?.phone || addr?.telephone;

      if (customerPhone) {
        const { sendWhatsAppOrderConfirmation, makeOrderConfirmationCall } = require('../utils/notificationService');
        const shortOrderId = order.id.slice(0, 13).toUpperCase();
        const itemNames = items.map(i => i.product_name || i.name || 'Product').join(', ');
        const trackingLink = `https://dosecart.com/track/${order.id}`;

        // Fire WhatsApp + Call in parallel — never block the response
        Promise.allSettled([
          sendWhatsAppOrderConfirmation(customerName, shortOrderId, total_amount, itemNames, estimatedDelivery, customerPhone, trackingLink),
          makeOrderConfirmationCall(customerPhone, customerName),
        ]).then(results => {
          results.forEach((r, i) => {
            if (r.status === 'rejected') console.error(`⚠️ Notification ${i} failed:`, r.reason?.message);
          });
        });
      } else {
        console.warn('⚠️ WhatsApp Notification: No phone number found in shipping address');
      }
    } catch (notifyError) {
      console.error('⚠️ WhatsApp Notification Error:', notifyError.message);
    }

    res.status(201).json({
      success: true,
      order_id: order.id,
      tracking_number: trackingNumber
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get current user's orders
exports.getMyOrders = async (req, res, next) => {
  try {
    const { data, error } = await supabase
      .from('orders')
      .select(`*, order_items(*, products(name, image_url, category))`)
      .eq('user_id', req.user.id)
      .order('created_at', { ascending: false });

    if (error) throw error;
    res.json({ success: true, data: data || [] });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single order detail
exports.getOrderById = async (req, res, next) => {
  try {
    const orderId = req.params.id;

    // Validate UUID format to avoid wasting a DB round-trip
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!uuidRegex.test(orderId)) {
      return res.status(400).json({ success: false, message: 'Invalid order ID format' });
    }

    // NOTE: We do NOT join users(...) because public.users is not always exposed
    // via PostgREST schema cache. Customer info is stored in shipping_address JSON.
    const { data, error } = await supabase
      .from('orders')
      .select(`
        *,
        order_items (
          id,
          product_id,
          quantity,
          price,
          product_name,
          products (
            id,
            name,
            image_url,
            category,
            price
          )
        )
      `)
      .eq('id', orderId)
      .maybeSingle();

    if (error) {
      console.error('[getOrderById] Supabase error:', error.message);
      return res.status(500).json({ success: false, message: 'Database error fetching order', detail: error.message });
    }

    if (!data) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    // Authorization: user can only see their own orders; admin sees all
    if (data.user_id !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Unauthorized: this order does not belong to you' });
    }

    // Parse shipping_address if stored as JSON string
    let parsedOrder = { ...data };
    if (typeof parsedOrder.shipping_address === 'string') {
      try { parsedOrder.shipping_address = JSON.parse(parsedOrder.shipping_address); } catch {}
    }

    res.json({ success: true, order: parsedOrder });
  } catch (error) {
    console.error('[getOrderById] Unexpected error:', error.message);
    next(error);
  }
};

// @desc    Update order status (Admin)
exports.updateOrderStatus = async (req, res, next) => {
  try {
    const { 
      order_status, 
      payment_status, 
      tracking_status, 
      current_location, 
      estimated_delivery, 
      tracking_message 
    } = req.body;

    // 1. Fetch current order to check for changes
    const { data: oldOrder, error: fetchErr } = await supabase
      .from('orders')
      .select('*')
      .eq('id', req.params.id)
      .maybeSingle();

    if (fetchErr || !oldOrder) return res.status(404).json({ success: false, message: 'Order not found' });

    // 2. Update order in DB
    const updateData = {};
    if (order_status) updateData.order_status = order_status;
    if (payment_status) updateData.payment_status = payment_status;
    if (tracking_status) updateData.tracking_status = tracking_status;
    if (current_location !== undefined) updateData.current_location = current_location;
    if (estimated_delivery) updateData.estimated_delivery = estimated_delivery;
    if (tracking_message !== undefined) updateData.tracking_message = tracking_message;

    const { data, error } = await supabase
      .from('orders')
      .update(updateData)
      .eq('id', req.params.id)
      .select()
      .maybeSingle();

    if (error) throw error;

    // 3. Trigger Notifications if tracking changed
    const hasTrackingChanged = 
      (tracking_status && tracking_status !== oldOrder.tracking_status) ||
      (current_location !== undefined && current_location !== oldOrder.current_location);

    if (hasTrackingChanged) {
      // Extract phone from shipping_address since users() join is unavailable
      let notifyPhone = null;
      let notifyName = 'Customer';
      try {
        const addr = typeof oldOrder.shipping_address === 'string'
          ? JSON.parse(oldOrder.shipping_address)
          : oldOrder.shipping_address;
        notifyPhone = addr?.phone;
        notifyName = addr?.fullName || 'Customer';
      } catch {}

      if (notifyPhone) {
        const { sendWhatsAppTrackingUpdate } = require('../utils/notificationService');
        const shortId = (req.params.id || '').slice(0, 12).toUpperCase();
        const trackingLink = `https://dosecart.com/track/${req.params.id}`;
        
        await sendWhatsAppTrackingUpdate(
          notifyName,
          shortId,
          tracking_status || order_status || oldOrder.order_status,
          current_location || oldOrder.current_location,
          estimated_delivery || oldOrder.estimated_delivery,
          notifyPhone,
          trackingLink
        );
      }
    }

    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

// @desc    Get all orders (Admin)
exports.getAllOrders = async (req, res, next) => {
  try {
    const { status } = req.query;
    let query = supabase.from('orders').select('*').order('created_at', { ascending: false });
    if (status && status !== 'All') query = query.eq('order_status', status);
    const { data, error } = await query;
    if (error) throw error;
    res.json({ success: true, data: data || [] });
  } catch (error) {
    next(error);
  }
};

// @desc    Cancel order
exports.cancelOrder = async (req, res, next) => {
  try {
    const { data: order } = await supabase.from('orders').select('user_id, order_status').eq('id', req.params.id).maybeSingle();
    if (!order) return res.status(404).json({ success: false, message: 'Order not found' });
    if (order.user_id !== req.user.id && req.user.role !== 'admin') return res.status(403).json({ success: false, message: 'Unauthorized' });
    
    const { data, error } = await supabase.from('orders').update({ order_status: 'Cancelled' }).eq('id', req.params.id).select().maybeSingle();
    if (error) throw error;
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

// @desc    Generate Invoice PDF
exports.generateInvoice = async (req, res, next) => {
  try {
    const { data: order, error } = await supabase
      .from('orders')
      .select(`*, order_items(*, products(name, category, price))`)
      .eq('id', req.params.id)
      .maybeSingle();

    if (error || !order) return res.status(404).json({ success: false, message: 'Order not found' });

    const doc = new PDFDocument({ margin: 50, size: 'A4' });
    res.setHeader('Content-disposition', `attachment; filename="Invoice_${order.id.slice(0,8).toUpperCase()}.pdf"`);
    res.setHeader('Content-type', 'application/pdf');
    res.setHeader('Access-Control-Allow-Origin', '*'); 
    doc.pipe(res);

    // Header section
    doc.fillColor('#0284c7').fontSize(28).font('Helvetica-Bold').text('DoseCart', 50, 45);
    doc.fillColor('#10b981').fontSize(10).font('Helvetica-Bold').text('PREMIUM HEALTHCARE MARKETPLACE', 50, 75);
    
    doc.fillColor('#0f172a').fontSize(24).font('Helvetica-Bold').text('TAX INVOICE', 400, 45, { align: 'right' });
    doc.fillColor('#64748b').fontSize(10).font('Helvetica').text(`Invoice No: INV-${order.id.slice(0,8).toUpperCase()}`, 400, 75, { align: 'right' });
    
    doc.strokeColor('#e2e8f0').lineWidth(2).moveTo(50, 100).lineTo(545, 100).stroke();

    // Order Details
    doc.fillColor('#0f172a').fontSize(12).font('Helvetica-Bold').text('Order Details:', 50, 120);
    doc.fontSize(10).font('Helvetica').fillColor('#475569');
    doc.text(`Order ID: #${order.id.slice(0,8).toUpperCase()}`, 50, 140);
    doc.text(`Date: ${new Date(order.created_at).toLocaleDateString()}`, 50, 155);
    doc.text(`Payment Method: ${order.payment_method === 'ONLINE' || order.payment_method === 'online' ? 'Online Paid' : 'Cash on Delivery'}`, 50, 170);
    doc.text(`Status: ${order.order_status}`, 50, 185);

    // Billed To — parse shipping_address if stored as JSON string
    let addr = order.shipping_address;
    if (typeof addr === 'string') {
      try { addr = JSON.parse(addr); } catch { addr = {}; }
    }
    addr = addr || {};
    doc.fillColor('#0f172a').fontSize(12).font('Helvetica-Bold').text('Billed To:', 300, 120);
    doc.fontSize(10).font('Helvetica').fillColor('#475569');
    doc.text(`${addr.fullName || 'Customer'}`, 300, 140);
    doc.text(`Phone: ${addr.phone || 'N/A'}`, 300, 155);
    if (addr) {
      doc.text(`${addr.street}, ${addr.city}`, 300, 170);
      doc.text(`${addr.state} - ${addr.pincode}`, 300, 185);
    }

    doc.strokeColor('#e2e8f0').lineWidth(1).moveTo(50, 220).lineTo(545, 220).stroke();

    // Table Header
    const tableTop = 240;
    doc.rect(50, tableTop, 495, 30).fill('#f8fafc');
    doc.fillColor('#0f172a').fontSize(10).font('Helvetica-Bold');
    doc.text('Item Description', 60, tableTop + 10);
    doc.text('Qty', 350, tableTop + 10, { width: 30, align: 'center' });
    doc.text('Price', 390, tableTop + 10, { width: 60, align: 'right' });
    doc.text('Total', 460, tableTop + 10, { width: 75, align: 'right' });

    let y = tableTop + 40;
    let subtotal = 0;
    (order.order_items || []).forEach((item) => {
      const name = item.products?.name || item.product_name || 'Product';
      const qty = item.quantity || 1;
      const price = item.price || 0;
      const total = qty * price;
      subtotal += total;
      
      doc.fillColor('#334155').font('Helvetica').fontSize(10);
      doc.text(name, 60, y, { width: 280 });
      doc.text(qty.toString(), 350, y, { width: 30, align: 'center' });
      doc.text(`Rs. ${price.toFixed(2)}`, 390, y, { width: 60, align: 'right' });
      doc.text(`Rs. ${total.toFixed(2)}`, 460, y, { width: 75, align: 'right' });
      
      doc.strokeColor('#f1f5f9').lineWidth(1).moveTo(50, y + 20).lineTo(545, y + 20).stroke();
      y += 30;
    });

    // Totals
    y += 20;
    doc.fillColor('#0f172a').fontSize(10).font('Helvetica-Bold');
    doc.text('Subtotal:', 350, y, { width: 100, align: 'right' });
    doc.text(`Rs. ${subtotal.toFixed(2)}`, 460, y, { width: 75, align: 'right' });
    y += 20;
    
    // Check if total amount is different due to delivery charge
    const deliveryCharge = order.total_amount - subtotal;
    if (deliveryCharge > 0) {
      doc.text('Delivery Charge:', 350, y, { width: 100, align: 'right' });
      doc.text(`Rs. ${deliveryCharge.toFixed(2)}`, 460, y, { width: 75, align: 'right' });
      y += 20;
    }

    doc.rect(340, y, 205, 35).fill('#0f172a');
    doc.fillColor('#ffffff').fontSize(12).font('Helvetica-Bold');
    doc.text('GRAND TOTAL:', 350, y + 12, { width: 100, align: 'right' });
    doc.text(`Rs. ${parseFloat(order.total_amount).toFixed(2)}`, 460, y + 12, { width: 75, align: 'right' });

    // Footer
    doc.fillColor('#94a3b8').fontSize(9).font('Helvetica').text('Thank you for shopping with DoseCart. This is a computer generated invoice and does not require a signature.', 50, 750, { align: 'center' });

    doc.end();
  } catch (error) {
    next(error);
  }
};
