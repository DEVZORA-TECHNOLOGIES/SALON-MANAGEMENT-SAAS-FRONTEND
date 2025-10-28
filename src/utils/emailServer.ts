/**
 * Email Server Utility
 * Sends emails using nodemailer (similar to the reference backend implementation)
 * 
 * Note: This requires a backend endpoint. For now, this is a placeholder that
 * will be replaced with an actual serverless function or backend endpoint.
 */

import { getMarketingTeamEmail } from './clientNotification';
import type { ClientNotificationConfig } from './clientNotification';

export interface ClientDetails {
  name: string;
  phone: string | null;
  email: string | null;
  serviceName: string;
  serviceCategory: string;
  servicePrice: number;
  serviceDate: string;
}

/**
 * Generate WhatsApp link for a phone number
 * Automatically adds +256 country code for Uganda if missing
 */
export const generateWhatsAppLink = (phone: string, template?: string): string => {
  if (!phone) return '';
  
  // Clean the phone number - remove spaces, dashes, and keep only digits and +
  const cleanPhone = phone.replace(/[\s-]/g, '');
  
  let formattedPhone = cleanPhone;
  
  // Add +256 (Uganda) country code if not present
  if (!formattedPhone.startsWith('+')) {
    // Check if it already starts with 256
    if (formattedPhone.startsWith('256')) {
      formattedPhone = `+${formattedPhone}`;
    } else {
      // Assume it's a local number and add +256
      formattedPhone = `+256${formattedPhone.replace(/^0/, '')}`; // Remove leading 0 if present
    }
  } else if (!formattedPhone.startsWith('+256')) {
    // Has country code but not Uganda, check if it's a local number
    if (formattedPhone.startsWith('+0')) {
      // Remove + and 0, then add +256
      formattedPhone = `+256${cleanPhone.replace(/^\+?0?/, '')}`;
    } else if (cleanPhone.length < 10) {
      // Local number without country code
      const localNumber = cleanPhone.replace(/^0/, '');
      formattedPhone = `+256${localNumber}`;
    }
  }
  
  console.log(`📱 Original phone: ${phone} → Formatted: ${formattedPhone}`);
  
  // URL encode the message if template is provided
  const encodedMessage = template 
    ? encodeURIComponent(template)
    : encodeURIComponent(`Hello, this is a message from Life Care Salon.`);
  
  return `https://wa.me/${formattedPhone.replace(/\+/g, '')}?text=${encodedMessage}`;
};

/**
 * Send email with client details and WhatsApp link
 * Tries backend first, then falls back to clientNotification providers (Resend, SendGrid)
 */
export const sendClientFollowUpEmail = async (
  client: ClientDetails
): Promise<{ success: boolean; message: string; error?: string }> => {
  try {
    console.log('📧 === FOLLOW-UP EMAIL WORKFLOW STARTED ===');
    console.log('Client:', client.name);

    const marketingEmail = getMarketingTeamEmail();
    console.log('📧 Marketing email:', marketingEmail ? 'Configured' : 'NOT configured');

    if (!marketingEmail) {
      console.error('❌ Marketing email is empty!');
      return {
        success: false,
        message: 'Marketing team email not configured',
        error: 'Set VITE_MARKETING_TEAM_EMAIL in .env.local'
      };
    }

    // Create the message text
    const messageText = `Hello ${client.name}, thank you for choosing Life Care Salon! We hope you enjoyed your ${client.serviceName}. We'd love to hear your feedback! 🙏`;
    const whatsappLink = client.phone ? generateWhatsAppLink(client.phone, messageText) : '';

    const subject = `Follow-up on client: ${client.name}`;
    
    // Plain text body
    const body = `Hello Marketing Team,

Follow-up on client: ${client.name}
Phone: ${client.phone || 'Not provided'}
Email: ${client.email || 'Not provided'}
Service: ${client.serviceName}
Category: ${client.serviceCategory}
Date: ${new Date(client.serviceDate).toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    })}

${whatsappLink ? `WhatsApp Link: ${whatsappLink}
Click the link to send a directive message` : 'No phone number available'}

Best regards,
Life Care Salon System
`;

    // HTML body for clickable links
    const htmlBody = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #333;">Follow-up Notification</h2>
        <div style="background-color: #f5f5f5; padding: 15px; border-radius: 5px; margin: 20px 0;">
          <h3 style="color: #666; margin-top: 0;">Client: ${client.name}</h3>
          <p><strong>Phone:</strong> ${client.phone || 'Not provided'}</p>
          <p><strong>Email:</strong> ${client.email || 'Not provided'}</p>
          <p><strong>Service:</strong> ${client.serviceName}</p>
          <p><strong>Category:</strong> ${client.serviceCategory}</p>
          <p><strong>Date:</strong> ${new Date(client.serviceDate).toLocaleDateString('en-US', {
            weekday: 'long',
            year: 'numeric',
            month: 'long',
            day: 'numeric'
          })}</p>
        </div>
        
        ${whatsappLink ? `
          <p style="text-align: center; color: #333; font-size: 16px; margin: 20px 0;">
            <strong>Click the WhatsApp link below to send a directive message</strong>
          </p>
          <div style="text-align: center; margin: 20px 0;">
            <a href="${whatsappLink}" 
               style="background-color: #25D366; color: white; padding: 15px 30px; text-decoration: none; border-radius: 5px; display: inline-block; font-weight: bold;">
              📱 Open WhatsApp Chat
            </a>
          </div>
          <p style="text-align: center; color: #666; font-size: 12px;">
            Or copy this link: <code style="background-color: #f5f5f5; padding: 5px; border-radius: 3px;">${whatsappLink}</code>
          </p>
        ` : '<p style="color: #999; font-style: italic;">No phone number available</p>'}
        
        <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;">
        <p style="color: #999; font-size: 12px; text-align: center;">
          Best regards,<br>Life Care Salon System
        </p>
      </div>
    `;

    // TRY METHOD 1: Backend Email Server (Nodemailer + Gmail)
    console.log('🔵 Attempting Method 1: Backend Email Server...');
    try {
      // In production, use environment variable; in development, use localhost
      const BACKEND_URL = import.meta.env.PROD 
        ? (getEnvVar('VITE_BACKEND_URL') || '')
        : (getEnvVar('VITE_BACKEND_URL') || 'http://localhost:8081');
      
      if (!BACKEND_URL) {
        throw new Error('Backend URL not configured. Set VITE_BACKEND_URL in environment variables.');
      }
      
      console.log('📤 Backend URL:', BACKEND_URL);

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 5000); // 5 second timeout

      const response = await fetch(`${BACKEND_URL}/send-email`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to_email: marketingEmail,
          subject,
          body,
          html: htmlBody,
          whatsapp_link: whatsappLink,
          client_name: client.name,
          phone_number: client.phone,
          service: client.serviceName
        }),
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      if (response.ok) {
        const result = await response.json();
        console.log('✅ Backend email sent successfully:', result);
        return { success: true, message: result.message || 'Email sent successfully!' };
      } else {
        const errorText = await response.text();
        throw new Error(`Backend returned ${response.status}: ${errorText}`);
      }
    } catch (backendError) {
      console.warn('⚠️ Backend method failed:', backendError);
      console.log('🟡 Falling back to clientNotification providers...');

      // TRY METHOD 2: Fall back to clientNotification providers (Resend, SendGrid)
      try {
        const { sendClientNotificationEmail } = await import('./clientNotification');
        const clientConfig: ClientNotificationConfig = {
          marketingTeamEmail: marketingEmail,
          salonName: 'Life Care Salon'
        };

        const result = await sendClientNotificationEmail(client, clientConfig);

        if (result.success) {
          console.log('✅ Fallback email provider succeeded:', result.message);
          return { success: true, message: result.message };
        } else {
          throw new Error(result.error || result.message);
        }
      } catch (fallbackError) {
        console.error('❌ All email methods failed:', fallbackError);
        throw fallbackError;
      }
    }

  } catch (error) {
    console.error('❌ === FOLLOW-UP EMAIL WORKFLOW FAILED ===');
    console.error('Error:', error);
    return {
      success: false,
      message: 'Failed to send email',
      error: error instanceof Error ? error.message : 'Unknown error'
    };
  }
};

/**
 * Get environment variable
 */
const getEnvVar = (key: string): string | undefined => {
  try {
    const im = (import.meta as unknown) as { env?: Record<string, string | undefined> };
    const viteEnv = im && typeof im === 'object' ? im.env : undefined;
    if (viteEnv && typeof viteEnv === 'object') {
      const value = viteEnv[key];
      if (value) return value;
    }
  } catch (e) {
    // Ignore
  }
  
  try {
    if (typeof process !== 'undefined' && process.env) {
      const env = process.env as Record<string, string | undefined>;
      return env[key];
    }
  } catch (e) {
    // Ignore
  }
  
  return undefined;
};
