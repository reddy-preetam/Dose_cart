require('dotenv').config();
const supabase = require('./config/supabase');

async function testOrderById() {
  // Get the order ID from the URL in the screenshot: 78d12825-1281-4271-b8cc-bbca96b850ff
  const orderId = '78d12825-1281-4271-b8cc-bbca96b850ff';

  console.log(`Testing getOrderById query for: ${orderId}`);
  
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
    console.error('❌ QUERY ERROR:', error.message);
  } else if (!data) {
    console.log('❌ ORDER NOT FOUND for ID:', orderId);
    
    // Try to find any recent orders
    console.log('\nSearching for recent orders...');
    const { data: recent, error: rErr } = await supabase
      .from('orders')
      .select('id, order_status, created_at, user_id')
      .order('created_at', { ascending: false })
      .limit(5);
    
    if (rErr) {
      console.error('Recent orders error:', rErr.message);
    } else {
      console.log('Recent orders:', JSON.stringify(recent, null, 2));
    }
  } else {
    console.log('✅ ORDER FOUND!');
    console.log('  ID:', data.id);
    console.log('  Status:', data.order_status);
    console.log('  Total:', data.total_amount);
    console.log('  Items count:', data.order_items?.length);
    console.log('  User ID:', data.user_id);
  }

  process.exit(0);
}

testOrderById().catch(e => { console.error(e); process.exit(1); });
