const supabase = require('./config/supabase');

async function checkTables() {
  const tables = ['users', 'twilio_logs', 'delivery_boys', 'notifications', 'chat_messages'];
  
  for (const table of tables) {
    try {
      const { data, error } = await supabase.from(table).select('*').limit(1);
      if (error) {
        console.log(`❌ Table "${table}" query failed: ${error.message}`);
      } else {
        console.log(`✅ Table "${table}" exists!`);
      }
    } catch (err) {
      console.log(`❌ Table "${table}" error: ${err.message}`);
    }
  }
}

checkTables();
