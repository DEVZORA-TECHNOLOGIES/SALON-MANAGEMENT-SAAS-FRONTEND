# Password Reset Email Troubleshooting Guide

## 🔍 Common Issues and Solutions

### Issue: Password reset emails are not being received

This is typically caused by missing Supabase configuration. Follow these steps:

## ✅ Step 1: Configure Redirect URLs in Supabase

1. **Go to Supabase Dashboard**
   - Navigate to: https://supabase.com/dashboard/project/iqresezwfcmldzaqzuhz
   - Or your project dashboard

2. **Open Authentication Settings**
   - Click on **Authentication** in the left sidebar
   - Click on **URL Configuration** (or **Settings** → **Auth**)

3. **Add Redirect URLs**
   - In the **Redirect URLs** section, add:
     ```
     https://lifecaresalon.devzoratech.com/auth/reset-password
     https://lifecaresalon.devzoratech.com/auth/confirm
     ```
   - If testing locally, also add:
     ```
     http://localhost:5173/auth/reset-password
     http://localhost:5173/auth/confirm
     ```
   - Click **Save**

## ✅ Step 2: Configure Email Service (SMTP)

By default, Supabase uses their email service, but it has limitations. For production, configure custom SMTP:

1. **Go to Project Settings**
   - Click **Settings** → **Auth** → **Email Templates**

2. **Check Email Provider**
   - Supabase's default email service may have rate limits
   - For production, configure custom SMTP

3. **Configure Custom SMTP (Recommended for Production)**
   - Go to **Settings** → **Auth** → **SMTP Settings**
   - Enable **Enable Custom SMTP**
   - Configure with your email provider:
     - **SMTP Host**: `smtp.gmail.com` (for Gmail)
     - **SMTP Port**: `587` (TLS) or `465` (SSL)
     - **SMTP User**: Your email address
     - **SMTP Password**: App-specific password (not your regular password)
     - **Sender Email**: The email address that will send the reset emails
     - **Sender Name**: Life Care Salon (or your preferred name)

### Gmail Setup:
1. Enable 2-Factor Authentication on your Gmail account
2. Generate an App Password:
   - Go to Google Account → Security → 2-Step Verification → App passwords
   - Create a new app password for "Mail"
   - Use this password in SMTP settings (not your regular Gmail password)

### Other Email Providers:
- **SendGrid**: Use SendGrid SMTP settings
- **Mailgun**: Use Mailgun SMTP settings
- **AWS SES**: Use AWS SES SMTP settings

## ✅ Step 3: Verify Email Templates

1. **Check Email Templates**
   - Go to **Authentication** → **Email Templates**
   - Verify the **Reset Password** template exists
   - The template should include: `{{ .ConfirmationURL }}`

2. **Customize Email Template (Optional)**
   - You can customize the email subject and body
   - Make sure `{{ .ConfirmationURL }}` is included in the body

## ✅ Step 4: Check Rate Limits

Supabase has rate limits on email sending:
- **Free tier**: Limited emails per hour
- **Paid tier**: Higher limits

If you hit rate limits:
- Wait a few minutes before trying again
- Consider upgrading your Supabase plan
- Use custom SMTP to bypass Supabase rate limits

## ✅ Step 5: Check Spam Folder

- Ask the user to check their spam/junk folder
- The email might be filtered by their email provider
- Consider adding SPF/DKIM records if using custom domain

## ✅ Step 6: Test the Configuration

1. **Use the Diagnostic Tool**
   - In the Forgot Password form, click "Show Diagnostic Tools"
   - This will help identify the specific issue

2. **Check Browser Console**
   - Open browser DevTools (F12)
   - Check the Console tab for error messages
   - Look for Supabase error codes

3. **Check Supabase Logs**
   - Go to **Logs** → **Auth Logs** in Supabase dashboard
   - Look for failed email sending attempts
   - Check for error messages

## 🔧 Quick Fix Checklist

- [ ] Redirect URL added to Supabase Auth settings
- [ ] Custom SMTP configured (for production)
- [ ] Email templates verified
- [ ] Rate limits checked
- [ ] Spam folder checked
- [ ] Browser console checked for errors
- [ ] Supabase logs checked

## 📧 Testing Steps

1. Go to the login page
2. Click "Forgot your password?"
3. Enter a valid email address
4. Click "Send Reset Link"
5. Check email inbox (and spam folder)
6. If email received, click the link
7. Set new password

## 🆘 Still Not Working?

If emails are still not being sent:

1. **Check Supabase Status**: https://status.supabase.com
2. **Verify Email Address**: Make sure the email exists in the `auth.users` table
3. **Check User Status**: User must be in `auth.users` table
4. **Contact Support**: If all else fails, contact Supabase support

## 📝 Additional Notes

- The redirect URL must match exactly (including protocol: `https://`)
- Local development requires `http://localhost:5173` (or your dev port)
- Production requires the full domain: `https://lifecaresalon.devzoratech.com`
- Email delivery can take 1-5 minutes
- Some email providers have aggressive spam filters

