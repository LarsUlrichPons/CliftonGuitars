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

## 🔑 JWT Migration Audit (Legacy Secret to Signing Keys)

You mentioned migrating from **Legacy JWT Secrets** to **JWT Signing Keys**. Here is what that means for your app:

### 1. Environment Variables (.env)
- **Finding:** Your current `.env` does not contain `SUPABASE_JWT_SECRET`. This is **GOOD**. 
- **Action:** If you were previously using a custom backend or edge functions that manually verified JWTs using a secret string, you no longer need that secret. Supabase now uses asymmetric signing (Public/Private keys) which is more secure.
- **Verification:** Ensure your `.env` only contains the new `EXPO_PUBLIC_SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY` you generated during the migration.

### 2. App Code Audit
- **Finding:** The app uses `@supabase/supabase-js` for all authentication.
- **Result:** **No code changes are needed.** The Supabase client library handles the JWT verification and rotation automatically. As long as your `SUPABASE_URL` and `ANON_KEY` are correct, the client will use the new signing mechanism without any manual configuration.
- **Security Check:** I searched for manual JWT verification logic (e.g., `jsonwebtoken.verify` or custom secret-based decoding) and found none. Your app relies on Supabase's built-in Auth, which is the recommended way to handle the migration.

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
The link in `CliftonGuitar/scripts/invite-admin.js` currently points to `localhost`. To fix this for Vercel, use an environment variable:

1.  **Modify the code in `scripts/invite-admin.js`:**
    ```javascript
    // Replace:
    // const deepLink = `http://localhost:8081/Admin_Login`;

    // With:
    const baseUrl = process.env.PRODUCTION_URL || 'http://localhost:8081';
    const deepLink = `${baseUrl}/Admin_Login`;
    ```

2.  **Add the variable to Vercel:**
    In your Vercel Project Settings, add `PRODUCTION_URL` with the value of your live site (e.g., `https://clifton-guitars.vercel.app`).

3.  **Update local .env:**
    Add `PRODUCTION_URL=http://localhost:8081` to your local `.env` so it continues to work during development.


---

## 🛠️ Fixing 404 Errors on Vercel

If you are getting a 404 error after deploying, it is usually because Vercel doesn't know how to handle the "Single Page Application" (SPA) routing of Expo.

### 1. Set the Correct Root Directory (Most Important)
Since your project is inside a subfolder (`CliftonGuitar`), you must tell Vercel where the code lives:
- Go to your **Project Settings** in Vercel.
- Under **General**, find **Root Directory**.
- Set it to: `CliftonGuitar`
- Vercel will now look for your `package.json` and `vercel.json` correctly.

### 2. Update `vercel.json`
Your current `vercel.json` might not be redirecting correctly. Update `CliftonGuitar/vercel.json` to this configuration:
```json
{
  "cleanUrls": true,
  "rewrites": [
    {
      "source": "/(.*)",
      "destination": "/index.html"
    }
  ]
}
```
*This tells Vercel: "If the user goes to any URL (like /Admin_Login), send them to index.html and let Expo Router handle the page."*

### 3. Check Build Settings
Ensure these are exactly as follows in Vercel:
- **Build Command:** `npx expo export:web` (or `npx expo export -p web`)
- **Output Directory:** `dist`
- **Framework Preset:** `Other`

### 4. Hydration / Static Issues
In your `app.json`, you have `"output": "static"`. 
- If you want a full SPA experience where everything works on refresh, you might prefer setting `"output": "single"` in `app.json` (under `web`). 
- If you keep it as `static`, ensure your `vercel.json` has the `cleanUrls: true` and the rewrite to `index.html` as shown above.

