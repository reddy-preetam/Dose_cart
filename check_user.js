const { createClient } = require('@supabase/supabase-js');
global.WebSocket = require('ws');
require('dotenv').config({ path: './.env' });

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

const supabase = createClient(supabaseUrl, supabaseServiceKey);

async function checkUser() {
  const email = 'reddypreetam26@gmail.com';
  console.log(`Checking user: ${email}`);
  
  const { data: { users }, error } = await supabase.auth.admin.listUsers();
  
  if (error) {
    console.error('Error listing users:', error);
    return;
  }
  
  const user = users.find(u => u.email === email);
  if (user) {
    console.log('User found in auth.users:');
    console.log(JSON.stringify(user, null, 2));
  } else {
    console.log('User NOT found in auth.users');
    console.log('Available users:', users.map(u => u.email));
  }
}

checkUser();
