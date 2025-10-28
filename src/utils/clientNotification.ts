/**
 * Client Notification via Email
 * Sends client details with WhatsApp link to marketing team when service is completed
 */

export interface ClientDetails {
  name: string;
  phone: string | null;
  email: string | null;
  serviceName: string;
  serviceCategory: string;
  servicePrice: number;
  serviceDate: string;
}

export interface ClientNotificationConfig {
  marketingTeamEmail: string;
  salonName?: string;
}

/**
 * Generate WhatsApp link for a phone number
 */
export const generateWhatsAppLink = (phone: string, template?: string): string => {
  if (!phone) return '';
  
  // Clean the phone number - remove spaces, dashes, and keep only digits and +
  const cleanPhone = phone.replace(/[\s-]/g, '');
  
  // Remove leading + if exists and add it back properly
  const formattedPhone = cleanPhone.startsWith('+') ? cleanPhone : `+${cleanPhone}`;
  
  // URL encode the message if template is provided
  const encodedMessage = template 
    ? encodeURIComponent(template)
    : encodeURIComponent(`Hello ${phone}, this is a message from Life Care Salon.`);
  
  return `https://wa.me/${formattedPhone.replace(/\+/g, '')}?text=${encodedMessage}`;
};

/**
 * Create professional HTML email content with WhatsApp link
 */
const createClientDetailsEmail = (
  client: ClientDetails,
  config: ClientNotificationConfig
): { html: string; text: string } => {
  const salonName = config.salonName || 'Life Care Salon';
  const templateMessage = `Hello ${client.name}, thank you for choosing ${salonName} for your ${client.serviceName}! We hope you had a wonderful experience with us. 🙏

How would you rate your experience today? Your feedback helps us serve you better. We'd love to hear from you!

Thank you for trusting us with your beauty needs. 💫

- ${salonName} Team`;

  const whatsappLink = client.phone ? generateWhatsAppLink(client.phone, templateMessage) : '';
  const serviceDate = new Date(client.serviceDate).toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });

  const html = `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>New Service Completed - ${client.name}</title>
    <style>
        body { 
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
            line-height: 1.6; 
            color: #333; 
            margin: 0; 
            padding: 0;
            background-color: #f4f4f4;
        }
        .email-container {
            max-width: 600px;
            margin: 20px auto;
            background: white;
            border-radius: 8px;
            overflow: hidden;
            box-shadow: 0 2px 8px rgba(0,0,0,0.1);
        }
        .header {
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            color: white;
            padding: 30px 20px;
            text-align: center;
        }
        .header h1 {
            margin: 0;
            font-size: 24px;
            font-weight: 600;
        }
        .header p {
            margin: 5px 0 0 0;
            opacity: 0.9;
            font-size: 14px;
        }
        .content {
            padding: 30px 20px;
        }
        .client-info {
            background: #f8f9fa;
            padding: 20px;
            border-radius: 8px;
            margin: 20px 0;
            border-left: 4px solid #667eea;
        }
        .info-row {
            display: flex;
            padding: 8px 0;
            border-bottom: 1px solid #e0e0e0;
        }
        .info-row:last-child {
            border-bottom: none;
        }
        .info-label {
            font-weight: 600;
            color: #667eea;
            min-width: 140px;
            font-size: 14px;
        }
        .info-value {
            color: #333;
            font-size: 14px;
            flex: 1;
        }
        .service-details {
            background: #fff3cd;
            padding: 20px;
            border-radius: 8px;
            margin: 20px 0;
            border: 1px solid #ffc107;
        }
        .service-name {
            font-size: 18px;
            font-weight: 600;
            color: #856404;
            margin: 0 0 10px 0;
        }
        .service-price {
            font-size: 20px;
            font-weight: 700;
            color: #667eea;
            margin: 10px 0;
        }
        .whatsapp-button {
            display: block;
            background: #25D366;
            color: white;
            text-decoration: none;
            padding: 16px 30px;
            border-radius: 8px;
            text-align: center;
            font-weight: 600;
            font-size: 16px;
            margin: 30px 0;
            transition: background 0.3s ease;
            box-shadow: 0 2px 8px rgba(37, 211, 102, 0.3);
        }
        .whatsapp-button:hover {
            background: #20BD5A;
        }
        .whatsapp-button:active {
            transform: translateY(1px);
        }
        .button-icon {
            font-size: 20px;
            margin-right: 8px;
            vertical-align: middle;
        }
        .footer {
            background: #f8f9fa;
            padding: 20px;
            text-align: center;
            font-size: 12px;
            color: #666;
            border-top: 1px solid #e0e0e0;
        }
        .note {
            background: #e8f5e9;
            padding: 15px;
            border-radius: 8px;
            margin: 20px 0;
            border-left: 4px solid #4caf50;
            font-size: 14px;
            color: #2e7d32;
        }
    </style>
</head>
<body>
    <div class="email-container">
        <div class="header">
            <h1>🎉 New Service Completed</h1>
            <p>Ready for Follow-up with Customer</p>
        </div>
        
        <div class="content">
            <p>Dear Marketing Team,</p>
            
            <p>A service has just been completed and the customer is ready for follow-up. Here are the client details:</p>
            
            <div class="client-info">
                <div class="info-row">
                    <span class="info-label">Customer Name:</span>
                    <span class="info-value">${client.name}</span>
                </div>
                ${client.phone ? `
                <div class="info-row">
                    <span class="info-label">Phone Number:</span>
                    <span class="info-value">${client.phone}</span>
                </div>
                ` : ''}
                ${client.email ? `
                <div class="info-row">
                    <span class="info-label">Email Address:</span>
                    <span class="info-value">${client.email}</span>
                </div>
                ` : ''}
            </div>
            
            <div class="service-details">
                <div class="service-name">${client.serviceName}</div>
                <p style="margin: 5px 0; color: #666; font-size: 14px;">
                    <strong>Category:</strong> ${client.serviceCategory}
                </p>
                <p style="margin: 5px 0; color: #666; font-size: 14px;">
                    <strong>Date:</strong> ${serviceDate}
                </p>
                <div class="service-price">UGX ${client.servicePrice.toLocaleString()}</div>
            </div>
            
            ${whatsappLink ? `
            <div class="note">
                <strong>📱 WhatsApp Link Ready:</strong> Click the button below to open a WhatsApp chat with the customer including a personalized follow-up message template.
            </div>
            
            <a href="${whatsappLink}" class="whatsapp-button" target="_blank">
                <span class="button-icon">💬</span>
                Open WhatsApp Chat with ${client.name}
            </a>
            ` : `
            <div class="note" style="background: #fff3cd; border-left-color: #ffc107;">
                <strong>⚠️ Note:</strong> No phone number available for this customer. You may need to contact them through other means.
            </div>
            `}
            
            <p style="margin-top: 30px;">Thank you for ensuring excellent customer engagement! 🚀</p>
            
            <p style="margin-top: 20px;">
                <strong>Best regards,</strong><br>
                ${salonName} Management System
            </p>
        </div>
        
        <div class="footer">
            <p>This email was automatically generated after service completion</p>
            <p>Generated on: ${new Date().toLocaleString('en-US', { timeZone: 'Africa/Kampala' })}</p>
            <p style="margin-top: 10px; color: #999;">© ${new Date().getFullYear()} ${salonName}. All rights reserved.</p>
        </div>
    </div>
</body>
</html>
  `;

  const text = `
🎉 New Service Completed - ${client.name}

Dear Marketing Team,

A service has just been completed and the customer is ready for follow-up. Here are the client details:

Customer Information:
-------------------
Name: ${client.name}
${client.phone ? `Phone: ${client.phone}\n` : ''}${client.email ? `Email: ${client.email}\n` : ''}

Service Details:
---------------
Service: ${client.serviceName}
Category: ${client.serviceCategory}
Date: ${serviceDate}
Price: UGX ${client.servicePrice.toLocaleString()}

${whatsappLink ? `
WhatsApp Follow-up:
------------------
🔗 ${whatsappLink}

Click the link above to open WhatsApp with the customer and send them a personalized follow-up message.

` : `
⚠️ Note: No phone number available for this customer.
`}

Thank you for ensuring excellent customer engagement! 🚀

Best regards,
${salonName} Management System

---
This email was automatically generated after service completion
Generated on: ${new Date().toLocaleString('en-US', { timeZone: 'Africa/Kampala' })}
© ${new Date().getFullYear()} ${salonName}
  `;

  return { html, text };
};

/**
 * Send client details notification via email
 */
export const sendClientNotificationEmail = async (
  client: ClientDetails,
  config: ClientNotificationConfig
): Promise<{ success: boolean; message: string; error?: string }> => {
  try {
    console.log('📧 === EMAIL NOTIFICATION STARTED ===');
    console.log('Preparing to send client notification email...');
    
    if (!config.marketingTeamEmail) {
      console.warn('❌ No marketing team email configured. Notification skipped.');
      return {
        success: false,
        message: 'No marketing team email configured',
        error: 'Marketing team email not set'
      };
    }

    console.log('✅ Marketing email configured:', config.marketingTeamEmail);
    console.log('Client details:', {
      name: client.name,
      phone: client.phone ? 'Yes' : 'No',
      email: client.email ? 'Yes' : 'No',
      service: client.serviceName
    });

    // Create email content
    const emailContent = createClientDetailsEmail(client, config);
    
    const emailMessage = {
      to: config.marketingTeamEmail,
      subject: `🎉 New Service Completed - Follow-up with ${client.name}`,
      htmlContent: emailContent.html,
      textContent: emailContent.text
    };

    console.log('📤 Attempting to send email...');
    console.log('Email to:', config.marketingTeamEmail);
    console.log('Customer:', client.name);
    console.log('Service:', client.serviceName);

    // Send email using existing infrastructure
    const result = await sendEmail(emailMessage, config);

    console.log('✅ Email sent successfully!', result);
    console.log('📧 === EMAIL NOTIFICATION COMPLETED ===');
    
    return {
      success: true,
      message: `Client notification sent to ${config.marketingTeamEmail}`
    };

  } catch (error) {
    console.error('❌ === EMAIL NOTIFICATION FAILED ===');
    console.error('Error details:', error);
    return {
      success: false,
      message: 'Failed to send client notification',
      error: error instanceof Error ? error.message : 'Unknown error'
    };
  }
};

interface EmailMessageParams {
  to: string;
  subject: string;
  htmlContent: string;
  textContent: string;
}

/**
 * Send email using different methods (from emailIntegration.ts)
 */
const sendEmail = async (
  emailMessage: EmailMessageParams, 
  config: ClientNotificationConfig
): Promise<{ success: boolean; messageId?: string }> => {
  console.log('📮 === CHOOSING EMAIL SENDING METHOD ===');
  
  // Note: EmailJS is designed for contact forms (user sending email from browser)
  // Not ideal for server-to-server notifications. Skip it for now.
  // If you want to use EmailJS, you'll need to configure the template with a fixed recipient
  /*
  const emailjsServiceId = getEnvVar('VITE_EMAILJS_SERVICE_ID') || getEnvVar('NEXT_PUBLIC_EMAILJS_SERVICE_ID');
  if (emailjsServiceId) {
    console.log('📧 Trying EmailJS...');
    try {
      const result = await sendViaEmailJS(emailMessage, config);
      console.log('✅ EmailJS succeeded');
      return result;
    } catch (error) {
      console.warn('❌ EmailJS failed:', error);
      console.log('Trying next method...');
    }
  }
  */
  
  // Method 2: Using SendGrid API
  const sendgridKey = getEnvVar('VITE_SENDGRID_API_KEY') || getEnvVar('SENDGRID_API_KEY') || getEnvVar('NEXT_PUBLIC_SENDGRID_API_KEY');
  if (sendgridKey) {
    console.log('📧 Trying SendGrid...');
    return await sendViaSendGrid(emailMessage, config);
  }
  
  // Method 3: Using Resend API
  const resendKey = getEnvVar('VITE_RESEND_API_KEY') || getEnvVar('RESEND_API_KEY') || getEnvVar('NEXT_PUBLIC_RESEND_API_KEY');
  if (resendKey) {
    console.log('📧 Trying Resend...');
    return await sendViaResend(emailMessage, config);
  }
  
  // Fallback: Log email (for development/testing)
  console.log('📧 === USING DEVELOPMENT MODE (No email sent) ===');
  console.log('Email would be sent to:', emailMessage.to);
  console.log('Subject:', emailMessage.subject);
  console.log('This is development mode - configure an email service to actually send emails.');
  
  return { success: true, messageId: 'dev-' + Date.now() };
};

/**
 * Send via EmailJS (Client-side)
 * Note: EmailJS is optional and will only be used if installed and configured
 */
const sendViaEmailJS = async (
  emailMessage: EmailMessageParams, 
  config: ClientNotificationConfig
): Promise<{ success: boolean; messageId?: string }> => {
  try {
    const serviceId = getEnvVar('VITE_EMAILJS_SERVICE_ID') || getEnvVar('NEXT_PUBLIC_EMAILJS_SERVICE_ID');
    const templateId = getEnvVar('VITE_EMAILJS_TEMPLATE_ID') || getEnvVar('NEXT_PUBLIC_EMAILJS_TEMPLATE_ID') || 'default';
    const publicKey = getEnvVar('VITE_EMAILJS_PUBLIC_KEY') || getEnvVar('NEXT_PUBLIC_EMAILJS_PUBLIC_KEY');
    
    console.log('📧 EmailJS - Starting email send process...');
    console.log('📧 EmailJS - Service ID:', serviceId ? 'Found' : 'Not found');
    console.log('📧 EmailJS - Template ID:', templateId);
    console.log('📧 EmailJS - Public Key:', publicKey ? 'Found' : 'Not found');
    
    // Try to dynamically import EmailJS
    // This will only work if @emailjs/browser is installed
    console.log('📧 EmailJS - Attempting to import @emailjs/browser...');
    const emailjs = await import('@emailjs/browser').catch((error) => {
      console.error('📧 EmailJS - Failed to import package:', error);
      return null;
    });
    
    if (!emailjs) {
      const error = 'EmailJS package not found. Install with: npm install @emailjs/browser';
      console.error('❌', error);
      throw new Error(error);
    }
    
    console.log('✅ EmailJS - Package imported successfully');
    
    // EmailJS requires specific template parameters based on your template
    // Adjust these to match your EmailJS template variables
    const templateParams = {
      to_email: emailMessage.to,  // The recipient email
      to_name: 'Marketing Team',    // The recipient name
      subject: emailMessage.subject,
      message: emailMessage.htmlContent,  // The email content (HTML)
      reply_to: emailMessage.to,
      from_name: 'Life Care Salon System',
      from_email: 'noreply@lifecaresalon.com',
      // Add any other template variables your EmailJS template uses
      customer_info: emailMessage.htmlContent,  // Fallback for content
    };

    console.log('📧 EmailJS - Template params:', {
      to_email: emailMessage.to,
      subject: emailMessage.subject,
      has_content: !!emailMessage.htmlContent
    });
    console.log('📧 EmailJS - Attempting to send email...');

    // Use the send method from EmailJS
    const sendFunction = emailjs.default?.send || emailjs.send;
    
    const result = await sendFunction(
      serviceId!,
      templateId!,
      templateParams,
      publicKey!
    );

    console.log('✅ EmailJS - Email sent successfully:', result);
    return { success: true, messageId: result.text || result.toString() };
  } catch (error) {
    console.error('❌ EmailJS - Error occurred:', error);
    throw error;
  }
};

/**
 * Send via SendGrid API
 */
const sendViaSendGrid = async (
  emailMessage: EmailMessageParams, 
  config: ClientNotificationConfig
): Promise<{ success: boolean; messageId?: string }> => {
  try {
    const apiKey = process.env.SENDGRID_API_KEY || process.env.NEXT_PUBLIC_SENDGRID_API_KEY;
    
    const emailData = {
      personalizations: [{
        to: [{ email: emailMessage.to }],
        subject: emailMessage.subject
      }],
      from: { 
        email: process.env.NEXT_PUBLIC_FROM_EMAIL || 'noreply@lifecaresalon.com',
        name: process.env.NEXT_PUBLIC_FROM_NAME || 'Life Care Salon'
      },
      content: [
        { type: 'text/html', value: emailMessage.htmlContent },
        { type: 'text/plain', value: emailMessage.textContent }
      ]
    };

    const response = await fetch('https://api.sendgrid.com/v3/mail/send', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(emailData)
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(`SendGrid error: ${errorData.errors?.[0]?.message || 'Unknown error'}`);
    }

    return { success: true, messageId: response.headers.get('X-Message-Id') || 'sendgrid-' + Date.now() };
  } catch (error) {
    console.error('SendGrid error:', error);
    throw error;
  }
};

/**
 * Send via Resend API
 */
const sendViaResend = async (
  emailMessage: EmailMessageParams, 
  config: ClientNotificationConfig
): Promise<{ success: boolean; messageId?: string }> => {
  try {
    console.log('📧 Resend - Starting email send process...');
    
    // Get API key from environment variables
    const apiKey = getEnvVar('VITE_RESEND_API_KEY') || getEnvVar('RESEND_API_KEY') || getEnvVar('NEXT_PUBLIC_RESEND_API_KEY');
    console.log('📧 Resend - API Key:', apiKey ? 'Found' : 'NOT FOUND');
    
    if (!apiKey) {
      throw new Error('Resend API key not configured. Set VITE_RESEND_API_KEY in your .env.local file');
    }

    // Get from email and name with proper fallbacks
    const fromEmail = getEnvVar('VITE_FROM_EMAIL') || getEnvVar('NEXT_PUBLIC_FROM_EMAIL') || 'onboarding@resend.dev';
    const fromName = getEnvVar('VITE_FROM_NAME') || getEnvVar('NEXT_PUBLIC_FROM_NAME') || 'Life Care Salon';
    
    console.log('📧 Resend - From:', `${fromName} <${fromEmail}>`);
    console.log('📧 Resend - To:', emailMessage.to);
    console.log('📧 Resend - Subject:', emailMessage.subject);
    
    const emailData = {
      from: `${fromName} <${fromEmail}>`,
      to: [emailMessage.to],
      subject: emailMessage.subject,
      html: emailMessage.htmlContent,
      text: emailMessage.textContent
    };

    console.log('📧 Resend - Sending email via Resend API...');
    
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(emailData)
    });

    console.log('📧 Resend - Response status:', response.status);

    if (!response.ok) {
      let errorMessage = 'Unknown error';
      try {
        const errorData = await response.json();
        errorMessage = errorData.message || errorData.error || JSON.stringify(errorData);
        console.error('📧 Resend - Error details:', errorData);
      } catch (e) {
        console.error('📧 Resend - Could not parse error response');
      }
      throw new Error(`Resend API error (${response.status}): ${errorMessage}`);
    }

    const result = await response.json();
    console.log('✅ Resend - Email sent successfully!', result);
    return { success: true, messageId: result.id };
  } catch (error) {
    console.error('❌ Resend - Error occurred:', error);
    throw error;
  }
};

/**
 * Get environment variable - works with both Vite and Next.js
 */
const getEnvVar = (key: string): string | undefined => {
  // Try Vite's import.meta.env first (for VITE_ prefixed variables)
  try {
    // Direct access to import.meta.env (Vite compiles this at build time)
    if (typeof import.meta !== 'undefined' && import.meta.env) {
      const value = import.meta.env[key];
      console.log(`[getEnvVar] Vite import.meta.env.${key} = ${value}`);
      if (value) return value;
    }
  } catch (e) {
    console.log(`[getEnvVar] Error accessing import.meta.env: ${e}`);
  }

  // Try Next.js/Node.js process.env
  try {
    if (typeof process !== 'undefined' && process.env) {
      const env = process.env as Record<string, string | undefined>;
      const value = env[key];
      console.log(`[getEnvVar] process.env.${key} = ${value}`);
      if (value) return value;
    }
  } catch (e) {
    console.log(`[getEnvVar] Error accessing process.env: ${e}`);
  }

  console.log(`[getEnvVar] ${key} not found in any environment source`);
  return undefined;
};

/**
 * Get marketing team email from environment variables
 */
export const getMarketingTeamEmail = (): string | undefined => {
  console.log('📧 [getMarketingTeamEmail] Called - attempting to retrieve email...');

  const email = getEnvVar('VITE_MARKETING_TEAM_EMAIL')
    || getEnvVar('VITE_MARKETING_EMAIL')
    || getEnvVar('NEXT_PUBLIC_MARKETING_TEAM_EMAIL')
    || getEnvVar('MARKETING_TEAM_EMAIL');

  console.log(`📧 [getMarketingTeamEmail] Result: ${email ? 'Found: ' + email : 'NOT FOUND'}`);

  return email;
};

