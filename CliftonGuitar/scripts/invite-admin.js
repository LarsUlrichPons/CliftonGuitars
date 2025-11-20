require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');
const inquirer = require('inquirer');
const ip = require('ip');

// 1. Setup Supabase Admin Client
const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!serviceRoleKey) {
  console.error('Error: SUPABASE_SERVICE_ROLE_KEY is missing in .env');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, serviceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false }
});

const run = async () => {
  console.log('\n SEND ADMIN INVITE EMAIL \n');

  // 2. Ask Questions
  const answers = await inquirer.prompt([
    { name: 'email', message: 'Enter the new Admin\'s Email:' },
    { name: 'username', message: 'Assign a Username (e.g. lars_kirk):' },
    { name: 'role', type: 'list', message: 'Select Role:', choices: ['Employee'] }
  ]);

  // 3. Calculate the Teleport Link
  const myIp = ip.address();
  const redirectUrl = `exp://${myIp}:8081/--/Admin_Login`;

  console.log('\n Checking user status');

  // 2. Check if user already exists
  const { data: existingUsers, error: searchError } = await supabase.auth.admin.listUsers();
  const existingUser = existingUsers.users.find(u => u.email === answers.email);

  if (existingUser) {
    // --- CASE A: EXISTING USER (Send Magic Link) ---
    console.log('User already exists. Sending Magic Login Link');
    
    const { error: linkError } = await supabase.auth.admin.generateLink({
      type: 'magiclink',
      email: answers.email,
      options: {
        redirectTo: redirectUrl
      }
    });

    if (linkError) {
      console.error('Failed to send Magic Link:', linkError.message);
      return;
    }
    
    // Ensure they are in the employees table (in case they were just a customer before)
    await supabase.from('employees').upsert([{
        employee_id: existingUser.id,
        username: answers.username || existingUser.user_metadata.username, // Use existing if available
        email: answers.email,
        role: answers.role,
        status: 'Active'
    }]);

    console.log('\n MAGIC LINK SENT');
    console.log(`The user ${answers.email} has received a login link.`);
    
  } else {
    // --- CASE B: NEW USER (Send Invite) ---
    console.log('New User detected. Sending Invitation');

    const { data: authData, error: inviteError } = await supabase.auth.admin.inviteUserByEmail(
      answers.email,
      {
        redirectTo: redirectUrl, 
        data: { 
            username: answers.username,
            is_admin: true 
        } 
      }
    );

    if (inviteError) {
      console.error('Invite Error:', inviteError.message);
      return;
    }

    // Add to employees table
    const { error: dbError } = await supabase
      .from('employees')
      .upsert([ 
        {
          employee_id: authData.user.id,
          username: answers.username,
          email: answers.email,
          role: answers.role,
          status: 'Active'
        }
      ]);

    if (dbError) {
      console.error('Database Error:', dbError.message);
      return;
    }
  }
  // 6. Output
  console.log('\n INVITE SENT!');
  console.log('------------------------------------------------');
  console.log(`An email has been sent to: ${answers.email}`);
  console.log(`Username assigned: ${answers.username}`);
  console.log(`Redirect Target: ${redirectUrl}`);
  console.log('------------------------------------------------');
  console.log('Tell them to check their email (and Spam folder).');
  console.log('When they click the link, the App will open to Admin Login.');
};

run();