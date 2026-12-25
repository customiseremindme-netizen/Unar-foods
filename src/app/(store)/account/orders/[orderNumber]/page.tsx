import { shopWhatsapp } from "@/lib/settings/whatsapp";
import Link from "@/components/ui/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { claimGuestOrders } from "@/lib/orders/claim";
import { getOrderForViewer } from "@/lib/orders/view";
import { OrderDetail } from "@/components/orders/order-detail";
import { upiDetailsFor } from "@/lib/orders/upi-details";

export default async function AccountOrderPage({ params }: { params: Promise<{ orderNumber: string }> }) {
  const { orderNumber } = await params;
  const user = await requireUser(`/account/orders/${orderNumber}`);
  await claimGuestOrders(user.id);
  const order = await getOrderForViewer(decodeURIComponent(orderNumber), null);
  if (!order) notFound();
  return (
    <div>
      <Link href="/account/orders" className="text-[0.85rem] text-forest underline underline-offset-4">
        ← All orders
      </Link>
      <h1 className="mb-8 mt-4 text-[2.2rem]">Order {order.order_number}</h1>
      <OrderDetail order={order} token={null} upi={await upiDetailsFor(order)} helpWhatsapp={await shopWhatsapp()} />
    </div>
  );
}
