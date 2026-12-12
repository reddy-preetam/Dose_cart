const Razorpay = require('razorpay');
const crypto = require('crypto');
const supabase = require('../config/supabase');

// Initialize Razorpay client safely
let razorpay;
try {
  const keyId = process.env.RAZORPAY_KEY_ID || 'rzp_test_Spw5bjzO0j2RJK';
  const keySecret = process.env.RAZORPAY_KEY_SECRET || 'testsecret';
  razorpay = new Razorpay({
    key_id: keyId,
    key_secret: keySecret,
  });
  console.log('✅ Razorpay client initialized in membershipController');
} catch (err) {
  console.error('❌ Failed to initialize Razorpay in membershipController:', err.message);
}

const MEMBERSHIP_PRICE = 29900; // ₹299 in paise

// ─── GET MEMBERSHIP STATUS ────────────────────────────────────────────────────
const getMembership = async (req, res) => {
  try {
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ success: false, error: 'Unauthorized' });

    const { data: membership } = await supabase
      .from('memberships')
      .select('*')
      .eq('user_id', userId)
      .single();

    // Check expiry
    if (membership && membership.expires_at && new Date(membership.expires_at) < new Date()) {
      await supabase.from('memberships').update({ status: 'expired' }).eq('user_id', userId);
      membership.status = 'expired';
    }

    // Calculate savings if Gold member
    let savings = 0;
    if (membership?.status === 'active') {
      const { data: orders } = await supabase
        .from('orders')
        .select('total_amount')
        .eq('user_id', userId)
        .gte('created_at', membership.started_at);
      const totalSpent = (orders || []).reduce((s, o) => s + parseFloat(o.total_amount || 0), 0);
      savings = Math.round(totalSpent * 0.05 + (orders?.length || 0) * 50); // 5% extra + free delivery
    }

    res.json({
      success: true,
      membership: membership || null,
      is_gold: membership?.status === 'active' && membership?.plan === 'gold',
      savings,
    });
  } catch (err) {
    console.error('getMembership error:', err);
    res.status(500).json({ success: false, error: err.message });
  }
};

// ─── CREATE MEMBERSHIP ORDER ──────────────────────────────────────────────────
const createMembershipOrder = async (req, res) => {
  try {
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ success: false, error: 'Unauthorized' });

    const { data: existing } = await supabase
      .from('memberships')
      .select('status, expires_at')
      .eq('user_id', userId)
      .single();

    if (existing?.status === 'active' && new Date(existing.expires_at) > new Date()) {
      return res.status(400).json({ success: false, error: 'You already have an active Gold membership' });
    }

    const { data: user } = await supabase.from('users').select('full_name, email').eq('id', userId).single();

    const order = await razorpay.orders.create({
      amount: MEMBERSHIP_PRICE,
      currency: 'INR',
      receipt: `mem_${userId.slice(0, 8)}_${Date.now()}`,
      notes: { user_id: userId, plan: 'gold', type: 'membership' },
    });

    // Save pending payment
    await supabase.from('membership_payments').insert({
      user_id: userId,
      razorpay_order_id: order.id,
      amount: 299,
      status: 'pending',
      plan: 'gold',
    });

    res.json({
      success: true,
      order_id: order.id,
      amount: MEMBERSHIP_PRICE,
      currency: 'INR',
      key: process.env.RAZORPAY_KEY_ID,
      user: { name: user?.full_name || 'DoseCart Member', email: user?.email || '' },
    });
  } catch (err) {
    console.error('createMembershipOrder error:', err);
    res.status(500).json({ success: false, error: err.message });
  }
};

// ─── VERIFY MEMBERSHIP PAYMENT ────────────────────────────────────────────────
const verifyMembershipPayment = async (req, res) => {
  try {
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ success: false, error: 'Unauthorized' });

    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;

    // Verify signature
    const body = razorpay_order_id + '|' + razorpay_payment_id;
    const expectedSignature = crypto
      .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
      .update(body)
      .digest('hex');

    if (expectedSignature !== razorpay_signature) {
      return res.status(400).json({ success: false, error: 'Invalid payment signature' });
    }

    // Activate / renew membership
    const expiresAt = new Date();
    expiresAt.setFullYear(expiresAt.getFullYear() + 1);

    const { data: existing } = await supabase.from('memberships').select('id').eq('user_id', userId).single();

    let membership;
    if (existing) {
      const { data: updated } = await supabase
        .from('memberships')
        .update({ plan: 'gold', status: 'active', expires_at: expiresAt.toISOString(), started_at: new Date().toISOString() })
        .eq('user_id', userId)
        .select()
        .single();
      membership = updated;
    } else {
      const { data: created } = await supabase
        .from('memberships')
        .insert({ user_id: userId, plan: 'gold', status: 'active', expires_at: expiresAt.toISOString() })
        .select()
        .single();
      membership = created;
    }

    // Update payment record
    await supabase.from('membership_payments').update({
      razorpay_payment_id,
      razorpay_signature,
      status: 'captured',
      membership_id: membership.id,
    }).eq('razorpay_order_id', razorpay_order_id);

    // Award Gold Member badge achievement check
    const { data: goldBadge } = await supabase.from('achievements').select('id').eq('slug', 'gold_member').single();
    if (goldBadge) {
      await supabase.from('user_achievements').insert({ user_id: userId, achievement_id: goldBadge.id }).onConflict('user_id, achievement_id').ignore();
    }

    // Log reward history
    await supabase.from('reward_history').insert({
      user_id: userId,
      event_type: 'membership_activated',
      title: '👑 DoseCart Gold Activated!',
      description: 'Your Gold membership is now active. Enjoy premium benefits!',
      metadata: { expires_at: expiresAt.toISOString(), payment_id: razorpay_payment_id },
    });

    res.json({
      success: true,
      message: 'Gold membership activated successfully!',
      membership,
      expires_at: expiresAt.toISOString(),
    });
  } catch (err) {
    console.error('verifyMembershipPayment error:', err);
    res.status(500).json({ success: false, error: err.message });
  }
};

// ─── ADMIN: MEMBERSHIP STATS ──────────────────────────────────────────────────
const adminMembershipStats = async (req, res) => {
  try {
    const { data: active } = await supabase.from('memberships').select('*').eq('status', 'active');
    const { data: payments } = await supabase.from('membership_payments').select('amount').eq('status', 'captured');
    const totalRevenue = (payments || []).reduce((s, p) => s + parseFloat(p.amount || 0), 0);

    res.json({
      success: true,
      active_members: active?.length || 0,
      total_revenue: totalRevenue,
      memberships: active || [],
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
};

module.exports = { getMembership, createMembershipOrder, verifyMembershipPayment, adminMembershipStats };
