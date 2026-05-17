# Deployment Readiness Report & Steps

This report summarizes the security audit and provides a checklist for deploying **CliftonGuitars** to Vercel.

## 🚨 Security Audit Findings

### 1. Environment Variable Leak (CRITICAL)
- **Finding:** The `.env` file is currently tracked by Git.
- **Impact:** Sensitive secrets are exposed in the repository history, including:
  - `SUPABASE_SERVICE_ROLE_KEY`: Provides full administrative bypass of Row Level Security (RLS).
  - `GMAIL_APP_PASSWORD`: Allows anyone to send emails from your account.
- **Location:** `CliftonGuitar/.env`

### 2. Hardcoded "localhost"
- **Finding:** Hardcoded URL found in a utility script.
- **Location:** `CliftonGuitar/scripts/invite-admin.js`
  - Line 39: `const deepLink = "http://localhost:8081/Admin_Login";`
- **Impact:** The admin invitation link will point to a local machine instead of the production site.

---

## 🛠️ How to Fix the .env Leak (Do this FIRST)

Follow these steps in order to secure your project before pushing any more changes.

### 1. Stop Tracking the File
Run this command in your terminal. This tells Git to "forget" the file without deleting it from your computer:
```bash
git rm --cached CliftonGuitar/.env
```

### 2. Update .gitignore
Add `.env` to your `CliftonGuitar/.gitignore` file so it is never tracked again:
```text
# Add this line if it's not there
.env
```

### 3. Commit the Security Fix
Commit the removal of the `.env` from the index and the update to your `.gitignore`:
```bash
git add CliftonGuitar/.gitignore
git commit -m "security: stop tracking .env and update gitignore"
```

### 4. Rotate Your Secrets (Critical)
Since the keys were already committed, they are compromised. **You must generate new ones:**
- **Supabase Service Role Key:** Go to `Dashboard > Settings > API` and click **"Reset"** on the Service Role key.
- **Gmail App Password:** Delete the old App Password in your Google Account settings and create a new one.
- **Update Local File:** Paste the new keys into your local `CliftonGuitar/.env`.

---

## 🚀 Vercel Deployment Checklist

### Step 1: Vercel Project Settings
Add these variables to the **Environment Variables** section in your Vercel dashboard:
- `EXPO_PUBLIC_SUPABASE_URL`
- `EXPO_PUBLIC_SUPABASE_ANON_KEY`

### Step 2: Build Configuration
- **Build Command:** `npx expo export:web`
- **Output Directory:** `dist`

### Step 3: Supabase Production Setup
1. **Site URL:** Update the "Site URL" in Supabase Auth settings to `https://your-project.vercel.app`.
2. **Redirect URLs:** Add your production URL to the "Additional Redirect URLs" list.

### Step 4: Fix Hardcoded Admin Link
In `CliftonGuitar/scripts/invite-admin.js`, replace:
`const deepLink = "http://localhost:8081/Admin_Login";`
with a dynamic URL using an environment variable or your Vercel domain.

---

## 📢 Summary
Addressing the **.env leak** is the top priority. Once the file is untracked and the keys are rotated, you can safely proceed with the Vercel deployment steps.
