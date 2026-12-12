const supabase = require('./config/supabase');

async function checkDb() {
  try {
    const { data: orders, error } = await supabase
      .from('orders')
      .select('id, created_at, shipping_address, total_amount')
      .order('created_at', { ascending: false })
      .limit(5);

    if (error) throw error;
    console.log('Latest 5 orders:');
    console.log(JSON.stringify(orders, null, 2));

    const { data: users, error: userError } = await supabase
      .from('users')
      .select('id, full_name, phone, email')
      .limit(10);
    if (userError) throw userError;
    console.log('\nUsers in DB:');
    console.log(JSON.stringify(users, null, 2));

  } catch (err) {
    console.error('Error checking database:', err.message);
  }
}

checkDb();
