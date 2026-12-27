import { DEFAULT_SHIPPING_SETTINGS, type ShippingLabelSettings } from './ordersWorkflowLogic';
import { DEFAULT_WHATSAPP_ORDER_NUMBER } from './shopData';

export interface BusinessContactDetails {
  phoneDisplay: string;
  phoneHref: string;
  whatsappHref: string;
  email: string;
  emailHref: string;
  address: string;
  shortAddress: string;
}

export const BUSINESS_CONTACT_EMAIL_DEFAULT = 'gallerysportsshop@gmail.com';

export function buildTelHref(phone: string): string {
  const cleaned = phone.replace(/[^\d+]/g, '');
  return `tel:${cleaned || '+8801753557125'}`;
}

export function buildWhatsAppChatHref(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  return `https://wa.me/${digits || '8801753557125'}`;
}

export function resolveShortAddress(address: string): string {
  const trimmed = address.trim();
  const commaParts = trimmed.split(',').map((p) => p.trim()).filter(Boolean);
  if (commaParts.length >= 2) {
    return commaParts[commaParts.length - 1];
  }
  return trimmed;
}

export const BUSINESS_CONTACT: BusinessContactDetails = {
  phoneDisplay: DEFAULT_WHATSAPP_ORDER_NUMBER,
  phoneHref: buildTelHref(DEFAULT_WHATSAPP_ORDER_NUMBER),
  whatsappHref: buildWhatsAppChatHref(DEFAULT_WHATSAPP_ORDER_NUMBER),
  email: BUSINESS_CONTACT_EMAIL_DEFAULT,
  emailHref: `mailto:${BUSINESS_CONTACT_EMAIL_DEFAULT}`,
  address: DEFAULT_SHIPPING_SETTINGS.senderAddress,
  shortAddress: resolveShortAddress(DEFAULT_SHIPPING_SETTINGS.senderAddress),
};

export function resolveBusinessContact(
  global?: { footerEmail?: string },
  shippingSettings?: Pick<ShippingLabelSettings, 'senderPhone' | 'senderAddress'>
): BusinessContactDetails {
  const phoneDisplay =
    shippingSettings?.senderPhone?.trim() || DEFAULT_WHATSAPP_ORDER_NUMBER;
  const email = global?.footerEmail?.trim() || BUSINESS_CONTACT_EMAIL_DEFAULT;
  const address =
    shippingSettings?.senderAddress?.trim() || DEFAULT_SHIPPING_SETTINGS.senderAddress;

  return {
    phoneDisplay,
    phoneHref: buildTelHref(phoneDisplay),
    whatsappHref: buildWhatsAppChatHref(phoneDisplay),
    email,
    emailHref: `mailto:${email}`,
    address,
    shortAddress: resolveShortAddress(address),
  };
}
