const rawSupport = (import.meta.env.VITE_WHATSAPP_SUPPORT_NUMBER ?? "").replace(/\D/g, "");

export function buildWhatsAppSupportUrl(text: string): string {
  const encoded = encodeURIComponent(text);
  return rawSupport
    ? `https://wa.me/${rawSupport}?text=${encoded}`
    : `https://wa.me/?text=${encoded}`;
}
