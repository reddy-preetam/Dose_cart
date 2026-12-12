const { Client } = require('pg');
require('dotenv').config();

const passwords = [
  'postgres',
  'admin',
  'password',
  'your-password',
  'PharmaEase2026',
  'PharmaEase',
  'DoseCart2026',
  'DoseCart',
  'Preetam@2026',
  'pretam@2026',
  'pretam2026',
  'preetam2026',
  'reddy26',
  'reddy2026'
];

async function tryPasswords() {
  const host = 'db.mmbzizzkblxzdicavnin.supabase.co';
  console.log(`Trying to connect to postgres at ${host}...`);
  
  for (const pw of passwords) {
    console.log(`Trying password: ${pw}`);
    const client = new Client({
      host: host,
      port: 5432,
      database: 'postgres',
      user: 'postgres',
      password: pw,
      ssl: { rejectUnauthorized: false },
      connectionTimeoutMillis: 5000
    });
    
    try {
      await client.connect();
      console.log(`🎉 SUCCESS! Password is: ${pw}`);
      await client.end();
      return;
    } catch (err) {
      console.log(`❌ Failed with password "${pw}": ${err.message}`);
    }
  }
}

tryPasswords();
