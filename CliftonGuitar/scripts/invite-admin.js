require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');
const inquirer = require('inquirer');
const nodemailer = require('nodemailer');
const ip = require('ip'); 

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const gmailUser = process.env.GMAIL_USER;
const gmailPass = process.env.GMAIL_APP_PASSWORD;

if (!serviceRoleKey || !gmailUser || !gmailPass) {
  console.error('Error: Missing Keys in .env');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, serviceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false }
});

const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: { user: gmailUser, pass: gmailPass }
});

const run = async () => {
  console.log('\n CLIFTUNES SUPERADMIN PANEL \n');

  const answers = await inquirer.prompt([
    { name: 'email', message: 'Employee Email:' },
    { name: 'username', message: 'Assign Username:' },
    { name: 'password', type: 'password', message: 'Set Password:' },
    { name: 'role', type: 'list', message: 'Role:', choices: ['Employee'] }
  ]);

  // 2. Generate the Teleport Link
  const myIp = ip.address();
  // This link tells the app: "Open directly to the Admin_Login screen"
  const baseUrl = process.env.PRODUCTION_URL || 'http://localhost:8081';
  const deepLink = `${baseUrl}/Admin_side/Admin_Login`;

  console.log('\n Creating Account');

  let userId = null;

  // 3. Create Supabase User
  const { data: authData, error: authError } = await supabase.auth.admin.createUser({
    email: answers.email,
    password: answers.password,
    email_confirm: true, 
    user_metadata: { username: answers.username, is_admin: true }
  });

  if (authError) {
    if (authError.message.includes('already been registered')) {
        console.log("User exists. Updating password...");
        const { data: list } = await supabase.auth.admin.listUsers();
        const user = list.users.find(u => u.email === answers.email);
        if (user) {
            userId = user.id;
            await supabase.auth.admin.updateUserById(userId, { password: answers.password });
        }
    } else {
        console.error('Auth Error:', authError.message);
        return;
    }
  } else {
    userId = authData.user.id;
  }

  // 4. Add to Employees Table
  const { error: dbError } = await supabase
    .from('employees')
    .upsert([{
        employee_id: userId,
        username: answers.username,
        email: answers.email,
        role: answers.role,
        status: 'Active'
    }]);

  if (dbError) {
    console.error('Database Error:', dbError.message);
    return;
  }

  console.log('Sending Email');

  // 5. Send Email with Credentials AND Link
  try {
    await transporter.sendMail({
      from: `"Clifton Admin" <${gmailUser}>`,
      to: answers.email,
      subject: 'Admin Access Credentials',
      html: `
        <div style="font-family: Arial, sans-serif; padding: 20px; border: 1px solid #eee; border-radius: 10px;">
          <h2 style="color: #333;">Admin Access Granted</h2>
          <p>Here are your login details for the Cliftunes App.</p>
          
          <div style="background: #f5f5f5; padding: 15px; border-radius: 5px; margin: 20px 0;">
            <p><strong>Username:</strong> ${answers.username}</p>
            <p><strong>Password:</strong> ${answers.password}</p>
          </div>

          <p>Click the button below on your phone to log in:</p>
          
          <a href="${deepLink}" style="background-color: #F59E0B; color: white; padding: 12px 24px; text-decoration: none; border-radius: 5px; font-weight: bold; display: inline-block;">
            Open Admin Login
          </a>

          <p style="margin-top: 20px; font-size: 12px; color: #666;">
            If the button doesn't work, ensure you have Expo Go installed and are on the same Wi-Fi network.
          </p>
        </div>
      `
    });
    console.log('\nSUCCESS, Email Sent.');
    console.log(`Link used: ${deepLink}`);
  } catch (emailError) {
    console.error('Failed to send email:', emailError);
  }
};

run();