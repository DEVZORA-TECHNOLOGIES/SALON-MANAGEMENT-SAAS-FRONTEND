/**
 * Serverless function to send emails via Nodemailer
 * Deploys with the frontend on Netlify/Vercel
 */

export default async function handler(req: any, res: any) {
  // Set CORS headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  // Handle OPTIONS preflight
  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  // Only allow POST
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    // Dynamically import nodemailer (only when needed)
    const nodemailer = await import('nodemailer');
    
    const {
      to_email,
      subject,
      body,
      whatsapp_link,
      client_name,
      phone_number,
      service
    } = req.body || {};

    // Use configured receiver or from request
    const recipientEmail = to_email || process.env.RECEIVER_EMAIL;

    if (!recipientEmail || !subject || !body) {
      return res.status(400).json({
        error: 'Required fields missing: to_email, subject, and body are required.'
      });
    }

    // Get Gmail credentials from environment variables
    const SENDER_EMAIL = process.env.SENDER_EMAIL || 'devzoratech@gmail.com';
    const APP_PASSWORD = process.env.APP_PASSWORD;

    if (!APP_PASSWORD) {
      return res.status(500).json({
        error: 'Email service not configured. APP_PASSWORD is missing.'
      });
    }

    console.log(`📧 Sending email to: ${recipientEmail}`);

    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: SENDER_EMAIL,
        pass: APP_PASSWORD,
      },
    });

    await transporter.sendMail({
      from: SENDER_EMAIL,
      to: recipientEmail,
      subject,
      text: body,
    });

    return res.status(200).json({
      success: true,
      message: 'Email sent successfully!'
    });

  } catch (error: any) {
    console.error('❌ Error sending email:', error);
    return res.status(500).json({
      error: error.message || 'Internal server error'
    });
  }
}

