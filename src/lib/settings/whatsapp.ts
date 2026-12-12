import { getAllSettings } from "@/lib/settings";

/** The shop's 10-digit WhatsApp chat number from Settings, or null. */
export async function shopWhatsapp(): Promise<string | null> {
  const s = await getAllSettings();
  const digits = String(s.social.whatsapp_number || s.store.whatsapp || "").replace(/\D/g, "").replace(/^(91|0)(?=\d{10}$)/, "");
  return /^[6-9]\d{9}$/.test(digits) ? digits : null;
}
