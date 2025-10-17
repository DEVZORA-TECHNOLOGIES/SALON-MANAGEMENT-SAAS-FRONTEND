import { generateDailyCustomerCSV, generateCSVFilename } from './csvExport';

export interface WhatsAppConfig {
  phoneNumber: string;
  apiKey?: string;
  webhookUrl?: string;
}

export interface WhatsAppMessage {
  to: string;
  message: string;
  filename?: string;
  fileContent?: string;
  fileType?: 'csv' | 'pdf' | 'image';
}

/**
 * Send CSV file via WhatsApp
 * This function handles sending the daily customer CSV to the marketing team
 */
export const sendCSVToWhatsApp = async (
  csvContent: string,
  date: Date,
  config: WhatsAppConfig
): Promise<{ success: boolean; message: string; error?: string }> => {
  try {
    const filename = generateCSVFilename(date);
    const reportDate = date.toLocaleDateString('en-US', { 
      weekday: 'long', 
      year: 'numeric', 
      month: 'long', 
      day: 'numeric' 
    });

    // Create the message content
    const message = `📊 *Life Care Salon - Daily Customer Report*

📅 *Date:* ${reportDate}
📁 *File:* ${filename}
📈 *Generated:* ${new Date().toLocaleString('en-US')}

This CSV contains all customer information from today's services for your WhatsApp marketing campaigns.

*Instructions:*
1. Download the attached CSV file
2. Import into your WhatsApp messaging system
3. Use customer data for review requests and follow-ups

*Data includes:*
• Customer names and contact info
• Service details and amounts
• Staff member information
• Payment methods
• Customer preferences and notes
• Visit history

Best regards,
Life Care Salon System 🤖`;

    // Send via WhatsApp API (implementation depends on chosen service)
    const result = await sendWhatsAppMessage({
      to: config.phoneNumber,
      message: message,
      filename: filename,
      fileContent: csvContent,
      fileType: 'csv'
    });

    return {
      success: true,
      message: `CSV sent successfully to ${config.phoneNumber}`,
      ...result
    };

  } catch (error) {
    console.error('Error sending CSV to WhatsApp:', error);
    return {
      success: false,
      message: 'Failed to send CSV to WhatsApp',
      error: error instanceof Error ? error.message : 'Unknown error'
    };
  }
};

/**
 * Send WhatsApp message with file attachment
 * This is a generic function that can be adapted for different WhatsApp services
 */
const sendWhatsAppMessage = async (messageData: WhatsAppMessage): Promise<any> => {
  // Option 1: WhatsApp Business API (Official) - PRIORITY
  if (process.env.WHATSAPP_BUSINESS_API_KEY || process.env.NEXT_PUBLIC_WHATSAPP_API_KEY) {
    console.log('Using WhatsApp Business API');
    return await sendViaWhatsAppBusinessAPI(messageData);
  }
  
  // Option 2: WhatsApp Web API (Third-party)
  if (process.env.WHATSAPP_WEB_API_URL || process.env.NEXT_PUBLIC_WHATSAPP_WEB_API_URL) {
    console.log('Using WhatsApp Web API');
    return await sendViaWhatsAppWebAPI(messageData);
  }
  
  // Option 3: Twilio WhatsApp API
  if (process.env.TWILIO_WHATSAPP_SID || process.env.NEXT_PUBLIC_TWILIO_WHATSAPP_SID) {
    console.log('Using Twilio WhatsApp API');
    return await sendViaTwilioWhatsApp(messageData);
  }
  
  // Fallback: Log message (for development/testing)
  console.log('WhatsApp message (development mode - no API configured):', {
    to: messageData.to,
    message: messageData.message,
    filename: messageData.filename,
    fileSize: messageData.fileContent?.length || 0
  });
  
  return { success: true, messageId: 'dev-' + Date.now() };
};

/**
 * Send via WhatsApp Business API (Official)
 */
const sendViaWhatsAppBusinessAPI = async (messageData: WhatsAppMessage) => {
  const apiKey = process.env.WHATSAPP_BUSINESS_API_KEY || process.env.NEXT_PUBLIC_WHATSAPP_API_KEY;
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID || process.env.NEXT_PUBLIC_WHATSAPP_PHONE_NUMBER_ID;
  const apiBaseUrl = process.env.WHATSAPP_API_BASE_URL || process.env.NEXT_PUBLIC_WHATSAPP_API_BASE_URL || 'https://graph.facebook.com/v18.0';
  
  if (!apiKey || !phoneNumberId) {
    throw new Error('WhatsApp Business API credentials not configured. Please set WHATSAPP_BUSINESS_API_KEY and WHATSAPP_PHONE_NUMBER_ID');
  }

  console.log('Sending via WhatsApp Business API:', {
    apiBaseUrl,
    phoneNumberId,
    to: messageData.to,
    filename: messageData.filename
  });

  try {
    // Create file attachment
    const fileBlob = new Blob([messageData.fileContent || ''], { type: 'text/csv' });
    const formData = new FormData();
    formData.append('file', fileBlob, messageData.filename);
    formData.append('type', 'text/csv');

    // Upload file first
    const uploadResponse = await fetch(`${apiBaseUrl}/${phoneNumberId}/media`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
      },
      body: formData
    });

    if (!uploadResponse.ok) {
      const errorData = await uploadResponse.json();
      console.error('WhatsApp file upload error:', errorData);
      throw new Error(`Failed to upload file to WhatsApp: ${errorData.error?.message || 'Unknown error'}`);
    }

    const uploadData = await uploadResponse.json();
    const mediaId = uploadData.id;

    console.log('File uploaded successfully:', { mediaId });

    // Send message with file
    const messagePayload = {
      messaging_product: 'whatsapp',
      to: messageData.to.replace(/\D/g, ''), // Remove non-digits
      type: 'document',
      document: {
        id: mediaId,
        filename: messageData.filename,
        caption: messageData.message
      }
    };

    console.log('Sending WhatsApp message:', messagePayload);

    const response = await fetch(`${apiBaseUrl}/${phoneNumberId}/messages`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(messagePayload)
    });

    if (!response.ok) {
      const errorData = await response.json();
      console.error('WhatsApp message error:', errorData);
      throw new Error(`WhatsApp API error: ${errorData.error?.message || 'Unknown error'}`);
    }

    const result = await response.json();
    console.log('WhatsApp message sent successfully:', result);
    return result;

  } catch (error) {
    console.error('WhatsApp Business API error:', error);
    throw error;
  }
};

/**
 * Send via WhatsApp Web API (Third-party service)
 */
const sendViaWhatsAppWebAPI = async (messageData: WhatsAppMessage) => {
  const apiUrl = process.env.WHATSAPP_WEB_API_URL;
  const apiKey = process.env.WHATSAPP_WEB_API_KEY;
  
  if (!apiUrl || !apiKey) {
    throw new Error('WhatsApp Web API credentials not configured');
  }

  const payload = {
    to: messageData.to,
    message: messageData.message,
    filename: messageData.filename,
    file: messageData.fileContent,
    fileType: messageData.fileType || 'csv'
  };

  const response = await fetch(apiUrl, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload)
  });

  if (!response.ok) {
    const errorData = await response.json();
    throw new Error(`WhatsApp Web API error: ${errorData.error || 'Unknown error'}`);
  }

  return await response.json();
};

/**
 * Send via Twilio WhatsApp API
 */
const sendViaTwilioWhatsApp = async (messageData: WhatsAppMessage) => {
  const accountSid = process.env.TWILIO_ACCOUNT_SID;
  const authToken = process.env.TWILIO_AUTH_TOKEN;
  const whatsappSid = process.env.TWILIO_WHATSAPP_SID;
  
  if (!accountSid || !authToken || !whatsappSid) {
    throw new Error('Twilio WhatsApp credentials not configured');
  }

  // For Twilio, we need to upload the file to a public URL first
  // This is a simplified implementation - in production, you'd upload to a cloud storage service
  const fileUrl = await uploadFileToCloudStorage(messageData.fileContent || '', messageData.filename || '');
  
  const payload = new URLSearchParams({
    To: `whatsapp:${messageData.to}`,
    From: `whatsapp:${whatsappSid}`,
    Body: messageData.message,
    MediaUrl: fileUrl
  });

  const response = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`, {
    method: 'POST',
    headers: {
      'Authorization': `Basic ${btoa(`${accountSid}:${authToken}`)}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: payload
  });

  if (!response.ok) {
    const errorData = await response.json();
    throw new Error(`Twilio error: ${errorData.message || 'Unknown error'}`);
  }

  return await response.json();
};

/**
 * Upload file to cloud storage (simplified implementation)
 * In production, you'd use AWS S3, Google Cloud Storage, etc.
 */
const uploadFileToCloudStorage = async (fileContent: string, filename: string): Promise<string> => {
  // This is a placeholder - implement actual cloud storage upload
  // For now, return a mock URL
  console.log(`Uploading file ${filename} to cloud storage...`);
  return `https://storage.example.com/files/${filename}`;
};

/**
 * Automated daily CSV generation and WhatsApp delivery
 * This function should be called by a scheduled job (cron, etc.)
 */
export const generateAndSendDailyCSV = async (
  date: Date = new Date(),
  whatsappConfig: WhatsAppConfig
): Promise<{ success: boolean; message: string; error?: string }> => {
  try {
    console.log(`Starting daily CSV generation for ${date.toISOString().split('T')[0]}`);

    // Generate CSV content
    const csvContent = await generateDailyCustomerCSV(date, {
      includePhoneNumbers: true,
      includeEmailAddresses: true,
      includeCustomerNotes: true,
      includeServiceHistory: true
    });

    // Send to WhatsApp
    const result = await sendCSVToWhatsApp(csvContent, date, whatsappConfig);

    console.log('Daily CSV generation completed:', result);
    return result;

  } catch (error) {
    console.error('Error in daily CSV generation:', error);
    return {
      success: false,
      message: 'Failed to generate and send daily CSV',
      error: error instanceof Error ? error.message : 'Unknown error'
    };
  }
};

/**
 * Test WhatsApp integration
 */
export const testWhatsAppIntegration = async (config: WhatsAppConfig): Promise<{ success: boolean; message: string }> => {
  try {
    const testMessage = {
      to: config.phoneNumber,
      message: `🧪 *Test Message from Life Care Salon*

This is a test message to verify WhatsApp integration is working correctly.

*System Status:* ✅ Active
*Timestamp:* ${new Date().toLocaleString('en-US')}
*Integration:* WhatsApp API

If you receive this message, the WhatsApp integration is working properly! 🎉`,
      filename: 'test.csv',
      fileContent: 'Customer ID,Customer Name\nTEST001,Test Customer',
      fileType: 'csv' as const
    };

    const result = await sendWhatsAppMessage(testMessage);
    
    return {
      success: true,
      message: 'WhatsApp test message sent successfully'
    };

  } catch (error) {
    return {
      success: false,
      message: `WhatsApp test failed: ${error instanceof Error ? error.message : 'Unknown error'}`
    };
  }
};
