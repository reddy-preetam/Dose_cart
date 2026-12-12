const supabase = require('../config/supabase');

// ─── GET REFERRAL INFO ────────────────────────────────────────────────────────
const getReferral = async (req, res) => {
  try {
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ success: false, error: 'Unauthorized' });

    // Get or create referral record
    let { data: referral, error } = await supabase
      .from('referrals')
      .select('*')
      .eq('user_id', userId)
      .single();

    if (error || !referral) {
      const { data: user } = await supabase.from('users').select('full_name').eq('id', userId).single();
      const name = (user?.full_name || 'User').replace(/\s/g, '').toUpperCase().slice(0, 7);
      const code = `${name}${Math.floor(Math.random() * 9000 + 1000)}`;
      const { data: newRef } = await supabase
        .from('referrals')
        .insert({ user_id: userId, referral_code: code })
        .select()
        .single();
      referral = newRef;
    }

    // Get referral history
    const { data: history } = await supabase
      .from('referral_rewards')
      .select('*, referee:users!referral_rewards_referee_id_fkey(full_name, email)')
      .eq('referrer_id', userId)
      .order('created_at', { ascending: false });

    // Count successful referrals
    const { count: totalReferrals } = await supabase
      .from('referral_rewards')
      .select('*', { count: 'exact', head: true })
      .eq('referrer_id', userId)
      .eq('status', 'paid');

    res.json({
      success: true,
      referral: {
        ...referral,
        referral_link: `https://dosecart.in/ref/${referral?.referral_code}`,
        total_referrals: totalReferrals || 0,
      },
      history: history || [],
    });
  } catch (err) {
    console.error('getReferral error:', err);
    res.status(500).json({ success: false, error: err.message });
  }
};

// ─── APPLY REFERRAL CODE (called after signup) ────────────────────────────────
const applyReferralCode = async (req, res) => {
  try {
    const userId = req.user?.id;
    const { referral_code } = req.body;

    if (!userId) return res.status(401).json({ success: false, error: 'Unauthorized' });
    if (!referral_code) return res.status(400).json({ success: false, error: 'Referral code required' });

    // Check current user hasn't already used a referral code
    const { data: myReferral } = await supabase
      .from('referrals')
      .select('referred_by')
      .eq('user_id', userId)
      .single();

    if (myReferral?.referred_by) {
      return res.status(400).json({ success: false, error: 'Referral code already applied' });
    }

    // Find referrer
    const { data: referrerRef } = await supabase
      .from('referrals')
      .select('user_id, referral_code')
      .eq('referral_code', referral_code.toUpperCase())
      .single();

    if (!referrerRef) {
      return res.status(404).json({ success: false, error: 'Invalid referral code' });
    }

    if (referrerRef.user_id === userId) {
      return res.status(400).json({ success: false, error: 'You cannot use your own referral code' });
    }

    // Update my referral record to mark referred_by
    await supabase.from('referrals').update({ referred_by: referrerRef.user_id }).eq('user_id', userId);

    // Pay signup bonus: referrer ₹50, referee ₹50
    const { data: rr } = await supabase.from('referral_rewards').insert({
      referrer_id: referrerRef.user_id,
      referee_id: userId,
      reward_type: 'signup_bonus',
      referrer_reward: 50,
      referee_reward: 50,
      status: 'paid',
      paid_at: new Date().toISOString(),
    }).select().single();

    // Update referrer total_referrals & earnings
    const { data: refData } = await supabase.from('referrals').select('total_referrals, total_earnings').eq('user_id', referrerRef.user_id).single();
    if (refData) {
      await supabase.from('referrals').update({
        total_referrals: (refData.total_referrals || 0) + 1,
        total_earnings: parseFloat(refData.total_earnings || 0) + 50,
      }).eq('user_id', referrerRef.user_id);
    }

    // Credit ₹50 to referrer wallet
    const creditToWallet = async (uid, amount, desc) => {
      let { data: w } = await supabase.from('wallets').select('*').eq('user_id', uid).single();
      if (!w) {
        const { data: nw } = await supabase.from('wallets').insert({ user_id: uid }).select().single();
        w = nw;
      }
      const newBal = parseFloat(w.balance || 0) + amount;
      await supabase.from('wallets').update({ balance: newBal, total_earned: parseFloat(w.total_earned || 0) + amount, updated_at: new Date().toISOString() }).eq('user_id', uid);
      await supabase.from('wallet_transactions').insert({ user_id: uid, wallet_id: w.id, type: 'credit', source: 'referral', amount, description: desc, balance_after: newBal });
    };

    await creditToWallet(referrerRef.user_id, 50, `Referral signup bonus — new friend joined!`);
    await creditToWallet(userId, 50, `Welcome bonus — used referral code ${referral_code.toUpperCase()}`);

    res.json({
      success: true,
      message: 'Referral code applied! ₹50 bonus added to your wallet.',
      referrer_rewarded: 50,
      referee_rewarded: 50,
    });
  } catch (err) {
    console.error('applyReferralCode error:', err);
    res.status(500).json({ success: false, error: err.message });
  }
};

// ─── ADMIN: TOP REFERRERS ─────────────────────────────────────────────────────
const adminGetTopReferrers = async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('referrals')
      .select('*, users(full_name, email, phone)')
      .order('total_referrals', { ascending: false })
      .limit(50);

    if (error) throw error;
    res.json({ success: true, referrers: data || [] });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
};

module.exports = { getReferral, applyReferralCode, adminGetTopReferrers };
