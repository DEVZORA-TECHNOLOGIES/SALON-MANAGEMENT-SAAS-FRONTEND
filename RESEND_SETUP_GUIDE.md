# Resend Email Setup Guide

## Quick Setup

### 1. Create Environment File

Create a `.env.local` file in the project root with:

```env
# Marketing team email (where notifications will be sent)
VITE_MARKETING_TEAM_EMAIL=your-marketing-team@email.com

# Resend API Key
VITE_RESEND_API_KEY=re_your_api_key_here

# Sender configuration (optional, defaults provided)
VITE_FROM_EMAIL=onboarding@resend.dev
VITE_FROM_NAME=Life Care Salon
```

### 2. Get Your Resend API Key

1. Go to [resend.com](https://resend.com)
2. Sign up or log in
3. Go to API Keys section
4. Create a new API key
5. Copy the key (starts with `re_`)

### 3. Configure Sender Email

**For development:**
- Use the default: `onboarding@resend.dev` (works immediately)

**For production:**
1. Go to your Resend dashboard
2. Navigate to Domains
3. Add and verify your domain
4. Update `VITE_FROM_EMAIL` with your verified email

### 4. Restart Your Development Server

**Important:** After adding environment variables, you MUST restart your dev server:

```bash
# Stop the server (Ctrl+C)
npm run dev
```

### 5. Test It

1. Open the Services page
2. Complete a service (click "Complete" button)
3. Check your browser console (F12) for logs showing:
   - `📧 Resend - Starting email send process...`
   - `📧 Resend - API Key: Found`
   - `✅ Resend - Email sent successfully!`

## Troubleshooting

### No logs appearing in console?

- Make sure you've restarted the dev server after adding environment variables
- Check that `.env.local` is in the project root (same folder as `package.json`)
- Verify the file is named exactly `.env.local` (with the dot at the start)

### "API Key: NOT FOUND" in console?

- Make sure the variable name is exactly `VITE_RESEND_API_KEY`
- The `VITE_` prefix is REQUIRED for Vite projects
- Restart your dev server after adding the variable

### Error: "Resend API error (422)"?

- Your `VITE_FROM_EMAIL` must be verified in your Resend account
- For testing, use `onboarding@resend.dev` (pre-verified by Resend)
- Check the Resend dashboard to verify your email domain

### Email not received?

- Check spam/junk folder
- Verify the `VITE_MARKETING_TEAM_EMAIL` is correct
- Check Resend dashboard for delivery status
- Review console logs for any errors

## Console Log Reference

When a service is completed, you should see these logs in order:

```
🔔 Checking if email notification should be sent...
Service customer data: {name: "...", email: "...", phone: "..."}
✅ Customer data found, proceeding with email notification...
📧 Marketing team email: Configured
📤 Sending client notification email with details: {customer: "...", service: "..."}
📧 === EMAIL NOTIFICATION STARTED ===
✅ Marketing email configured: your@email.com
📮 === CHOOSING EMAIL SENDING METHOD ===
📧 Trying Resend...
📧 Resend - Starting email send process...
📧 Resend - API Key: Found
📧 Resend - From: Life Care Salon <onboarding@resend.dev>
📧 Resend - To: your-marketing-team@email.com
📧 Resend - Subject: 🎉 New Service Completed - Follow-up with [Customer Name]
📧 Resend - Sending email via Resend API...
📧 Resend - Response status: 200
✅ Resend - Email sent successfully!
✅ Email sent successfully!
✅ Client notification email sent successfully
```

## Next Steps

Once emails are working, you can:
- Customize the email template in `src/utils/clientNotification.ts`
- Add more email providers (SendGrid, etc.)
- Set up different email templates for different service types
- Configure custom "from" addresses for production

