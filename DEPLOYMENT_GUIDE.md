# Deployment Guide - Backend Email Service

## Option 1: Deploy Backend Separately (RECOMMENDED)

Deploy your backend to a free service like **Render** or **Railway**:

### Render.com (Recommended - Free)

1. **Create account**: https://render.com
2. **Create New Web Service**
3. **Connect your GitHub repo**
4. **Configure:**
   ```
   Build Command: cd backend && npm install && npm run build
   Start Command: cd backend && npm run dev
   ```
5. **Add environment variables:**
   ```
   APP_PASSWORD=your_gmail_app_password
   SENDER_EMAIL=devzoratech@gmail.com
   RECEIVER_EMAIL=hammyckluz@gmail.com
   PORT=10000 (or whatever Render assigns)
   ```
6. **Update frontend** `.env.production`:
   ```env
   VITE_BACKEND_URL=https://your-backend-name.onrender.com
   VITE_MARKETING_TEAM_EMAIL=hammyckluz@gmail.com
   ```

### Railway.app (Alternative - Free)

1. **Create account**: https://railway.app
2. **New Project → Deploy from GitHub**
3. **Select backend folder**
4. **Add environment variables** (same as Render)
5. **Railway auto-assigns URL** - update `VITE_BACKEND_URL`

---

## Option 2: Use Netlify Functions (JavaScript)

If you want everything on Netlify, convert backend to JavaScript:

1. **Delete the TypeScript backend folder**
2. **Use Netlify Functions instead** (I can create this)
3. **Add serverless functions** to your repo

---

## Option 3: Use Resend API Instead (EASIEST)

Skip backend entirely and use Resend API:

### Setup:

1. **Sign up**: https://resend.com
2. **Get API key**
3. **Add to Netlify environment variables:**
   ```
   VITE_RESEND_API_KEY=re_xxxxxxxx
   VITE_MARKETING_TEAM_EMAIL=hammyckluz@gmail.com
   VITE_FROM_EMAIL=onboarding@resend.dev
   ```
4. **The code already supports Resend** - just add the API key!

---

## My Recommendation

**Use Option 3 (Resend)** - It's the easiest:

1. ✅ No backend to deploy
2. ✅ No server to maintain
3. ✅ Already coded (just needs API key)
4. ✅ Free tier available
5. ✅ Professional email delivery

### Quick Setup with Resend:

```bash
# Add to Netlify environment variables (in Netlify dashboard):
VITE_RESEND_API_KEY=re_your_key_here
VITE_MARKETING_TEAM_EMAIL=hammyckluz@gmail.com
VITE_FROM_EMAIL=onboarding@resend.dev
VITE_FROM_NAME=Life Care Salon
```

That's it! No backend deployment needed.

---

## Current Status

Your email system has **automatic fallback**:
1. **Tries backend** (if configured)
2. **Falls back to Resend** (if API key is set)
3. **Falls back to development mode** (if neither configured)

So you can deploy to Netlify **right now** and it will work in development mode (logs to console).

To make emails actually send, either:
- Add Resend API key (easiest)
- Deploy backend to Render/Railway
- Or use Netlify Functions (more setup)

