import { formatINR } from "@/lib/money";

/**
 * Ready-written WhatsApp messages staff can send from the admin with one tap
 * (they open WhatsApp with the text filled in; nothing is sent automatically).
 * Only facts from the order are used — no promises the shop has not made.
 */
export type WaTemplate = { id: string; label: string; text: string };

type OrderLike = {
  order_number: string;
  customer_name: string;
  total_paise: number;
  refunded_paise?: number | null;
  payment_method: string;
  payment_status: string;
  status: string;
  fulfillment_status: string;
  cancel_reason?: string | null;
};

type ShipmentLike = { carrier?: string | null; tracking_number?: string | null; tracking_url?: string | null } | null | undefined;

export function firstName(name: string | null | undefined): string {
  return String(name ?? "").trim().split(/\s+/)[0] || "there";
}

export function orderWhatsAppTemplates(input: {
  order: OrderLike;
  shipment?: ShipmentLike;
  siteUrl: string;
  storeName: string;
  upiId?: string;
}): WaTemplate[] {
  const { order, shipment, siteUrl, storeName, upiId } = input;
  const hi = `Hi ${firstName(order.customer_name)},`;
  const no = order.order_number;
  const total = formatINR(order.total_paise);
  const trackPage = `${siteUrl}/track-order?order=${encodeURIComponent(no)}`;
  const sign = `\n\n— Team ${storeName}`;
  const courier = shipment?.carrier?.trim();
  const awb = shipment?.tracking_number?.trim();
  const link = shipment?.tracking_url?.trim();
  // Opens a page on the shop's site with the number large and a "Copy" button —
  // WhatsApp itself can only copy a whole message, not just the number.
  const copyPage = awb && /^[A-Za-z0-9-]{4,40}$/.test(awb) ? `${siteUrl}/track/${encodeURIComponent(awb)}${courier ? `?c=${encodeURIComponent(courier)}` : ""}` : "";
  const trackLines = [
    courier ? `Courier: ${courier}` : "",
    awb ? `Tracking number: ${awb}` : "",
    copyPage ? `Copy tracking number: ${copyPage}` : "",
    link ? `Track here: ${link}` : `Track here: ${trackPage}`,
  ]
    .filter(Boolean)
    .join("\n");
  const isCod = order.payment_method === "cod";

  const t: WaTemplate[] = [
    { id: "greeting", label: "General message", text: `${hi} this is ${storeName} about your order ${no}. ` },
    {
      id: "confirmed",
      label: "Order confirmed",
      text: `${hi} thank you for ordering from ${storeName}! 🌿\n\nYour order ${no} (${total}) is confirmed and we're getting it ready. We'll message you again when it ships.\n\nTrack your order: ${trackPage}${sign}`,
    },
  ];
  if (isCod) {
    t.push({
      id: "cod_confirm",
      label: "Confirm cash on delivery order",
      text: `${hi} we've received your cash on delivery order ${no} for ${total}.\n\nPlease reply YES to confirm so we can ship it. Keep ${total} ready at delivery.${sign}`,
    });
  }
  if (!isCod && ["unpaid", "failed"].includes(order.payment_status) && !["cancelled", "expired"].includes(order.status)) {
    t.push({
      id: "payment_reminder",
      label: "Payment reminder",
      text: `${hi} your order ${no} (${total}) is waiting for payment.${
        upiId ? `\n\nYou can pay by UPI to ${upiId} and send us the screenshot here.` : "\n\nIf the payment didn't go through, reply here and we'll help you complete it."
      }${sign}`,
    });
  }
  if (["paid", "partially_refunded"].includes(order.payment_status)) {
    t.push({ id: "paid", label: "Payment received", text: `${hi} we've received your payment of ${total} for order ${no}. Thank you! We'll ship it soon.${sign}` });
  }
  t.push(
    { id: "packed", label: "Packed", text: `${hi} your order ${no} is packed and will be handed to the courier soon. 📦${sign}` },
    {
      id: "shipped",
      label: "Shipped + tracking",
      text: `${hi} good news — your order ${no} has been shipped! 🚚\n\n${trackLines}${isCod ? `\n\nPlease keep ${total} ready for cash on delivery.` : ""}${sign}`,
    },
    { id: "out_for_delivery", label: "Out for delivery", text: `${hi} your order ${no} is out for delivery today. Please keep your phone handy for the delivery partner.${isCod ? ` Amount to pay: ${total}.` : ""}${sign}` },
    { id: "delayed", label: "Delivery delayed", text: `${hi} sorry, your order ${no} is taking a little longer than expected with the courier. We're following up and will update you soon.\n\nTrack: ${link || trackPage}${sign}` },
    { id: "delivered", label: "Delivered — ask for feedback", text: `${hi} your order ${no} has been delivered. We hope you enjoy it! 😊\n\nIf anything isn't right, reply here within 48 hours with photos and we'll sort it out.${sign}` },
    { id: "address", label: "Confirm address", text: `${hi} we're preparing your order ${no}. Could you please confirm your full delivery address and pincode, or share your location here?${sign}` },
    {
      id: "cancelled",
      label: "Order cancelled",
      text: `${hi} your order ${no} has been cancelled.${order.cancel_reason ? `\nReason: ${order.cancel_reason}` : ""}${
        ["paid", "partially_refunded", "refunded"].includes(order.payment_status) ? "\n\nYour refund will be sent to your original payment method." : ""
      }\n\nReply here if you have any questions.${sign}`,
    },
  );
  if ((order.refunded_paise ?? 0) > 0) {
    t.push({
      id: "refunded",
      label: "Refund issued",
      text: `${hi} we've issued a refund of ${formatINR(order.refunded_paise ?? 0)} for order ${no}. It usually reaches your account in 5–7 business days, depending on your bank.${sign}`,
    });
  }
  return t;
}

export function contactWhatsAppTemplates(input: { name: string; subject?: string | null; storeName: string; kind: "message" | "wholesale" | "customer"; company?: string | null }): WaTemplate[] {
  const hi = `Hi ${firstName(input.name)},`;
  const sign = `\n\n— Team ${input.storeName}`;
  if (input.kind === "wholesale") {
    return [
      { id: "greeting", label: "General message", text: `${hi} this is ${input.storeName} about your wholesale enquiry${input.company ? ` for ${input.company}` : ""}. ` },
      { id: "received", label: "Enquiry received", text: `${hi} thank you for your wholesale enquiry${input.company ? ` for ${input.company}` : ""}. Could you share the products, quantities and delivery city you need? We'll send you a quote.${sign}` },
      { id: "call", label: "Ask for a call time", text: `${hi} thanks for your interest in ${input.storeName} wholesale. When is a good time to call you to discuss your order?${sign}` },
    ];
  }
  if (input.kind === "customer") {
    return [
      { id: "greeting", label: "General message", text: `${hi} this is ${input.storeName}. ` },
      { id: "thanks", label: "Thank you", text: `${hi} thank you for shopping with ${input.storeName}! If you need anything, just reply here.${sign}` },
    ];
  }
  return [
    { id: "greeting", label: "General message", text: `${hi} this is ${input.storeName} replying to your message${input.subject ? ` about "${input.subject}"` : ""}. ` },
    { id: "received", label: "Message received", text: `${hi} thanks for contacting ${input.storeName}. We've received your message${input.subject ? ` about "${input.subject}"` : ""} and will help you shortly.${sign}` },
  ];
}
