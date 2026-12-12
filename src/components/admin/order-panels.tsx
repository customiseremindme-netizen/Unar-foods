"use client";

import { confirmDialog } from "@/components/ui/confirm-dialog";
import { useState } from "react";
import {
  addOrderNoteAction,
  cancelOrderAction,
  clearAttentionAction,
  createShiprocketShipmentAction,
  markCodCollectedAction,
  reconcilePaymentAction,
  refundOrderAction,
  resendEmailAction,
  confirmUpiPaymentAction,
  saveShipmentAction,
  setFulfillmentAction,
  syncShiprocketAction,
} from "@/app/admin/_actions/orders";
import { Button } from "@/components/ui/button";
import { Checkbox, Input, Label, Select, Textarea } from "@/components/ui/field";
import { paiseToRupeesInput } from "@/lib/money";
import { courierTrackingUrl, isCourierLink } from "@/lib/shipping/couriers";
import { ActionButton, useAdminAction } from "./forms";

const NEXT_STEPS: Record<string, { status: "processing" | "packed" | "shipped" | "delivered" | "returned"; label: string }[]> = {
  unfulfilled: [
    { status: "processing", label: "Start processing" },
    { status: "packed", label: "Mark packed" },
    { status: "shipped", label: "Mark shipped" },
  ],
  processing: [
    { status: "packed", label: "Mark packed" },
    { status: "shipped", label: "Mark shipped" },
  ],
  packed: [{ status: "shipped", label: "Mark shipped" }],
  shipped: [
    { status: "delivered", label: "Mark delivered" },
    { status: "returned", label: "Mark returned" },
  ],
  delivered: [{ status: "returned", label: "Mark returned" }],
};

export function FulfillmentPanel({ orderId, fulfillment, canWrite }: { orderId: string; fulfillment: string; canWrite: boolean }) {
  const [notify, setNotify] = useState(true);
  const [message, setMessage] = useState("");
  const { run, pending } = useAdminAction();
  const steps = NEXT_STEPS[fulfillment] ?? [];
  if (!canWrite || steps.length === 0) return null;
  return (
    <div className="space-y-3">
      <Label htmlFor="fulfil-msg">Message for the customer (optional)</Label>
      <Input id="fulfil-msg" value={message} onChange={(e) => setMessage(e.target.value)} placeholder="e.g. Packed with care and handed to the courier." />
      <Checkbox checked={notify} onChange={(e) => setNotify(e.target.checked)} label="Email the customer when shipped / delivered" />
      <div className="flex flex-wrap gap-2">
        {steps.map((s) => (
          <Button
            key={s.status}
            size="sm"
            variant={s.status === "returned" ? "secondary" : "primary"}
            disabled={pending}
            onClick={() => run(() => setFulfillmentAction({ orderId, status: s.status, message, notifyCustomer: notify }))}
          >
            {s.label}
          </Button>
        ))}
      </div>
    </div>
  );
}

type Shipment = { id: string; carrier: string | null; tracking_number: string | null; tracking_url: string | null; status: string; provider: string };

export type CourierOption = { name: string; tracking_url: string };

export function ShipmentForm({
  orderId,
  shipment,
  couriers = [],
  onDone,
}: {
  orderId: string;
  shipment?: Shipment;
  couriers?: CourierOption[];
  onDone?: () => void;
}) {
  const { run, pending } = useAdminAction();
  const known = (name: string) => couriers.some((c) => c.name === name);
  const initialCarrier = shipment?.carrier ?? couriers[0]?.name ?? "";
  const [choice, setChoice] = useState(initialCarrier && !known(initialCarrier) ? "__other" : initialCarrier);
  const [otherName, setOtherName] = useState(initialCarrier && !known(initialCarrier) ? initialCarrier : "");
  const [tracking, setTracking] = useState(shipment?.tracking_number ?? "");
  // A saved link that is just a courier partner's own link is left empty here, so it
  // follows the courier chosen below; only a link typed in by hand is shown and kept.
  const [url, setUrl] = useState(shipment?.tracking_url && !isCourierLink(shipment.tracking_url, couriers) ? shipment.tracking_url : "");
  const [status, setStatus] = useState(shipment?.status ?? "shipped");
  const [note, setNote] = useState("");
  const carrier = choice === "__other" ? otherName : choice;
  const selected = couriers.find((c) => c.name === choice) ?? null;
  const autoUrl = selected ? courierTrackingUrl(selected, tracking) : null;
  const sid = shipment?.id ?? "new";
  return (
    <form
      className="grid gap-3 sm:grid-cols-2"
      onSubmit={async (e) => {
        e.preventDefault();
        const r = await run(() =>
          saveShipmentAction({
            orderId,
            shipmentId: shipment?.id,
            shipment: { carrier, tracking_number: tracking, tracking_url: url, status: status as "shipped" },
            note,
          }),
        );
        if (r.ok) onDone?.();
      }}
    >
      <div>
        <Label htmlFor={`carrier-${sid}`}>Courier partner</Label>
        <Select id={`carrier-${sid}`} value={choice} onChange={(e) => setChoice(e.target.value)}>
          {couriers.map((c) => (
            <option key={c.name} value={c.name}>
              {c.name}
            </option>
          ))}
          <option value="__other">Other courier…</option>
        </Select>
        {choice === "__other" ? (
          <Input
            aria-label="Courier name"
            className="mt-2"
            value={otherName}
            onChange={(e) => setOtherName(e.target.value)}
            placeholder="Courier name"
          />
        ) : null}
      </div>
      <div>
        <Label htmlFor={`awb-${sid}`}>Tracking number / AWB</Label>
        <Input id={`awb-${sid}`} value={tracking} onChange={(e) => setTracking(e.target.value)} />
      </div>
      <div className="sm:col-span-2">
        <Label htmlFor={`url-${sid}`}>Tracking link (optional — leave empty to use the courier&apos;s link)</Label>
        <Input id={`url-${sid}`} value={url} onChange={(e) => setUrl(e.target.value)} placeholder={autoUrl ?? "https://…"} />
        {!url && autoUrl ? <p className="mt-1 text-[0.78rem] text-muted">Customers will get: {autoUrl}</p> : null}
      </div>
      <div>
        <Label htmlFor={`status-${shipment?.id ?? "new"}`}>Shipment status</Label>
        <Select id={`status-${shipment?.id ?? "new"}`} value={status} onChange={(e) => setStatus(e.target.value)}>
          {["pending", "packed", "shipped", "in_transit", "out_for_delivery", "delivered", "returned", "cancelled"].map((s) => (
            <option key={s} value={s}>
              {s.replace(/_/g, " ")}
            </option>
          ))}
        </Select>
      </div>
      <div>
        <Label htmlFor={`note-${shipment?.id ?? "new"}`}>Update note (shown to customer)</Label>
        <Input id={`note-${shipment?.id ?? "new"}`} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Optional" />
      </div>
      <div className="sm:col-span-2">
        <Button type="submit" size="sm" loading={pending}>
          {shipment ? "Update shipment" : "Add shipment"}
        </Button>
      </div>
    </form>
  );
}

export function ShipmentActions({ shipment, orderId, shiprocket, couriers }: { shipment: Shipment; orderId: string; shiprocket: boolean; couriers?: CourierOption[] }) {
  const [editing, setEditing] = useState(false);
  return (
    <div className="mt-3 flex flex-wrap gap-2">
      <Button size="sm" variant="secondary" onClick={() => setEditing((e) => !e)}>
        {editing ? "Close" : "Edit / add update"}
      </Button>
      {shipment.provider === "shiprocket" && shiprocket ? (
        <ActionButton size="sm" variant="ghost" action={() => syncShiprocketAction(shipment.id)}>
          Sync tracking from Shiprocket
        </ActionButton>
      ) : null}
      {editing ? (
        <div className="mt-3 w-full rounded-xl bg-cream/60 p-4">
          <ShipmentForm orderId={orderId} shipment={shipment} couriers={couriers} onDone={() => setEditing(false)} />
        </div>
      ) : null}
    </div>
  );
}

export function NewShipment({ orderId, shiprocket, couriers }: { orderId: string; shiprocket: boolean; couriers?: CourierOption[] }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="secondary" onClick={() => setOpen((o) => !o)}>
          {open ? "Close" : "Add tracking manually"}
        </Button>
        {shiprocket ? (
          <ActionButton size="sm" variant="ghost" action={() => createShiprocketShipmentAction(orderId)} confirm="Create this order in Shiprocket?">
            Create in Shiprocket
          </ActionButton>
        ) : null}
      </div>
      {open ? <ShipmentForm orderId={orderId} couriers={couriers} onDone={() => setOpen(false)} /> : null}
    </div>
  );
}

export function NotePanel({ orderId }: { orderId: string }) {
  const [text, setText] = useState("");
  const [customer, setCustomer] = useState(false);
  const { run, pending } = useAdminAction();
  return (
    <form
      className="space-y-3"
      onSubmit={async (e) => {
        e.preventDefault();
        const r = await run(() => addOrderNoteAction(orderId, text, customer));
        if (r.ok) setText("");
      }}
    >
      <Label htmlFor="order-note">Add a note</Label>
      <Textarea id="order-note" rows={3} value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} />
      <Checkbox checked={customer} onChange={(e) => setCustomer(e.target.checked)} label="Show this update to the customer on their order page" />
      <Button type="submit" size="sm" loading={pending} disabled={!text.trim()}>
        Add note
      </Button>
    </form>
  );
}

export function RefundPanel({ orderId, remainingPaise, method }: { orderId: string; remainingPaise: number; method: string }) {
  const [amount, setAmount] = useState(paiseToRupeesInput(remainingPaise));
  const [reason, setReason] = useState("");
  const [restock, setRestock] = useState(false);
  const { run, pending } = useAdminAction();
  return (
    <form
      className="space-y-3"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!(await confirmDialog({ title: `Refund ₹${amount}?`, message: "The money goes back to the customer. This cannot be undone.", confirmLabel: "Issue refund" }))) return;
        await run(() => refundOrderAction({ orderId, amount, reason, restock }));
      }}
    >
      <p className="text-[0.82rem] text-muted">
        {method === "razorpay" || method === "phonepe"
          ? `The refund is sent through ${method === "phonepe" ? "PhonePe" : "Razorpay"} to the customer's original payment method.`
          : "For Cash on Delivery and UPI-to-your-UPI-ID orders, send the money back yourself (e.g. from your UPI app), then record the refund here."}
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <Label htmlFor="refund-amount">Amount (₹)</Label>
          <Input id="refund-amount" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
        </div>
        <div>
          <Label htmlFor="refund-reason">Reason</Label>
          <Input id="refund-reason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Damaged in transit" />
        </div>
      </div>
      <Checkbox checked={restock} onChange={(e) => setRestock(e.target.checked)} label="Return the items to stock (only if they are sellable)" />
      <Button type="submit" size="sm" variant="danger" loading={pending}>
        Issue refund
      </Button>
    </form>
  );
}

export function CancelPanel({ orderId, paidOnline, canRefund }: { orderId: string; paidOnline: boolean; canRefund: boolean }) {
  const [reason, setReason] = useState("");
  const [restock, setRestock] = useState(true);
  const [refund, setRefund] = useState(paidOnline && canRefund);
  const { run, pending } = useAdminAction();
  return (
    <form
      className="space-y-3"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!(await confirmDialog({ title: "Cancel this order?", message: "The customer will be notified by email. This cannot be undone.", confirmLabel: "Cancel order", cancelLabel: "Keep order" }))) return;
        await run(() => cancelOrderAction({ orderId, reason, restock, refund }));
      }}
    >
      <Label htmlFor="cancel-reason">Reason for cancelling</Label>
      <Input id="cancel-reason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Customer requested cancellation" />
      <Checkbox checked={restock} onChange={(e) => setRestock(e.target.checked)} label="Return items to stock" />
      {paidOnline ? (
        <Checkbox
          checked={refund}
          disabled={!canRefund}
          onChange={(e) => setRefund(e.target.checked)}
          label="Refund the full amount through Razorpay"
          description={canRefund ? undefined : "Only an owner/admin can issue refunds."}
        />
      ) : null}
      <Button type="submit" size="sm" variant="danger" loading={pending}>
        Cancel order
      </Button>
    </form>
  );
}

export function QuickActions({
  orderId,
  status,
  paymentStatus,
  paymentMethod,
  needsAttention,
  canWrite,
}: {
  orderId: string;
  status: string;
  paymentStatus: string;
  paymentMethod: string;
  needsAttention: boolean;
  canWrite: boolean;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {canWrite && paymentStatus === "cod_pending" && status === "placed" ? (
        <ActionButton size="sm" action={() => markCodCollectedAction(orderId)} confirm="Confirm you have received the cash for this order?">
          Mark COD payment collected
        </ActionButton>
      ) : null}
      {(paymentMethod === "razorpay" || paymentMethod === "phonepe") && ["pending_payment", "expired", "payment_failed", "cancelled"].includes(status) ? (
        <ActionButton size="sm" variant="secondary" action={() => reconcilePaymentAction(orderId)}>
          Check payment with {paymentMethod === "phonepe" ? "PhonePe" : "Razorpay"}
        </ActionButton>
      ) : null}
      {canWrite && needsAttention ? (
        <ActionButton size="sm" variant="secondary" action={() => clearAttentionAction(orderId)}>
          Mark issue resolved
        </ActionButton>
      ) : null}
      {canWrite && status === "placed" ? (
        <ActionButton size="sm" variant="ghost" action={() => resendEmailAction(orderId, paymentMethod === "cod" ? "order_placed" : "payment_confirmed")}>
          Resend confirmation email
        </ActionButton>
      ) : null}
      {canWrite && ["paid", "partially_refunded", "refunded", "cod_collected"].includes(paymentStatus) ? (
        <ActionButton size="sm" variant="ghost" action={() => resendEmailAction(orderId, "invoice")}>
          Email invoice (PDF) to customer
        </ActionButton>
      ) : null}
    </div>
  );
}

/** "UPI to your UPI ID" orders: confirm once the money shows in your Google Pay / PhonePe Business app. */
export function UpiConfirmPanel({ orderId, totalLabel, upiId, reference }: { orderId: string; totalLabel: string; upiId: string; reference: string | null }) {
  const [ref, setRef] = useState(reference ?? "");
  const { run, pending } = useAdminAction();
  return (
    <form
      className="space-y-3 rounded-2xl border border-banana/50 bg-banana-soft/40 p-4"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!(await confirmDialog({ title: "Payment received?", message: `Confirm that ${totalLabel} has arrived in your UPI account (${upiId || "your UPI ID"}) with reference ${ref}?`, confirmLabel: "Yes, mark as paid", tone: "default" }))) return;
        await run(() => confirmUpiPaymentAction(orderId, ref));
      }}
    >
      <p className="text-[0.85rem] font-semibold text-forest">Waiting for a UPI payment of {totalLabel}</p>
      <p className="text-[0.8rem] text-muted">
        Open your UPI / bank app, find a payment of exactly {totalLabel}{reference ? ` with reference ${reference}` : ""}, then confirm here. The customer is
        emailed and the order moves to “To fulfil”. If no money arrived, cancel the order instead.
      </p>
      <div className="flex flex-wrap items-end gap-2">
        <div>
          <Label htmlFor="upi-ref">UPI transaction ID (UTR)</Label>
          <Input id="upi-ref" value={ref} onChange={(e) => setRef(e.target.value)} className="h-10 w-56" placeholder="12-digit UTR" />
        </div>
        <Button type="submit" size="sm" loading={pending} disabled={ref.trim().length < 6}>
          Confirm UPI payment received
        </Button>
      </div>
    </form>
  );
}
