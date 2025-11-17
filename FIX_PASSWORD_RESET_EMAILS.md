# Quick Fix: Password Reset Emails Not Being Received

## 🚨 Immediate Action Required

Your client is not receiving password reset emails. This is almost certainly a **Supabase configuration issue**. Follow these steps:

## ✅ Step 1: Add Redirect URL (MOST COMMON FIX)

1. Go to your Supabase Dashboard: https://supabase.com/dashboard/project/iqresezwfcmldzaqzuhz
2. Click **Authentication** in the left sidebar
3. Click **URL Configuration** (or go to **Settings** → **Auth**)
4. In the **Redirect URLs** section, add these URLs:
   ```
   https://lifecaresalon.devzoratech.com/auth/reset-password
   https://lifecaresalon.devzoratech.com/auth/confirm
   ```
5. Click **Save**

**This is the #1 cause of password reset emails not working!**

## ✅ Step 2: Check Email Service Configuration

1. In Supabase Dashboard, go to **Settings** → **Auth** → **Email Templates**
2. Verify the **Reset Password** template exists
3. Check if you're using Supabase's default email service or custom SMTP

### If using Supabase's default email service:
- It has rate limits (especially on free tier)
- Emails may be delayed
- Consider upgrading to custom SMTP for production

### To configure Custom SMTP (Recommended for Production):

1. Go to **Settings** → **Auth** → **SMTP Settings**
2. Enable **Enable Custom SMTP**
3. Configure with your email provider:

   **For Gmail:**
   - SMTP Host: `smtp.gmail.com`
   - SMTP Port: `587` (TLS) or `465` (SSL)
   - SMTP User: Your Gmail address
   - SMTP Password: App-specific password (NOT your regular password)
   - Sender Email: Your Gmail address
   - Sender Name: Life Care Salon

   **To get Gmail App Password:**
   1. Enable 2-Factor Authentication on your Gmail account
   2. Go to Google Account → Security → 2-Step Verification → App passwords
   3. Create a new app password for "Mail"
   4. Use this password in SMTP settings

## ✅ Step 3: Test the Configuration

1. Go to your app's login page
2. Click "Forgot your password?"
3. Enter a test email address
4. Click "Send Reset Link"
5. Check the browser console (F12) for any errors
6. Check Supabase logs: **Logs** → **Auth Logs**

## ✅ Step 4: Verify Email Delivery

- Check the user's inbox
- Check spam/junk folder
- Wait 1-5 minutes (email delivery can be delayed)
- If still not received, check Supabase logs for errors

## 🔍 Common Error Messages

### "Redirect URL not configured"
**Fix:** Add the redirect URL to Supabase Auth settings (Step 1 above)

### "Rate limit exceeded"
**Fix:** Wait a few minutes, or configure custom SMTP to bypass limits

### "Email service not configured"
**Fix:** Configure custom SMTP (Step 2 above)

### No error, but email not received
**Possible causes:**
- Email in spam folder
- Email provider blocking the email
- Supabase email service delay
- Check Supabase logs for delivery status

## 📋 Checklist

- [ ] Redirect URL added to Supabase Auth settings
- [ ] Email templates verified
- [ ] Custom SMTP configured (for production)
- [ ] Tested password reset flow
- [ ] Checked browser console for errors
- [ ] Checked Supabase logs
- [ ] Verified email not in spam folder

## 🆘 Still Not Working?

1. Check Supabase Status: https://status.supabase.com
2. Review Supabase Auth Logs for specific error messages
3. Verify the email address exists in `auth.users` table
4. Contact Supabase support if issue persists

## 📝 Notes

- The redirect URL must match **exactly** (including `https://`)
- Local development requires `http://localhost:5173/auth/reset-password`
- Production requires the full domain: `https://lifecaresalon.devzoratech.com/auth/reset-password`
- Email delivery can take 1-5 minutes
- Some email providers have aggressive spam filters

---

**Most likely fix:** Add the redirect URL to Supabase Auth settings (Step 1). This fixes 90% of password reset email issues.

