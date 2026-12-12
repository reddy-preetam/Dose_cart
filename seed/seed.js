// PharmaEase — Supabase Seed Script
// Run: node seed/seed.js

const supabase = require('../config/supabase');

const fs = require('fs');
const path = require('path');

const jsonPath = path.join(__dirname, '../../products_data.json');
const products = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));

async function seed() {
  console.log('\n🌱 Seeding PharmaEase database...\n');

  // Clear existing
  const { error: deleteError } = await supabase
    .from('products')
    .delete()
    .neq('name', '___BLOCKER___');

  if (deleteError) console.warn('⚠️  Could not clear table:', deleteError.message);
  else console.log('🗑️  Cleared products table');

  let baseId = 5000;
  const cleanProducts = products.map((p, idx) => ({
    id: baseId + idx,
    name: p.name,
    brand: p.brand,
    category: p.category,
    type: p.type,
    description: p.description,
    price: Number(p.price.toFixed(2)),
    mrp: Number(p.mrp.toFixed(2)),
    stock: p.stock,
    image_url: p.image_url,
    rating: p.rating,
    reviews: p.reviews,
    prescription_required: p.prescription_required
  }));

  // Insert in batches of 10
  let inserted = 0;
  for (let i = 0; i < cleanProducts.length; i += 10) {
    const batch = cleanProducts.slice(i, i + 10);
    const { error } = await supabase.from('products').insert(batch);
    if (error) {
      console.error(`❌ Batch ${Math.floor(i/10) + 1} failed:`, error.message);
    } else {
      inserted += batch.length;
      console.log(`✅ Inserted ${inserted}/${cleanProducts.length} products`);
    }
  }

  console.log(`\n🎉 Done! ${inserted} products seeded.`);
  console.log(`🔗 View: https://supabase.com/dashboard/project/pxefxzlszrctinyddshi/editor\n`);
}

seed().catch(console.error);
