const supabase = require('./config/supabase');

async function inspectTableSchema() {
  try {
    const { data, error } = await supabase.rpc('inspect_table', { table_name: 'products' });
    
    if (error) {
      console.log('inspect_table RPC not available, querying via direct query using postgres schema table...');
      
      // Let's run a select query to see what keys are in products by fetching multiple items or just running a system query if possible
      // Actually, let's query the supabase API or inspect the products table keys by fetching the first 5 items to see if some items have other fields
      const { data: products, error: fetchError } = await supabase
        .from('products')
        .select('*')
        .limit(5);

      if (fetchError) throw fetchError;
      console.log('Keys of products in DB:', Object.keys(products[0] || {}));
      console.log('Sample product:', products[0]);
    } else {
      console.log('Table schema columns:', data);
    }
  } catch (err) {
    console.error('Error:', err.message);
  }
}

inspectTableSchema();
