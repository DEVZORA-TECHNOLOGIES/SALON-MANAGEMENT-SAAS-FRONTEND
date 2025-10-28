# Backend Setup Guide

## Quick Start

I've created a backend server following the reference implementation you provided. Here's how to set it up:

### 1. Install Backend Dependencies

```bash
cd backend
npm install
```

### 2. Set Up Gmail App Password

1. Go to [Google Account Settings](https://myaccount.google.com/)
2. Enable **2-Step Verification**
3. Go to **Security** → **App passwords**
4. Generate an app password for "Mail"
5. Copy the 16-character password

### 3. Configure Environment

Create `backend/.env`:

```env
APP_PASSWORD=your_16_character_gmail_app_password
SENDER_EMAIL=your-email@gmail.com
PORT=5000
```

### 4. Run the Backend

```bash
npm run dev
```

You should see:
```
🚀 Email backend running on http://localhost:5000
📧 Sender email: your-email@gmail.com
📧 Configured: ✅
```

### 5. Configure Frontend

Add to your frontend `.env.local`:

```env
VITE_MARKETING_TEAM_EMAIL=marketing-team@email.com
VITE_BACKEND_URL=http://localhost:5000
```

### 6. Test It

1. Complete a service in your app
2. Check backend console for logs
3. Check marketing team email inbox

## How It Works

When a service is completed:

1. Frontend calls backend at `/send-email`
2. Backend uses nodemailer with Gmail to send email
3. Email includes:
   - Client details (name, phone, email)
   - Service details (name, category, price, date)
   - Clickable WhatsApp link (opens WhatsApp with pre-filled message)

## Troubleshooting

### Backend won't start?

- Make sure Node.js is installed
- Check `APP_PASSWORD` is correct (16 characters, no spaces)
- Verify Gmail account has 2-step verification enabled

### "APP_PASSWORD not set" warning?

- Create `backend/.env` file with the variables
- Restart the backend server

### Frontend can't connect to backend?

- Make sure backend is running on port 5000
- Check `VITE_BACKEND_URL` in frontend `.env.local`
- Verify CORS is enabled in backend (it is by default)

### Email not received?

- Check Gmail spam folder
- Verify `SENDER_EMAIL` is correct
- Check backend console for error messages
- Test backend directly: Visit `http://localhost:5000/health`

## Reference

This implementation follows the same pattern as your reference files:
- Express backend with nodemailer
- Gmail SMTP for sending emails
- Simple REST API endpoint
- WhatsApp link generation
- Plain text email body

