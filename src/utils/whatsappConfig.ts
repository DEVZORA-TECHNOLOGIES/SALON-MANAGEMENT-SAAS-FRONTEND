/**
 * WhatsApp Business API Configuration Helper
 * This file helps configure and test WhatsApp Business API integration
 */

export interface WhatsAppConfig {
  apiKey: string;
  phoneNumberId: string;
  apiBaseUrl: string;
  marketingTeamNumber: string;
}

export interface WhatsAppTestResult {
  success: boolean;
  message: string;
  details?: any;
  error?: string;
}

/**
 * Validate WhatsApp Business API configuration
 */
export const validateWhatsAppConfig = (config: Partial<WhatsAppConfig>): { isValid: boolean; errors: string[] } => {
  const errors: string[] = [];

  if (!config.apiKey) {
    errors.push('WhatsApp API Key is required');
  }

  if (!config.phoneNumberId) {
    errors.push('WhatsApp Phone Number ID is required');
  }

  if (!config.apiBaseUrl) {
    errors.push('WhatsApp API Base URL is required');
  }

  if (!config.marketingTeamNumber) {
    errors.push('Marketing team WhatsApp number is required');
  }

  // Validate phone number format
  if (config.marketingTeamNumber && !/^\+?[1-9]\d{1,14}$/.test(config.marketingTeamNumber.replace(/\s/g, ''))) {
    errors.push('Marketing team number must be in international format (e.g., +256700000000)');
  }

  return {
    isValid: errors.length === 0,
    errors
  };
};

/**
 * Test WhatsApp Business API connection
 */
export const testWhatsAppConnection = async (config: WhatsAppConfig): Promise<WhatsAppTestResult> => {
  try {
    console.log('Testing WhatsApp Business API connection...');

    // Test API connection by getting phone number info
    const response = await fetch(`${config.apiBaseUrl}/${config.phoneNumberId}`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${config.apiKey}`,
      },
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(`API connection failed: ${errorData.error?.message || 'Unknown error'}`);
    }

    const phoneInfo = await response.json();
    console.log('WhatsApp API connection successful:', phoneInfo);

    return {
      success: true,
      message: 'WhatsApp Business API connection successful',
      details: {
        phoneNumber: phoneInfo.display_phone_number,
        verifiedName: phoneInfo.verified_name,
        status: phoneInfo.code_verification_status
      }
    };

  } catch (error) {
    console.error('WhatsApp API test failed:', error);
    return {
      success: false,
      message: 'WhatsApp Business API connection failed',
      error: error instanceof Error ? error.message : 'Unknown error'
    };
  }
};

/**
 * Send test message to verify WhatsApp integration
 */
export const sendTestMessage = async (config: WhatsAppConfig): Promise<WhatsAppTestResult> => {
  try {
    console.log('Sending test message via WhatsApp Business API...');

    const testMessage = {
      messaging_product: 'whatsapp',
      to: config.marketingTeamNumber.replace(/\D/g, ''),
      type: 'text',
      text: {
        body: `🧪 *Test Message from Life Care Salon*

This is a test message to verify WhatsApp Business API integration is working correctly.

*System Status:* ✅ Active
*Timestamp:* ${new Date().toLocaleString('en-US')}
*Integration:* WhatsApp Business API
*Phone Number:* ${config.phoneNumberId}

If you receive this message, the WhatsApp integration is working properly! 🎉

Best regards,
Life Care Salon System 🤖`
      }
    };

    const response = await fetch(`${config.apiBaseUrl}/${config.phoneNumberId}/messages`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${config.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(testMessage)
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(`Failed to send test message: ${errorData.error?.message || 'Unknown error'}`);
    }

    const result = await response.json();
    console.log('Test message sent successfully:', result);

    return {
      success: true,
      message: 'Test message sent successfully',
      details: result
    };

  } catch (error) {
    console.error('Test message failed:', error);
    return {
      success: false,
      message: 'Failed to send test message',
      error: error instanceof Error ? error.message : 'Unknown error'
    };
  }
};

/**
 * Get environment configuration
 */
export const getWhatsAppConfigFromEnv = (): Partial<WhatsAppConfig> => {
  return {
    apiKey: process.env.WHATSAPP_BUSINESS_API_KEY || process.env.NEXT_PUBLIC_WHATSAPP_API_KEY,
    phoneNumberId: process.env.WHATSAPP_PHONE_NUMBER_ID || process.env.NEXT_PUBLIC_WHATSAPP_PHONE_NUMBER_ID,
    apiBaseUrl: process.env.WHATSAPP_API_BASE_URL || process.env.NEXT_PUBLIC_WHATSAPP_API_BASE_URL,
    marketingTeamNumber: process.env.WHATSAPP_MARKETING_NUMBER || process.env.NEXT_PUBLIC_WHATSAPP_MARKETING_NUMBER
  };
};

/**
 * Complete WhatsApp setup test
 */
export const runCompleteWhatsAppTest = async (config: WhatsAppConfig): Promise<WhatsAppTestResult> => {
  try {
    console.log('Running complete WhatsApp setup test...');

    // Step 1: Validate configuration
    const validation = validateWhatsAppConfig(config);
    if (!validation.isValid) {
      return {
        success: false,
        message: 'Configuration validation failed',
        error: validation.errors.join(', ')
      };
    }

    // Step 2: Test API connection
    const connectionTest = await testWhatsAppConnection(config);
    if (!connectionTest.success) {
      return connectionTest;
    }

    // Step 3: Send test message
    const messageTest = await sendTestMessage(config);
    if (!messageTest.success) {
      return messageTest;
    }

    return {
      success: true,
      message: 'Complete WhatsApp setup test passed successfully!',
      details: {
        connection: connectionTest.details,
        message: messageTest.details
      }
    };

  } catch (error) {
    console.error('Complete WhatsApp test failed:', error);
    return {
      success: false,
      message: 'Complete WhatsApp test failed',
      error: error instanceof Error ? error.message : 'Unknown error'
    };
  }
};
