const supabase = require('../config/supabase');

// Protect routes - verify Supabase JWT token
const protect = async (req, res, next) => {
  let token;

  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    token = req.headers.authorization.split(' ')[1];
  }

  if (!token) {
    return res.status(401).json({ success: false, message: 'Not authorized, token missing' });
  }

  try {
    // 1. Verify token with Supabase
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);

    if (authError || !user) {
      return res.status(401).json({ success: false, message: 'Invalid or expired session' });
    }

    // 2. Fetch user profile from public.users table (use maybeSingle to avoid crash)
    const { data: profile, error: profileError } = await supabase
      .from('users')
      .select('id, email, full_name, phone, role')
      .eq('id', user.id)
      .maybeSingle();

    if (profileError) {
      console.error('Profile fetch error:', profileError.message);
    }

    // If no profile found, create a minimal fallback from auth.users metadata
    const userProfile = profile || {
      id: user.id,
      email: user.email,
      full_name: user.user_metadata?.full_name || 'User',
      phone: user.user_metadata?.phone || '',
      role: user.user_metadata?.role || 'customer',
    };

    // Add user data to request object
    req.user = userProfile;
    req.token = token;
    next();
  } catch (error) {
    console.error('Auth Middleware Error:', error.message);
    return res.status(500).json({ success: false, message: 'Server authentication error' });
  }
};

// Admin only - check user role
const adminOnly = (req, res, next) => {
  if (req.user && req.user.role === 'admin') {
    next();
  } else {
    res.status(403).json({ success: false, message: 'Access denied: Admin role required' });
  }
};

module.exports = { protect, adminOnly };
