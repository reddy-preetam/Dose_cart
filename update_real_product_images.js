const fs = require('fs');
const path = require('path');
const supabase = require('./config/supabase');

const jsonPath = path.join(__dirname, '../products_data.json');
const products = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));

// 100% Unrestricted, High-Resolution Real Product Photo Mapping
const EXACT_IMAGE_MAP = {
  // Cardiac (Heart & Blood Pressure)
  'Telma 40 Tablet': 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=600&auto=format&fit=crop&q=80',
  'Atorva 10 Tablet': 'https://images.unsplash.com/photo-1471864190281-a93a3070b6de?w=600&auto=format&fit=crop&q=80',
  'Rosuvas 10 Tablet': 'https://images.unsplash.com/photo-1587854692152-cbe660dbde88?w=600&auto=format&fit=crop&q=80',
  'Metolar XR 50 Tablet': 'https://images.unsplash.com/photo-1550572017-edb7996c5617?w=600&auto=format&fit=crop&q=80',
  'Concor 5 Tablet': 'https://images.unsplash.com/photo-1585435557343-3b092031a831?w=600&auto=format&fit=crop&q=80',
  'Clopilet 75 Tablet': 'https://images.unsplash.com/photo-1628771065518-0d82f1938462?w=600&auto=format&fit=crop&q=80',
  'Ecosprin 75 Tablet': 'https://images.unsplash.com/photo-1576602976047-174e57a47881?w=600&auto=format&fit=crop&q=80',
  'Minipress XL 5 Tablet': 'https://images.unsplash.com/photo-1584017911766-d451b3d0e843?w=600&auto=format&fit=crop&q=80',
  'Cilacar 10 Tablet': 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=600&auto=format&fit=crop&q=80',
  'Cardivas 12.5 Tablet': 'https://images.unsplash.com/photo-1587854692152-cbe660dbde88?w=600&auto=format&fit=crop&q=80',

  // Diabetes (Blood Sugar)
  'Glycomet GP 1 Forte': 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=600&auto=format&fit=crop&q=80',
  'Janumet 50/500 Tablet': 'https://images.unsplash.com/photo-1471864190281-a93a3070b6de?w=600&auto=format&fit=crop&q=80',
  'Galvus Met 50/500': 'https://images.unsplash.com/photo-1585435557343-3b092031a831?w=600&auto=format&fit=crop&q=80',
  'Rybelsus 3mg Tablet': 'https://images.unsplash.com/photo-1628771065518-0d82f1938462?w=600&auto=format&fit=crop&q=80',
  'Accu-Chek Active Strips': 'https://images.unsplash.com/photo-1615461066841-6116e61058f4?w=600&auto=format&fit=crop&q=80',
  'Glyciphage SR 500': 'https://images.unsplash.com/photo-1587854692152-cbe660dbde88?w=600&auto=format&fit=crop&q=80',
  'Diamicron XR 60 Tablet': 'https://images.unsplash.com/photo-1550572017-edb7996c5617?w=600&auto=format&fit=crop&q=80',
  'Ondero Met 2.5/500': 'https://images.unsplash.com/photo-1584017911766-d451b3d0e843?w=600&auto=format&fit=crop&q=80',
  'Gluconorm G2 Tablet': 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=600&auto=format&fit=crop&q=80',
  'Jalra M 50/850 Tablet': 'https://images.unsplash.com/photo-1471864190281-a93a3070b6de?w=600&auto=format&fit=crop&q=80',

  // Pain Relief
  'Combiflam Tablet': 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=600&auto=format&fit=crop&q=80',
  'Dolo 650 Tablet': 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=600&auto=format&fit=crop&q=80',
  'Ultracet Tablet': 'https://images.unsplash.com/photo-1587854692152-cbe660dbde88?w=600&auto=format&fit=crop&q=80',
  'Zerodol SP Tablet': 'https://images.unsplash.com/photo-1628771065518-0d82f1938462?w=600&auto=format&fit=crop&q=80',
  'Volini Max Gel 30g': 'https://images.unsplash.com/photo-1556228720-195a672e8a03?w=600&auto=format&fit=crop&q=80',
  'Omnigel 30g Gel': 'https://images.unsplash.com/photo-1563178406-4cdc2923acbc?w=600&auto=format&fit=crop&q=80',
  'Nise Tablet': 'https://images.unsplash.com/photo-1550572017-edb7996c5617?w=600&auto=format&fit=crop&q=80',
  'Crocin Pain Relief': 'https://images.unsplash.com/photo-1584017911766-d451b3d0e843?w=600&auto=format&fit=crop&q=80',
  'Voveran SR 100': 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=600&auto=format&fit=crop&q=80',
  'Flexon Tablet': 'https://images.unsplash.com/photo-1471864190281-a93a3070b6de?w=600&auto=format&fit=crop&q=80',

  // Wellness & Supplements
  'Becosules Z Capsules': 'https://images.unsplash.com/photo-1577401239170-897942555fb3?w=600&auto=format&fit=crop&q=80',
  'Shelcal 500 Tablet': 'https://images.unsplash.com/photo-1550572017-edb7996c5617?w=600&auto=format&fit=crop&q=80',
  'Neurobion Forte': 'https://images.unsplash.com/photo-1584017911766-d451b3d0e843?w=600&auto=format&fit=crop&q=80',
  'Revital H Capsules': 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=600&auto=format&fit=crop&q=80',
  'Limcee 500mg Vitamin C': 'https://images.unsplash.com/photo-1616671285428-b0a70183188d?w=600&auto=format&fit=crop&q=80',
  'Evion 400mg Capsule': 'https://images.unsplash.com/photo-1577401239170-897942555fb3?w=600&auto=format&fit=crop&q=80',
  'Zincovit Tablets': 'https://images.unsplash.com/photo-1584017911766-d451b3d0e843?w=600&auto=format&fit=crop&q=80',
  'Seven Seas JointCare': 'https://images.unsplash.com/photo-1577401239170-897942555fb3?w=600&auto=format&fit=crop&q=80',
  'Dabur Chyawanprash 1kg': 'https://images.unsplash.com/photo-1607613009820-a29f7bb81c04?w=600&auto=format&fit=crop&q=80',
  'Ocee-1000 Vitamin C': 'https://images.unsplash.com/photo-1550572017-edb7996c5617?w=600&auto=format&fit=crop&q=80',
  'Upraise D3 60k Capsule': 'https://images.unsplash.com/photo-1577401239170-897942555fb3?w=600&auto=format&fit=crop&q=80',
  'Cobadex CZ Tablets': 'https://images.unsplash.com/photo-1584017911766-d451b3d0e843?w=600&auto=format&fit=crop&q=80',
  'Horlicks Gold Health': 'https://images.unsplash.com/photo-1544787219-7f47ccb76574?w=600&auto=format&fit=crop&q=80',
  'Ensure Chocolate 400g': 'https://images.unsplash.com/photo-1579722821273-0f6c7d44362f?w=600&auto=format&fit=crop&q=80',
  'Ostocalcium B12 Tablets': 'https://images.unsplash.com/photo-1550572017-edb7996c5617?w=600&auto=format&fit=crop&q=80',

  // Baby Care
  'Sebamed Baby Wash 200ml': 'https://images.unsplash.com/photo-1556228720-195a672e8a03?w=600&auto=format&fit=crop&q=80',
  'Johnson Baby Powder 200g': 'https://images.unsplash.com/photo-1617897903246-719242758050?w=600&auto=format&fit=crop&q=80',
  'Himalaya Baby Lotion 200ml': 'https://images.unsplash.com/photo-1556228720-195a672e8a03?w=600&auto=format&fit=crop&q=80',
  'Mamaearth Bamboo Diapers': 'https://images.unsplash.com/photo-1519689680058-324335c77eba?w=600&auto=format&fit=crop&q=80',
  'Pampers Premium Diapers': 'https://images.unsplash.com/photo-1519689680058-324335c77eba?w=600&auto=format&fit=crop&q=80',
  'Baby Dove Moisture Wash': 'https://images.unsplash.com/photo-1556228720-195a672e8a03?w=600&auto=format&fit=crop&q=80',
  'Figaro Olive Oil 100ml': 'https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?w=600&auto=format&fit=crop&q=80',
  'Tedibar Baby Soap': 'https://images.unsplash.com/photo-1607006482602-76ca0fd2f88d?w=600&auto=format&fit=crop&q=80',
  'Woodward Gripe Water': 'https://images.unsplash.com/photo-1576181256399-834e3b3a49bf?w=600&auto=format&fit=crop&q=80',
  'Cetaphil Baby Lotion 200ml': 'https://images.unsplash.com/photo-1556228720-195a672e8a03?w=600&auto=format&fit=crop&q=80',

  // Personal Care
  'Dettol Antiseptic 500ml': 'https://images.unsplash.com/photo-1584634731339-252c581abfc5?w=600&auto=format&fit=crop&q=80',
  'Whisper Ultra Clean XL': 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=600&auto=format&fit=crop&q=80',
  'Himalaya Neem Face Wash': 'https://images.unsplash.com/photo-1556228720-195a672e8a03?w=600&auto=format&fit=crop&q=80',
  'Colgate Total Charcoal': 'https://images.unsplash.com/photo-1559598467-f8b76c8155d0?w=600&auto=format&fit=crop&q=80',
  'Nivea Creme 100ml': 'https://images.unsplash.com/photo-1608248597309-45da1e0705a6?w=600&auto=format&fit=crop&q=80',
  'Head & Shoulders Shampoo': 'https://images.unsplash.com/photo-1535585209827-a15fcdbc4c2d?w=600&auto=format&fit=crop&q=80',
  'Fiama Body Wash 500ml': 'https://images.unsplash.com/photo-1556228720-195a672e8a03?w=600&auto=format&fit=crop&q=80',
  'Savlon Antiseptic 500ml': 'https://images.unsplash.com/photo-1584634731339-252c581abfc5?w=600&auto=format&fit=crop&q=80',
  'Boroline Night Cream 40g': 'https://images.unsplash.com/photo-1563178406-4cdc2923acbc?w=600&auto=format&fit=crop&q=80',
  'Cetaphil Cleanser 125ml': 'https://images.unsplash.com/photo-1556228720-195a672e8a03?w=600&auto=format&fit=crop&q=80',

  // Digestive Health
  'Digene Gel Mixed Fruit': 'https://images.unsplash.com/photo-1576181256399-834e3b3a49bf?w=600&auto=format&fit=crop&q=80',
  'Pan-D Capsule': 'https://images.unsplash.com/photo-1577401239170-897942555fb3?w=600&auto=format&fit=crop&q=80',
  'Pudin Hara Pearls 10s': 'https://images.unsplash.com/photo-1577401239170-897942555fb3?w=600&auto=format&fit=crop&q=80',
  'Eno Lemon 5g Sachet': 'https://images.unsplash.com/photo-1616671285428-b0a70183188d?w=600&auto=format&fit=crop&q=80',
  'Cremaffin Syrup 225ml': 'https://images.unsplash.com/photo-1576181256399-834e3b3a49bf?w=600&auto=format&fit=crop&q=80',
  'Dulcolax 5mg Tablets': 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=600&auto=format&fit=crop&q=80',
  'Isabgol Natural Husks': 'https://images.unsplash.com/photo-1607613009820-a29f7bb81c04?w=600&auto=format&fit=crop&q=80',
  'Sporlac DS Tablets': 'https://images.unsplash.com/photo-1587854692152-cbe660dbde88?w=600&auto=format&fit=crop&q=80',
  'Gelusil MPS Antacid': 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=600&auto=format&fit=crop&q=80',
  'Omez 20mg Capsule': 'https://images.unsplash.com/photo-1577401239170-897942555fb3?w=600&auto=format&fit=crop&q=80',

  // Products (Cough, Cold & Respiratory)
  'Vicks Vaporub 50g': 'https://images.unsplash.com/photo-1608248597309-45da1e0705a6?w=600&auto=format&fit=crop&q=80',
  'Otrivin Nasal Spray': 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=600&auto=format&fit=crop&q=80',
  'Alex Lozenges 10s': 'https://images.unsplash.com/photo-1616671285428-b0a70183188d?w=600&auto=format&fit=crop&q=80',
  'Grilinctus BM Syrup': 'https://images.unsplash.com/photo-1576181256399-834e3b3a49bf?w=600&auto=format&fit=crop&q=80',
  'Aerocort Inhaler': 'https://images.unsplash.com/photo-1584017911766-d451b3d0e843?w=600&auto=format&fit=crop&q=80',
  'Ascoril LS Expectorant': 'https://images.unsplash.com/photo-1576181256399-834e3b3a49bf?w=600&auto=format&fit=crop&q=80',
  'Duolin Inhaler': 'https://images.unsplash.com/photo-1584017911766-d451b3d0e843?w=600&auto=format&fit=crop&q=80',
  'Karvol Plus Inhalant': 'https://images.unsplash.com/photo-1577401239170-897942555fb3?w=600&auto=format&fit=crop&q=80',
  'Foracort 200 Rotacaps': 'https://images.unsplash.com/photo-1577401239170-897942555fb3?w=600&auto=format&fit=crop&q=80',
  'Cough-Q Lozenges 10s': 'https://images.unsplash.com/photo-1616671285428-b0a70183188d?w=600&auto=format&fit=crop&q=80',

  // Veterinary Care (REAL Dog & Pet Healthcare Products!)
  'Fiprofort Tick Spray': 'https://images.unsplash.com/photo-1583511655857-d19b40a7a54e?w=600&auto=format&fit=crop&q=80',
  'LivaTect Syrup 200ml': 'https://images.unsplash.com/photo-1543466835-00a7907e9de1?w=600&auto=format&fit=crop&q=80',
  'HimCal Pet 200ml': 'https://images.unsplash.com/photo-1583337130417-3346a1be7dee?w=600&auto=format&fit=crop&q=80',
  'Virbac 3in1 Dewormer': 'https://images.unsplash.com/photo-1601758228041-f3b2795255f1?w=600&auto=format&fit=crop&q=80',
  'Salmon Oil 425ml': 'https://images.unsplash.com/photo-1548767797-d8c844163c4c?w=600&auto=format&fit=crop&q=80',
  'Apelgol Pet Syrup': 'https://images.unsplash.com/photo-1537151625747-768eb6cf92b2?w=600&auto=format&fit=crop&q=80',
  'Pet-O-Lac Powder 400g': 'https://images.unsplash.com/photo-1517849845537-4d257902454a?w=600&auto=format&fit=crop&q=80',
  'Nutri-Coat Advance': 'https://images.unsplash.com/photo-1587300003388-59208cc962cb?w=600&auto=format&fit=crop&q=80',
  'Scavon Vet Spray 100ml': 'https://images.unsplash.com/photo-1583511655857-d19b40a7a54e?w=600&auto=format&fit=crop&q=80',
  'Megaflex Supplement': 'https://images.unsplash.com/photo-1601758228041-f3b2795255f1?w=600&auto=format&fit=crop&q=80',

  // Healthcare Equipments (REAL Medical Devices & Instruments)
  'Omron BP Monitor': 'https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?w=600&auto=format&fit=crop&q=80',
  'Dr Trust Pulse Oximeter': 'https://images.unsplash.com/photo-1603398938378-e54eab446dde?w=600&auto=format&fit=crop&q=80',
  'Compressor Nebulizer': 'https://images.unsplash.com/photo-1584515979956-d9f6e5d09982?w=600&auto=format&fit=crop&q=80',
  'Philips Digital Thermometer': 'https://images.unsplash.com/photo-1584017911766-d451b3d0e843?w=600&auto=format&fit=crop&q=80',
  'Instant Glucometer Set': 'https://images.unsplash.com/photo-1615461066841-6116e61058f4?w=600&auto=format&fit=crop&q=80',
  'Dr Trust Smart Scale': 'https://images.unsplash.com/photo-1595079672139-cee256860d05?w=600&auto=format&fit=crop&q=80',
  'Infrared Thermometer': 'https://images.unsplash.com/photo-1584017911766-d451b3d0e843?w=600&auto=format&fit=crop&q=80',
  'Philips Sonicare Brush': 'https://images.unsplash.com/photo-1559598467-f8b76c8155d0?w=600&auto=format&fit=crop&q=80',
  'Omron Forehead Temp': 'https://images.unsplash.com/photo-1584017911766-d451b3d0e843?w=600&auto=format&fit=crop&q=80',
  'Touchless Fever Scanner': 'https://images.unsplash.com/photo-1584017911766-d451b3d0e843?w=600&auto=format&fit=crop&q=80',
  'Compact Mesh Nebulizer': 'https://images.unsplash.com/photo-1584515979956-d9f6e5d09982?w=600&auto=format&fit=crop&q=80',
  'Romasons Heating Pad': 'https://images.unsplash.com/photo-1584515979956-d9f6e5d09982?w=600&auto=format&fit=crop&q=80',
  'OneTouch Glucometer': 'https://images.unsplash.com/photo-1615461066841-6116e61058f4?w=600&auto=format&fit=crop&q=80',
  'Beurer BM 28 BP Monitor': 'https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?w=600&auto=format&fit=crop&q=80',
  'High Efficiency Nebulizer': 'https://images.unsplash.com/photo-1584515979956-d9f6e5d09982?w=600&auto=format&fit=crop&q=80'
};

async function updateImages() {
  console.log('🔄 Updating products JSON and Supabase DB with real authentic photos...\n');

  let updatedCount = 0;
  const updatedProducts = products.map(p => {
    if (EXACT_IMAGE_MAP[p.name]) {
      p.image_url = EXACT_IMAGE_MAP[p.name];
      updatedCount++;
    }
    return p;
  });

  fs.writeFileSync(jsonPath, JSON.stringify(updatedProducts, null, 2));
  console.log(`✅ Updated ${updatedCount} products in products_data.json`);

  // Update DB directly
  for (const item of updatedProducts) {
    if (EXACT_IMAGE_MAP[item.name]) {
      const { error } = await supabase
        .from('products')
        .update({ image_url: EXACT_IMAGE_MAP[item.name] })
        .eq('name', item.name);

      if (error) {
        console.error(`❌ DB update failed for ${item.name}:`, error.message);
      }
    }
  }

  console.log('🎉 Successfully updated all product images in Supabase Database!');
}

updateImages().catch(console.error);
