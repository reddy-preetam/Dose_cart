const supabase = require('../config/supabase');

// ─── GET ALL ACHIEVEMENTS ─────────────────────────────────────────────────────
const getAchievements = async (req, res) => {
  try {
    const userId = req.user?.id;

    const { data: achievements, error } = await supabase.from('achievements').select('*').order('requirement_value');
    if (error) throw error;

    let userEarned = [];
    if (userId) {
      const { data: earned } = await supabase
        .from('user_achievements')
        .select('achievement_id, earned_at')
        .eq('user_id', userId);
      userEarned = earned || [];
    }

    const earnedMap = {};
    userEarned.forEach(e => { earnedMap[e.achievement_id] = e.earned_at; });

    const result = (achievements || []).map(ach => ({
      ...ach,
      earned: !!earnedMap[ach.id],
      earned_at: earnedMap[ach.id] || null,
    }));

    res.json({ success: true, achievements: result, earned_count: userEarned.length });
  } catch (err) {
    console.error('getAchievements error:', err);
    res.status(500).json({ success: false, error: err.message });
  }
};

// ─── GET ACTIVE CAMPAIGNS ─────────────────────────────────────────────────────
const getCampaigns = async (req, res) => {
  try {
    const { data: cashbackCampaigns } = await supabase
      .from('cashback_campaigns')
      .select('*')
      .eq('is_active', true)
      .order('min_order_amount');

    const { data: coinCampaigns } = await supabase
      .from('coin_campaigns')
      .select('*')
      .eq('is_active', true)
      .order('created_at', { ascending: false });

    res.json({
      success: true,
      cashback_campaigns: cashbackCampaigns || [],
      coin_campaigns: coinCampaigns || [],
    });
  } catch (err) {
    console.error('getCampaigns error:', err);
    res.status(500).json({ success: false, error: err.message });
  }
};

// ─── GET REWARD HISTORY ───────────────────────────────────────────────────────
const getRewardHistory = async (req, res) => {
  try {
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ success: false, error: 'Unauthorized' });

    const { data, error } = await supabase
      .from('reward_history')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(50);

    if (error) throw error;
    res.json({ success: true, history: data || [] });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
};

// ─── ADMIN: CREATE CASHBACK CAMPAIGN ─────────────────────────────────────────
const adminCreateCashbackCampaign = async (req, res) => {
  try {
    const { name, min_order_amount, cashback_amount, cashback_percent, max_cashback, description, end_date } = req.body;
    if (!name || !min_order_amount) return res.status(400).json({ success: false, error: 'name and min_order_amount required' });

    const { data, error } = await supabase.from('cashback_campaigns').insert({
      name, min_order_amount, cashback_amount, cashback_percent, max_cashback, description,
      end_date: end_date || null, is_active: true,
    }).select().single();

    if (error) throw error;
    res.json({ success: true, campaign: data });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
};

// ─── ADMIN: TOGGLE CAMPAIGN ───────────────────────────────────────────────────
const adminToggleCampaign = async (req, res) => {
  try {
    const { id } = req.params;
    const { is_active, type } = req.body;
    const table = type === 'coin' ? 'coin_campaigns' : 'cashback_campaigns';
    await supabase.from(table).update({ is_active }).eq('id', id);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
};

// ─── ADMIN: CREATE COIN CAMPAIGN ──────────────────────────────────────────────
const adminCreateCoinCampaign = async (req, res) => {
  try {
    const { name, multiplier, description, end_date } = req.body;
    const { data, error } = await supabase.from('coin_campaigns').insert({
      name, multiplier: multiplier || 2.0, description, end_date: end_date || null, is_active: true,
    }).select().single();
    if (error) throw error;
    res.json({ success: true, campaign: data });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
};

// ─── ADMIN: REWARDS ANALYTICS ─────────────────────────────────────────────────
const adminRewardsAnalytics = async (req, res) => {
  try {
    const { data: cashbacks } = await supabase.from('cashbacks').select('amount, status, created_at').eq('status', 'credited');
    const { data: dosecoins } = await supabase.from('dosecoins').select('total_coins, coins_earned, coins_redeemed');
    const { data: referrals } = await supabase.from('referrals').select('total_referrals, total_earnings');
    const { data: memberships } = await supabase.from('memberships').select('status').eq('status', 'active');

    const totalCashback = (cashbacks || []).reduce((s, c) => s + parseFloat(c.amount || 0), 0);
    const totalCoinsEarned = (dosecoins || []).reduce((s, d) => s + (d.coins_earned || 0), 0);
    const totalCoinsRedeemed = (dosecoins || []).reduce((s, d) => s + (d.coins_redeemed || 0), 0);
    const totalReferrals = (referrals || []).reduce((s, r) => s + (r.total_referrals || 0), 0);
    const totalReferralEarnings = (referrals || []).reduce((s, r) => s + parseFloat(r.total_earnings || 0), 0);

    res.json({
      success: true,
      analytics: {
        total_cashback_given: totalCashback,
        total_coins_earned: totalCoinsEarned,
        total_coins_redeemed: totalCoinsRedeemed,
        total_referrals: totalReferrals,
        total_referral_earnings: totalReferralEarnings,
        active_gold_members: memberships?.length || 0,
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
};

module.exports = {
  getAchievements, getCampaigns, getRewardHistory,
  adminCreateCashbackCampaign, adminToggleCampaign, adminCreateCoinCampaign, adminRewardsAnalytics,
};
