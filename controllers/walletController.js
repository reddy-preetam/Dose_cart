const supabase = require('../config/supabase');

// ─── CASHBACK RULES ───────────────────────────────────────────────────────────
const CASHBACK_TIERS = [
  { min: 2000, amount: 150 },
  { min: 1000, amount: 75 },
  { min: 500, amount: 25 },
];

const COINS_PER_RUPEE = 0.1;       // ₹100 = 10 coins
const COINS_TO_RUPEE = 0.1;        // 100 coins = ₹10
const FIRST_ORDER_BONUS_COINS = 50;

// ─── GET WALLET ───────────────────────────────────────────────────────────────
const getWallet = async (req, res) => {
  try {
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ success: false, error: 'Unauthorized' });

    // Get or create wallet
    let { data: wallet, error } = await supabase
      .from('wallets')
      .select('*')
      .eq('user_id', userId)
      .single();

    if (error || !wallet) {
      const { data: newWallet, error: createErr } = await supabase
        .from('wallets')
        .insert({ user_id: userId })
        .select()
        .single();
      if (createErr) throw createErr;
      wallet = newWallet;
    }

    // Get dosecoins
    let { data: coins } = await supabase
      .from('dosecoins')
      .select('*')
      .eq('user_id', userId)
      .single();

    if (!coins) {
      const { data: newCoins } = await supabase
        .from('dosecoins')
        .insert({ user_id: userId })
        .select()
        .single();
      coins = newCoins || { total_coins: 0, coins_earned: 0, coins_redeemed: 0 };
    }

    // Get pending cashbacks
    const { data: pendingCashbacks } = await supabase
      .from('cashbacks')
      .select('amount')
      .eq('user_id', userId)
      .eq('status', 'pending');

    const cashbackPending = pendingCashbacks?.reduce((sum, c) => sum + parseFloat(c.amount), 0) || 0;

    // Get referral earnings
    const { data: referral } = await supabase
      .from('referrals')
      .select('total_earnings')
      .eq('user_id', userId)
      .single();

    res.json({
      success: true,
      wallet: {
        ...wallet,
        cashback_pending: cashbackPending,
        referral_earnings: referral?.total_earnings || 0,
      },
      dosecoins: coins,
    });
  } catch (err) {
    console.error('getWallet error:', err);
    res.status(500).json({ success: false, error: err.message });
  }
};

// ─── GET TRANSACTIONS ─────────────────────────────────────────────────────────
const getTransactions = async (req, res) => {
  try {
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ success: false, error: 'Unauthorized' });

    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const offset = (page - 1) * limit;

    const { data, error, count } = await supabase
      .from('wallet_transactions')
      .select('*', { count: 'exact' })
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);

    if (error) throw error;

    // Also get coin transactions
    const { data: coinTxns } = await supabase
      .from('dosecoin_transactions')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(20);

    res.json({
      success: true,
      transactions: data || [],
      coin_transactions: coinTxns || [],
      total: count,
      page,
    });
  } catch (err) {
    console.error('getTransactions error:', err);
    res.status(500).json({ success: false, error: err.message });
  }
};

// ─── CREDIT WALLET ────────────────────────────────────────────────────────────
const creditWallet = async (req, res) => {
  try {
    const { user_id, amount, source, description, order_id } = req.body;
    const targetUserId = user_id || req.user?.id;

    if (!targetUserId || !amount || !source) {
      return res.status(400).json({ success: false, error: 'user_id, amount, source required' });
    }

    // Upsert wallet
    let { data: wallet } = await supabase
      .from('wallets')
      .select('*')
      .eq('user_id', targetUserId)
      .single();

    if (!wallet) {
      const { data: w } = await supabase
        .from('wallets')
        .insert({ user_id: targetUserId })
        .select()
        .single();
      wallet = w;
    }

    const newBalance = parseFloat(wallet.balance || 0) + parseFloat(amount);
    const newTotalEarned = parseFloat(wallet.total_earned || 0) + parseFloat(amount);

    const { data: updatedWallet, error: updateErr } = await supabase
      .from('wallets')
      .update({
        balance: newBalance,
        total_earned: newTotalEarned,
        updated_at: new Date().toISOString()
      })
      .eq('user_id', targetUserId)
      .select()
      .single();

    if (updateErr) throw updateErr;

    // Log transaction
    await supabase.from('wallet_transactions').insert({
      user_id: targetUserId,
      wallet_id: wallet.id,
      type: 'credit',
      source,
      amount,
      description: description || `${source} credit`,
      order_id: order_id || null,
      balance_after: newBalance,
    });

    // Log reward history
    await supabase.from('reward_history').insert({
      user_id: targetUserId,
      event_type: 'wallet_credit',
      title: `₹${amount} Credited`,
      description: description || `${source} credit`,
      balance_delta: amount,
      metadata: { source, order_id },
    });

    res.json({ success: true, wallet: updatedWallet, new_balance: newBalance });
  } catch (err) {
    console.error('creditWallet error:', err);
    res.status(500).json({ success: false, error: err.message });
  }
};

// ─── USE WALLET AT CHECKOUT ───────────────────────────────────────────────────
const useWalletAtCheckout = async (req, res) => {
  try {
    const userId = req.user?.id;
    const { use_wallet, use_coins, wallet_amount, coins_amount, order_total } = req.body;

    if (!userId) return res.status(401).json({ success: false, error: 'Unauthorized' });

    let deductions = { wallet_used: 0, coins_used: 0, coins_count: 0, final_amount: parseFloat(order_total) };

    const { data: wallet } = await supabase.from('wallets').select('*').eq('user_id', userId).single();
    const { data: coins } = await supabase.from('dosecoins').select('*').eq('user_id', userId).single();

    if (use_wallet && wallet_amount > 0 && wallet) {
      const walletDeduct = Math.min(parseFloat(wallet_amount), parseFloat(wallet.balance), deductions.final_amount);
      if (walletDeduct > 0) {
        const newBal = parseFloat(wallet.balance) - walletDeduct;
        const newRedeemed = parseFloat(wallet.total_redeemed || 0) + walletDeduct;
        await supabase.from('wallets').update({ balance: newBal, total_redeemed: newRedeemed, updated_at: new Date().toISOString() }).eq('user_id', userId);
        await supabase.from('wallet_transactions').insert({
          user_id: userId, wallet_id: wallet.id, type: 'debit', source: 'order_payment',
          amount: walletDeduct, description: 'Used at checkout', balance_after: newBal,
        });
        deductions.wallet_used = walletDeduct;
        deductions.final_amount -= walletDeduct;
      }
    }

    if (use_coins && coins_amount > 0 && coins) {
      const maxCoinsValue = Math.min(parseFloat(coins_amount), coins.total_coins * COINS_TO_RUPEE, deductions.final_amount);
      const coinsToRedeem = Math.ceil(maxCoinsValue / COINS_TO_RUPEE);
      if (coinsToRedeem > 0 && coins.total_coins >= coinsToRedeem) {
        const newTotal = coins.total_coins - coinsToRedeem;
        const newRedeemed = (coins.coins_redeemed || 0) + coinsToRedeem;
        await supabase.from('dosecoins').update({ total_coins: newTotal, coins_redeemed: newRedeemed, updated_at: new Date().toISOString() }).eq('user_id', userId);
        await supabase.from('dosecoin_transactions').insert({
          user_id: userId, type: 'redeem', coins: -coinsToRedeem, description: 'Redeemed at checkout',
        });
        deductions.coins_used = maxCoinsValue;
        deductions.coins_count = coinsToRedeem;
        deductions.final_amount -= maxCoinsValue;
      }
    }

    deductions.final_amount = Math.max(1, Math.round(deductions.final_amount));

    res.json({ success: true, deductions });
  } catch (err) {
    console.error('useWalletAtCheckout error:', err);
    res.status(500).json({ success: false, error: err.message });
  }
};

// ─── PROCESS POST-ORDER REWARDS ───────────────────────────────────────────────
const processOrderRewards = async (userId, orderId, orderAmount, isFirstOrder = false) => {
  try {
    // Check for active coin campaign (double coins, etc.)
    const { data: campaigns } = await supabase
      .from('coin_campaigns')
      .select('multiplier')
      .eq('is_active', true)
      .lte('start_date', new Date().toISOString())
      .or(`end_date.is.null,end_date.gte.${new Date().toISOString()}`);

    const multiplier = campaigns && campaigns.length > 0 ? parseFloat(campaigns[0].multiplier) : 1;

    // Check if user is Gold member (double coins benefit)
    const { data: membership } = await supabase
      .from('memberships')
      .select('plan, status')
      .eq('user_id', userId)
      .eq('status', 'active')
      .single();

    const isGold = membership?.plan === 'gold';
    const goldMultiplier = isGold ? 2 : 1;

    // Award DoseCoins: ₹100 = 10 coins
    let coinsEarned = Math.floor((parseFloat(orderAmount) / 100) * 10 * multiplier * goldMultiplier);
    if (isFirstOrder) coinsEarned += FIRST_ORDER_BONUS_COINS;

    // Update dosecoins
    const { data: existing } = await supabase.from('dosecoins').select('*').eq('user_id', userId).single();
    if (existing) {
      await supabase.from('dosecoins').update({
        total_coins: existing.total_coins + coinsEarned,
        coins_earned: existing.coins_earned + coinsEarned,
        last_earned_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      }).eq('user_id', userId);
    } else {
      await supabase.from('dosecoins').insert({
        user_id: userId, total_coins: coinsEarned, coins_earned: coinsEarned, last_earned_at: new Date().toISOString(),
      });
    }

    await supabase.from('dosecoin_transactions').insert({
      user_id: userId, type: isFirstOrder ? 'bonus' : 'earn', coins: coinsEarned,
      order_id: orderId, description: isFirstOrder ? `First order bonus + ${coinsEarned - FIRST_ORDER_BONUS_COINS} coins` : `Earned from order`,
      expiry_date: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString(),
    });

    // Calculate cashback
    const amount = parseFloat(orderAmount);
    let cashbackAmount = 0;
    let campaignId = null;

    // Check active cashback campaigns from DB first
    const { data: cashbackCampaigns } = await supabase
      .from('cashback_campaigns')
      .select('*')
      .eq('is_active', true)
      .lte('min_order_amount', amount)
      .order('min_order_amount', { ascending: false })
      .limit(1);

    if (cashbackCampaigns && cashbackCampaigns.length > 0) {
      const campaign = cashbackCampaigns[0];
      cashbackAmount = campaign.cashback_amount || (amount * (campaign.cashback_percent / 100));
      if (campaign.max_cashback) cashbackAmount = Math.min(cashbackAmount, campaign.max_cashback);
      campaignId = campaign.id;
      if (isGold) cashbackAmount = cashbackAmount * 1.05; // Gold: extra 5% cashback
      cashbackAmount = Math.round(cashbackAmount * 100) / 100;
    }

    if (cashbackAmount > 0) {
      const { data: cb } = await supabase.from('cashbacks').insert({
        user_id: userId, order_id: orderId, campaign_id: campaignId,
        amount: cashbackAmount, status: 'pending',
      }).select().single();

      // Auto-credit cashback to wallet (pending -> credited after 2 days in production; here we credit immediately)
      await supabase.from('cashbacks').update({ status: 'credited', credited_at: new Date().toISOString() }).eq('id', cb.id);

      // Credit wallet
      const { data: wallet } = await supabase.from('wallets').select('*').eq('user_id', userId).single();
      if (wallet) {
        const newBal = parseFloat(wallet.balance) + cashbackAmount;
        await supabase.from('wallets').update({ balance: newBal, total_earned: parseFloat(wallet.total_earned || 0) + cashbackAmount, updated_at: new Date().toISOString() }).eq('user_id', userId);
        await supabase.from('wallet_transactions').insert({
          user_id: userId, wallet_id: wallet.id, type: 'credit', source: 'cashback',
          amount: cashbackAmount, description: `Cashback from order #${orderId?.slice(0,8)?.toUpperCase()}`,
          order_id: orderId, balance_after: newBal,
        });
      }
    }

    // Check referral: first order reward
    const { data: referral } = await supabase.from('referrals').select('referred_by').eq('user_id', userId).single();
    if (referral?.referred_by && isFirstOrder) {
      // Check if first_order_bonus already paid
      const { data: existingReward } = await supabase
        .from('referral_rewards')
        .select('id')
        .eq('referee_id', userId)
        .eq('reward_type', 'first_order_bonus')
        .single();

      if (!existingReward) {
        // Pay referrer ₹100, referee ₹50
        const { data: rr } = await supabase.from('referral_rewards').insert({
          referrer_id: referral.referred_by, referee_id: userId,
          reward_type: 'first_order_bonus', referrer_reward: 100, referee_reward: 50,
          status: 'paid', order_id: orderId, paid_at: new Date().toISOString(),
        }).select().single();

        // Credit referrer
        const { data: refWallet } = await supabase.from('wallets').select('*').eq('user_id', referral.referred_by).single();
        if (refWallet) {
          const newBal = parseFloat(refWallet.balance) + 100;
          await supabase.from('wallets').update({ balance: newBal, total_earned: parseFloat(refWallet.total_earned || 0) + 100, updated_at: new Date().toISOString() }).eq('user_id', referral.referred_by);
          await supabase.from('wallet_transactions').insert({ user_id: referral.referred_by, wallet_id: refWallet.id, type: 'credit', source: 'referral', amount: 100, description: 'Referral reward — Friend placed first order', balance_after: newBal });
          // Update referral total earnings
          const { data: refData } = await supabase.from('referrals').select('total_earnings').eq('user_id', referral.referred_by).single();
          if (refData) await supabase.from('referrals').update({ total_earnings: parseFloat(refData.total_earnings || 0) + 100 }).eq('user_id', referral.referred_by);
        }

        // Credit referee ₹50
        const { data: refeeWallet } = await supabase.from('wallets').select('*').eq('user_id', userId).single();
        if (refeeWallet) {
          const newBal2 = parseFloat(refeeWallet.balance) + 50;
          await supabase.from('wallets').update({ balance: newBal2, total_earned: parseFloat(refeeWallet.total_earned || 0) + 50, updated_at: new Date().toISOString() }).eq('user_id', userId);
          await supabase.from('wallet_transactions').insert({ user_id: userId, wallet_id: refeeWallet.id, type: 'credit', source: 'referral', amount: 50, description: 'Welcome bonus from referral', balance_after: newBal2 });
        }
      }
    }

    // Check achievements
    await checkAndAwardAchievements(userId, orderId, orderAmount);

    return { coinsEarned, cashbackAmount };
  } catch (err) {
    console.error('processOrderRewards error:', err);
  }
};

// ─── CHECK ACHIEVEMENTS ───────────────────────────────────────────────────────
const checkAndAwardAchievements = async (userId, orderId, orderAmount) => {
  try {
    const { data: achievements } = await supabase.from('achievements').select('*');
    const { data: earned } = await supabase.from('user_achievements').select('achievement_id').eq('user_id', userId);
    const earnedIds = new Set((earned || []).map(e => e.achievement_id));

    for (const ach of (achievements || [])) {
      if (earnedIds.has(ach.id)) continue;

      let qualifies = false;

      if (ach.requirement_type === 'first_order') {
        const { count } = await supabase.from('orders').select('*', { count: 'exact', head: true }).eq('user_id', userId);
        qualifies = count === 1;
      } else if (ach.requirement_type === 'order_count') {
        const { count } = await supabase.from('orders').select('*', { count: 'exact', head: true }).eq('user_id', userId);
        qualifies = count >= ach.requirement_value;
      } else if (ach.requirement_type === 'spend_amount') {
        const { data: orders } = await supabase.from('orders').select('total_amount').eq('user_id', userId);
        const total = (orders || []).reduce((s, o) => s + parseFloat(o.total_amount || 0), 0);
        qualifies = total >= ach.requirement_value;
      } else if (ach.requirement_type === 'referral_count') {
        const { count } = await supabase.from('referral_rewards').select('*', { count: 'exact', head: true }).eq('referrer_id', userId);
        qualifies = count >= ach.requirement_value;
      } else if (ach.requirement_type === 'membership') {
        const { data: mem } = await supabase.from('memberships').select('id').eq('user_id', userId).eq('status', 'active').single();
        qualifies = !!mem;
      }

      if (qualifies) {
        await supabase.from('user_achievements').insert({ user_id: userId, achievement_id: ach.id });
        if (ach.coin_reward > 0) {
          const { data: dc } = await supabase.from('dosecoins').select('*').eq('user_id', userId).single();
          if (dc) {
            await supabase.from('dosecoins').update({ total_coins: dc.total_coins + ach.coin_reward, coins_earned: dc.coins_earned + ach.coin_reward, updated_at: new Date().toISOString() }).eq('user_id', userId);
            await supabase.from('dosecoin_transactions').insert({ user_id: userId, type: 'bonus', coins: ach.coin_reward, description: `Badge Reward: ${ach.name}` });
          }
        }
        await supabase.from('reward_history').insert({ user_id: userId, event_type: 'badge_earned', title: `🏆 ${ach.name} Badge Earned!`, description: ach.description, coins_delta: ach.coin_reward, metadata: { achievement_id: ach.id } });
      }
    }
  } catch (err) {
    console.error('checkAndAwardAchievements error:', err);
  }
};

// ─── ADMIN: GET ALL WALLET TRANSACTIONS ───────────────────────────────────────
const adminGetAllTransactions = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = 50;
    const offset = (page - 1) * limit;

    const { data, count, error } = await supabase
      .from('wallet_transactions')
      .select('*, users(full_name, email)', { count: 'exact' })
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);

    if (error) throw error;
    res.json({ success: true, transactions: data, total: count, page });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
};

// ─── ADMIN: CREDIT COINS TO USER ─────────────────────────────────────────────
const adminCreditCoins = async (req, res) => {
  try {
    const { user_id, coins, reason } = req.body;
    if (!user_id || !coins) return res.status(400).json({ success: false, error: 'user_id and coins required' });

    const { data: dc } = await supabase.from('dosecoins').select('*').eq('user_id', user_id).single();
    if (dc) {
      await supabase.from('dosecoins').update({ total_coins: dc.total_coins + parseInt(coins), coins_earned: dc.coins_earned + parseInt(coins), updated_at: new Date().toISOString() }).eq('user_id', user_id);
    } else {
      await supabase.from('dosecoins').insert({ user_id, total_coins: parseInt(coins), coins_earned: parseInt(coins) });
    }
    await supabase.from('dosecoin_transactions').insert({ user_id, type: 'bonus', coins: parseInt(coins), description: reason || 'Admin bonus coins' });
    res.json({ success: true, message: `${coins} DoseCoins credited to user` });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
};

const processRewards = async (req, res) => {
  try {
    const userId = req.user?.id || req.body.user_id;
    const { order_id, order_amount } = req.body;
    if (!userId || !order_id || !order_amount) {
      return res.status(400).json({ success: false, error: 'userId, order_id, order_amount are required' });
    }

    const { count } = await supabase
      .from('orders')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', userId);

    const isFirstOrder = count === 1 || count === 0;

    const result = await processOrderRewards(userId, order_id, order_amount, isFirstOrder);
    res.json({ success: true, ...result });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
};

module.exports = {
  getWallet, getTransactions, creditWallet, useWalletAtCheckout,
  processOrderRewards, adminGetAllTransactions, adminCreditCoins, processRewards
};
