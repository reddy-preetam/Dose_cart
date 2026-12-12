require('dotenv').config();
const { Client } = require('pg');
const fs = require('fs');
const path = require('path');

async function runSchema() {
  const connectionString = process.env.DATABASE_URL;
  
  const client = new Client({
    connectionString: connectionString,
    ssl: { rejectUnauthorized: false }
  });

  try {
    console.log('🔄 Connecting to Supabase Database...');
    await client.connect();
    console.log('✅ Connected!');

    const schemaPath = path.join(__dirname, '..', '..', 'supabase_schema.sql');
    const sql = fs.readFileSync(schemaPath, 'utf8');

    console.log('🚀 Running Schema SQL...');
    await client.query(sql);
    console.log('🎉 All tables created successfully!');

  } catch (err) {
    console.error('❌ Error running schema:', err.message);
    if (err.message.includes('password authentication failed')) {
      console.log('\n💡 Please update the password in your backend/.env DATABASE_URL and run this script again.');
    }
  } finally {
    await client.end();
  }
}

runSchema();
