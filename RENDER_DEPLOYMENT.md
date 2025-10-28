# Deploy Backend to Render.com

## Step 1: Create Render Account

1. Go to https://render.com
2. Sign up with GitHub
3. Connect your GitHub repository

## Step 2: Create New Web Service

1. Click "New" → "Web Service"
2. Connect your repository
3. Select the repository containing `backend` folder

## Step 3: Configure Service

**Service Name:** `lifecare-salon-backend`

**Environment:** `Node`

**Build Command:**
```bash
cd backend && npm install && npm run build
```

**Start Command:**
```bash
cd backend && npm run dev
```

**OR for production:**
```bash
cd backend && npm run build && npm start
```

## Step 4: Add Environment Variables

Click "Environment Variables" and add:

```
APP_PASSWORD=your_gmail_app_password_16_chars
SENDER_EMAIL=devzoratech@gmail.com
RECEIVER_EMAIL=hammyckluz@gmail.com
NODE_ENV=production
```

## Step 5: Deploy

1. Click "Create Web Service"
2. Wait for build to complete
3. Get your backend URL (e.g., `https://lifecare-salon-backend.onrender.com`)

## Step 6: Update Frontend

In Netlify environment variables, add:

```
VITE_BACKEND_URL=https://lifecare-salon-backend.onrender.com
```

Or update your `.env.local` to:

```env
VITE_BACKEND_URL=https://lifecare-salon-backend.onrender.com
VITE_MARKETING_TEAM_EMAIL=hammyckluz@gmail.com
```

## Step 7: Test

1. Deploy your frontend to Netlify
2. Complete a service in the deployed app
3. Check backend logs in Render dashboard
4. Check email inbox

---

## Render.com Advantages

✅ Free tier available  
✅ Auto-deploys from Git  
✅ Easy environment variable management  
✅ Built-in logs  
✅ HTTPS included  
✅ Good for Node.js/TypeScript  

## Important Notes

- **Free tier spins down after 15 min inactivity** - First request might be slow
- **Upgrade to paid ($7/month)** to keep always-on
- **Or use the backend only when needed** (fallback chain handles this)

---

## Alternative: Railway.app

If you prefer Railway:

1. Go to https://railway.app
2. New Project → GitHub
3. Select backend folder
4. Add same environment variables
5. Railway auto-detects Node.js apps
6. Copy the URL and update `VITE_BACKEND_URL`

**Railway Advantages:**
- Simpler setup (auto-detects)
- Better free tier (never spins down)
- Easier to use

**Railway Disadvantages:**
- Less mature platform
- More expensive if you scale

