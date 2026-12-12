const { Client } = require('pg');
require('dotenv').config();

const passwords = [
  'preetam26',
  'Preetam26',
  'Preetam@26',
  'pretam@26',
  'pretam26',
  'reddypreetam26',
  'reddy@26',
  'reddypreetam',
  'reddy',
  'Preetamreddy@26',
  'Preetamreddy26',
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
