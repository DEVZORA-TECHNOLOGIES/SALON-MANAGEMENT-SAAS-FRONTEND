# Quick Start: Deploy Backend to Render

## Your Backend is Already in This Repo

✅ **Good news!** Your backend folder is already in your main repository.
✅ **No need to move it** - Render can deploy it directly from the backend folder.

## Deployment Steps

### 1. Push Current Code to GitHub

```bash
# Make sure you're in the main directory
git add .
git commit -m "Add email backend with WhatsApp link"
git push origin main
```

### 2. Deploy on Render

1. Go to **https://render.com**
2. Sign up/login with **GitHub**
3. Click **"New"** → **"Web Service"**
4. Connect your main repository
5. Select **"lifecare-salon"** (or your repo name)

### 3. Configure Service

When creating the web service, set these:

**Name:** `lifecare-salon-backend`

**Root Directory:** `backend`

**Environment:** `Node`

**Build Command:** `npm install`

**Start Command:** `npm start`

**Plan:** Free

### 4. Add Environment Variables

In Render dashboard, click "Environment" and add:

```
APP_PASSWORD=your_gmail_app_password
SENDER_EMAIL=hammyckluz@gmail.com
RECEIVER_EMAIL=hammyckluz@gmail.com
PORT=10000
```

### 5. Copy Your Backend URL

After deployment, Render will give you a URL like:
```
https://lifecare-salon-backend.onrender.com
```

### 6. Update Frontend Environment Variables

Add to **Netlify** (or your deployment platform):

```
VITE_BACKEND_URL=https://lifecare-salon-backend.onrender.com
VITE_MARKETING_TEAM_EMAIL=hammyckluz@gmail.com
```

---

## Important: Root Directory Setting

Render needs to know where your backend code is. Make sure to:

1. **Set "Root Directory" to `backend`** in Render settings
2. OR use these build/start commands:
   ```bash
   Build: cd backend && npm install
   Start: cd backend && npm start
   ```

Either way works! The backend will connect to your frontend perfectly.

---

## Testing

After deployment:

1. Complete a service in your app
2. Check email inbox
3. Click the WhatsApp button in the email

✅ Done!

