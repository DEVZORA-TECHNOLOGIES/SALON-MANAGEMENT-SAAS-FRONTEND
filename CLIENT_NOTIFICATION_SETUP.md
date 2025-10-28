# Client Notification Feature Setup Guide

## Overview

The Client Notification feature automatically sends an email to your marketing team when a service is marked as complete. The email includes:
- Client's name, phone number, and email (if available)
- Service details (name, category, price, date)
- A clickable WhatsApp link to open a chat with the client with a pre-filled template message

## How It Works

When a service is marked as "Completed" in the Services page:
1. The system automatically fetches the customer details
2. An email is sent to your marketing team (configured via environment variable)
3. The email contains a clickable WhatsApp button that opens WhatsApp with the customer's number
4. The message template is personalized with the customer's name and service details

## Environment Configuration

Add this environment variable to your `.env.local` or environment configuration:

**For Vite projects:**
```env
VITE_MARKETING_TEAM_EMAIL=your-marketing-team@email.com
```

**For Next.js projects:**
```env
NEXT_PUBLIC_MARKETING_TEAM_EMAIL=your-marketing-team@email.com
```

**Note:** This project uses Vite, so use the `VITE_` prefix.

### Email Service Providers

The feature supports multiple email providers:

#### Option 1: EmailJS (Client-side) - NOT RECOMMENDED
**Note:** EmailJS is designed for contact forms (users sending emails from the browser), not for server-to-server notifications. It requires the recipient email to be hardcoded in the EmailJS template, which is not flexible for our use case.

**For this application, we recommend using SendGrid or Resend instead** (see options below).

If you still want to use EmailJS:
1. Install the package: `npm install @emailjs/browser`
2. Configure your EmailJS template with a fixed recipient email
3. Uncomment the EmailJS section in `src/utils/clientNotification.ts` (around line 401)
4. Add environment variables as shown below

**For Vite:**
```env
VITE_EMAILJS_SERVICE_ID=your_service_id
VITE_EMAILJS_TEMPLATE_ID=your_template_id
VITE_EMAILJS_PUBLIC_KEY=your_public_key
```

**For Next.js:**
```env
NEXT_PUBLIC_EMAILJS_SERVICE_ID=your_service_id
NEXT_PUBLIC_EMAILJS_TEMPLATE_ID=your_template_id
NEXT_PUBLIC_EMAILJS_PUBLIC_KEY=your_public_key
```

#### Option 2: SendGrid
Add this environment variable:

**For Vite:**
```env
VITE_SENDGRID_API_KEY=your_sendgrid_api_key
```

**For Next.js:**
```env
SENDGRID_API_KEY=your_sendgrid_api_key
# OR for client-side
NEXT_PUBLIC_SENDGRID_API_KEY=your_sendgrid_api_key
```

#### Option 3: Resend
Add this environment variable:

**For Vite:**
```env
VITE_RESEND_API_KEY=your_resend_api_key
```

**For Next.js:**
```env
RESEND_API_KEY=your_resend_api_key
# OR for client-side
NEXT_PUBLIC_RESEND_API_KEY=your_resend_api_key
```

### Additional Email Settings (Optional)

**For Vite:**
```env
VITE_FROM_EMAIL=noreply@lifecaresalon.com
VITE_FROM_NAME=Life Care Salon
```

**For Next.js:**
```env
NEXT_PUBLIC_FROM_EMAIL=noreply@lifecaresalon.com
NEXT_PUBLIC_FROM_NAME=Life Care Salon
```

## WhatsApp Link Format

The generated WhatsApp link includes:
- Customer's phone number (cleaned and formatted)
- A personalized message template:
  ```
  Hello [Customer Name], thank you for choosing Life Care Salon for your [Service Name]! 
  We hope you had a wonderful experience with us. 🙏

  How would you rate your experience today? Your feedback helps us serve you better. 
  We'd love to hear from you!

  Thank you for trusting us with your beauty needs. 💫

  - Life Care Salon Team
  ```

## Usage

The feature works automatically - no additional configuration needed after setting up the environment variables!

When you mark a service as complete:
1. Click the "Complete" button on any pending service
2. The system will:
   - Update the service status
   - Update worker earnings (if applicable)
   - Send the notification email to your marketing team

## Email Template Preview

The email includes:
- Professional header with salon branding
- Customer information card (name, phone, email)
- Service details (name, category, price, date)
- Large green "Open WhatsApp Chat" button
- Footer with system information

## Testing

In development mode (when no email service is configured), the system will:
- Log the email details to the console
- Show that the notification was sent (but won't actually send an email)
- Allow you to test the complete workflow

## Troubleshooting

### Email Not Sending
1. Check that `NEXT_PUBLIC_MARKETING_TEAM_EMAIL` is set correctly
2. Verify your email service API keys are configured
3. Check the browser console for error messages
4. Ensure the customer has a phone number in the system

### WhatsApp Link Not Working
1. Verify the phone number format in your database (should include country code)
2. The link will only appear if the customer has a phone number
3. Check that the phone number doesn't have invalid characters

### No Email Received
- Check spam/junk folder
- Verify the marketing team email address is correct
- Check that at least one email provider is configured

## Privacy & Security

- Customer data is only sent to the configured marketing team email
- The WhatsApp link is automatically generated and doesn't expose customer data in URLs
- Email templates are HTML-encoded to prevent XSS attacks
- Phone numbers are cleaned and validated before use

## Customization

To customize the email template or WhatsApp message, edit the file:
`src/utils/clientNotification.ts`

Key functions to modify:
- `createClientDetailsEmail()` - Email HTML/text content
- `generateWhatsAppLink()` - WhatsApp link generation
- Message template in `createClientDetailsEmail()` function (lines 31-43)

