const supabase = require('./config/supabase');

async function getDetailedSchema() {
  try {
    // Querying Postgres information_schema via RPC or checking if we can get all column names
    // We can also query all products to see if any have other columns or if they're all the same.
    // Let's run a select that attempts to select some columns and see what fails or succeeds.
    const columnsToTest = [
      'id', 'name', 'brand', 'category', 'type', 'description', 
      'price', 'mrp', 'stock', 'rating', 'reviews', 
      'prescription_required', 'image_url', 'manufacturer', 
      'expiry_date', 'requires_prescription', 'created_at'
    ];
    
    console.log('Testing column existence in public.products table:');
    for (const col of columnsToTest) {
      const { data, error } = await supabase
        .from('products')
        .select(col)
        .limit(1);
      
      if (error) {
        console.log(`❌ Column "${col}" does NOT exist. Error:`, error.message);
      } else {
        console.log(`✅ Column "${col}" exists!`);
      }
    }
  } catch (err) {
    console.error('Error:', err.message);
  }
}

getDetailedSchema();
