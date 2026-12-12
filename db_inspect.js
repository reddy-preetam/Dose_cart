const supabase = require('./config/supabase');

async function inspectColumns() {
  try {
    // We can query the first product and print all its keys
    const { data: sample, error } = await supabase
      .from('products')
      .select('*')
      .limit(1);

    if (error) throw error;
    if (sample && sample.length > 0) {
      console.log('Product Keys:', Object.keys(sample[0]));
      console.log('Full Product Object:', sample[0]);
    } else {
      console.log('No products found to inspect.');
    }
  } catch (err) {
    console.error('Error inspecting columns:', err.message);
  }
}

inspectColumns();
