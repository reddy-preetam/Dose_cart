const supabase = require('./config/supabase');

async function checkIdType() {
  try {
    const { data, error } = await supabase.rpc('inspect_table_columns');
    
    if (error) {
      console.log('RPC check failed (expected if inspect_table_columns does not exist). Trying direct select...');
      
      // Let's check if we can insert a row with an integer ID or if it must be a UUID.
      const testIdInt = 99999;
      const { data: insertData, error: insertError } = await supabase
        .from('products')
        .insert({
          id: testIdInt,
          name: 'Test Temp Product',
          price: 10,
          mrp: 12,
          category: 'Test',
          brand: 'Test'
        })
        .select();

      if (insertError) {
        console.log('Inserting integer ID failed:', insertError.message);
        console.log('Let\'s check if it accepts UUID...');
        const testIdUuid = 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11';
        const { data: insertDataUuid, error: insertErrorUuid } = await supabase
          .from('products')
          .insert({
            id: testIdUuid,
            name: 'Test Temp Product UUID',
            price: 10,
            mrp: 12,
            category: 'Test',
            brand: 'Test'
          })
          .select();
        
        if (insertErrorUuid) {
          console.log('Inserting UUID ID failed too:', insertErrorUuid.message);
        } else {
          console.log('✅ Successfully inserted with UUID ID! Removing test row...');
          await supabase.from('products').delete().eq('id', testIdUuid);
        }
      } else {
        console.log('✅ Successfully inserted with integer ID! Removing test row...');
        await supabase.from('products').delete().eq('id', testIdInt);
      }
    } else {
      console.log('Columns metadata:', data);
    }
  } catch (err) {
    console.error('Error:', err.message);
  }
}

checkIdType();
