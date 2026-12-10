import {
  buildCustomerWhatsAppDirectUrl,
  buildOrderReceivedWhatsAppMessage,
  normalizeWhatsAppPhoneDigits,
  type CustomerOrderRecord,
  type WhatsAppNotificationRecord,
} from '../data/orderStatusCore.ts';

export interface WhatsAppNotifierEnv {
  WHATSAPP_CLOUD_ACCESS_TOKEN?: string;
  WHATSAPP_PHONE_NUMBER_ID?: string;
  WHATSAPP_API_VERSION?: string;
  [key: string]: string | undefined;
}

export type FetchLike = typeof fetch;

export function createWhatsAppNotifier(
  env: WhatsAppNotifierEnv = process.env,
  fetchImpl: FetchLike = fetch
) {
  const getConfig = () => {
    const accessToken = (env.WHATSAPP_CLOUD_ACCESS_TOKEN ?? '').trim();
    const phoneNumberId = (env.WHATSAPP_PHONE_NUMBER_ID ?? '').trim();
    const apiVersion = (env.WHATSAPP_API_VERSION ?? 'v21.0').trim() || 'v21.0';
    return {
      accessToken,
      phoneNumberId,
      apiVersion,
      configured: Boolean(accessToken && phoneNumberId),
    };
  };

  const isCloudApiConfigured = (): boolean => getConfig().configured;

  const sendOrderReceivedNotification = async (
    order: CustomerOrderRecord,
    brandName = 'Gallery Sports'
  ): Promise<WhatsAppNotificationRecord> => {
    const recipientDigits = normalizeWhatsAppPhoneDigits(order.phone);
    const messageText = buildOrderReceivedWhatsAppMessage(order, brandName);
    const whatsappUrl = buildCustomerWhatsAppDirectUrl(order.phone, messageText);
    const sentAt = new Date().toISOString();

    if (!recipientDigits || recipientDigits.length < 7) {
      return {
        status: 'failed',
        mode: 'whatsapp-link',
        recipientDigits: '',
        messageText,
        whatsappUrl: '',
        sentAt,
        note: 'Customer phone number is missing or too short on this order.',
      };
    }

    const { accessToken, phoneNumberId, apiVersion, configured } = getConfig();
    if (!configured) {
      return {
        status: 'manual',
        mode: 'whatsapp-link',
        recipientDigits,
        messageText,
        whatsappUrl,
        sentAt,
        note: 'WhatsApp Cloud API credentials are not configured on the server; generated pre-filled WhatsApp Business dispatch link.',
      };
    }

    const endpoint = `https://graph.facebook.com/${encodeURIComponent(
      apiVersion
    )}/${encodeURIComponent(phoneNumberId)}/messages`;

    try {
      const response = await fetchImpl(endpoint, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          to: recipientDigits,
          type: 'text',
          text: {
            preview_url: false,
            body: messageText,
          },
        }),
      });

      const data = (await response.json().catch(() => ({}))) as {
        messages?: Array<{ id?: string }>;
        error?: { message?: string };
      };

      if (!response.ok) {
        return {
          status: 'failed',
          mode: 'cloud-api',
          recipientDigits,
          messageText,
          whatsappUrl,
          sentAt,
          note:
            data.error?.message ||
            `WhatsApp Cloud API returned HTTP ${response.status}. Use the direct WhatsApp link below as fallback.`,
        };
      }

      return {
        status: 'sent',
        mode: 'cloud-api',
        recipientDigits,
        messageText,
        whatsappUrl,
        sentAt,
        messageId: data.messages?.[0]?.id,
        note: 'Automatically dispatched via WhatsApp Business Cloud API.',
      };
    } catch (error) {
      return {
        status: 'failed',
        mode: 'cloud-api',
        recipientDigits,
        messageText,
        whatsappUrl,
        sentAt,
        note:
          error instanceof Error
            ? `WhatsApp Cloud API network error: ${error.message}`
            : 'WhatsApp Cloud API request failed; use direct WhatsApp link fallback.',
      };
    }
  };

  return {
    isCloudApiConfigured,
    sendOrderReceivedNotification,
  };
}
