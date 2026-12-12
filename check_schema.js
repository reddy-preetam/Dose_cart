require('dotenv').config();
const supabase = require('./config/supabase');

async function checkSchema() {
  console.log('Checking products table columns...');
  const { data, error } = await supabase.from('products').select('*').limit(1);
  if (error) {
    console.error('Error:', error.message);
    return;
  }
  if (data && data[0]) {
    console.log('PRODUCTS COLUMNS:', Object.keys(data[0]).join(', '));
  } else {
    console.log('No products found');
  }

  console.log('\nChecking orders table columns...');
  const { data: orders, error: oErr } = await supabase.from('orders').select('*').limit(1);
  if (oErr) {
    console.error('Orders Error:', oErr.message);
  } else if (orders && orders[0]) {
    console.log('ORDERS COLUMNS:', Object.keys(orders[0]).join(', '));
    console.log('SAMPLE ORDER STATUS:', orders[0].order_status);
    console.log('SAMPLE ORDER ID:', orders[0].id);
  }

  console.log('\nChecking order_items table columns...');
  const { data: items, error: iErr } = await supabase.from('order_items').select('*').limit(1);
  if (iErr) {
    console.error('order_items Error:', iErr.message);
  } else if (items && items[0]) {
    console.log('ORDER_ITEMS COLUMNS:', Object.keys(items[0]).join(', '));
  }

  // Test getOrderById query with actual order
  console.log('\nTesting full getOrderById query...');
  const { data: orderFull, error: fullErr } = await supabase
    .from('orders')
    .select(`
      *,
      order_items (
        id,
        product_id,
        quantity,
        price_at_purchase,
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
    .limit(1)
    .maybeSingle();

  if (fullErr) {
    console.error('Full query Error:', fullErr.message);
  } else if (orderFull) {
    console.log('Full query SUCCESS! Order ID:', orderFull.id);
    console.log('Order status:', orderFull.order_status);
    console.log('Items count:', orderFull.order_items?.length);
  } else {
    console.log('No orders found');
  }

  process.exit(0);
}

checkSchema().catch(e => { console.error(e); process.exit(1); });
