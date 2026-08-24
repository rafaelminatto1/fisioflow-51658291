export function buildWhatsAppUrl(phone: string, text?: string): string {
  const cleanPhone = phone.replace(/\D/g, "");
  const formattedPhone = cleanPhone.startsWith("55") ? cleanPhone : `55${cleanPhone}`;
  const encodedText = text ? `?text=${encodeURIComponent(text)}` : "";
  return `https://wa.me/${formattedPhone}${encodedText}`;
}
