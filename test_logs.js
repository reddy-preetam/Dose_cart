const supabase = require('./config/supabase');

async function testLogsTable() {
  try {
    const { data, error } = await supabase
      .from('twilio_logs')
      .select('*')
      .limit(1);

    if (error) {
      console.error('❌ Error querying twilio_logs:', error.message);
    } else {
      console.log('✅ twilio_logs table exists and is accessible. Data:', data);
    }
  } catch (err) {
    console.error('❌ Exception querying twilio_logs:', err.message);
  }
}

testLogsTable();
