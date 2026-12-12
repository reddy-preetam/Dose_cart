require('dotenv').config();
const supabase = require('./config/supabase');

async function checkOrderItems() {
  console.log('Detecting all order_items columns...');
  
  // Possible column names to test one by one
  const candidates = [
    'price_at_purchase', 'unit_price', 'price', 'amount',
    'product_name', 'name', 'item_name',
    'subtotal', 'total',
    'discount', 'mrp', 'offer_price',
    'created_at', 'updated_at', 'status'
  ];

  const working = ['id', 'order_id', 'product_id', 'quantity'];
  
  for (const col of candidates) {
    const { error } = await supabase.from('order_items').select([...working, col].join(', ')).limit(1);
    if (!error) {
      working.push(col);
      console.log(`✅ Column exists: ${col}`);
    } else {
      console.log(`❌ Column missing: ${col} → ${error.message.split('\n')[0]}`);
    }
  }

  console.log('\nFINAL WORKING COLUMNS:', working.join(', '));

  // Also check orders.items column since order has items field
  console.log('\nChecking orders.items column (JSON stored items?)...');
  const { data: ord, error: ordErr } = await supabase.from('orders').select('id, items, order_status').limit(3);
  if (ordErr) {
    console.log('orders.items error:', ordErr.message);
  } else {
    console.log('orders.items sample:', JSON.stringify(ord?.map(o => ({ id: o.id.slice(0,8), status: o.order_status, items: o.items }))));
  }

  process.exit(0);
}

checkOrderItems().catch(e => { console.error(e); process.exit(1); });
