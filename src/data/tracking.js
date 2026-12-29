import { getOptional, setOptional } from "./cookieConsent";

// Order tracking: each order gets a public `tracking/{orderId}` record holding only
// its status, items and total (never the customer's address or phone), which anyone
// with the order ID can read. The admin moves it through ORDER_STEPS.

export const ORDER_STEPS = [
  { id: "placed", label: "Order Placed", hint: "We've received your order." },
  { id: "confirmed", label: "Confirmed", hint: "Payment and photos checked." },
  { id: "printing", label: "Printing", hint: "Your gift is being made in our Chennai studio." },
  { id: "shipped", label: "Shipped", hint: "On its way to you." },
  { id: "delivered", label: "Delivered", hint: "Enjoy your gift!" },
];

export const ORDER_STATUSES = [...ORDER_STEPS.map((s) => s.id), "cancelled"];

export function statusLabel(status) {
  if (status === "cancelled") return "Cancelled";
  return ORDER_STEPS.find((s) => s.id === status)?.label || "Order Placed";
}

// What goes into the public tracking record when an order is first saved.
export function trackingRecord(order) {
  return {
    status: "placed",
    items: (order.items || []).map((item) => ({ name: String(item.name).slice(0, 200), qty: item.qty || 1 })),
    total: order.total || 0,
    method: order.method,
    ts: order.ts,
    updatedTs: order.ts,
    history: [{ status: "placed", ts: order.ts }],
  };
}

export function trackingUrl(orderId) {
  return `${window.location.origin}/track/${orderId}`;
}

// The order ID in a pasted tracking link or plain ID.
export function parseOrderId(text) {
  const value = text.trim();
  const fromLink = value.match(/\/track\/([A-Za-z0-9]+)/);
  return fromLink ? fromLink[1] : value.replace(/^#/, "");
}

const RECENT_KEY = "amman-studios-orders";

// Orders placed on this device (kept after the visit only with cookie consent), newest first, so customers can track them without the ID.
export function recentOrderIds() {
  try {
    const ids = JSON.parse(getOptional(RECENT_KEY) || "[]");
    return Array.isArray(ids) ? ids : [];
  } catch {
    return [];
  }
}

export function rememberOrder(orderId) {
  try {
    const ids = [orderId, ...recentOrderIds().filter((id) => id !== orderId)].slice(0, 20);
    setOptional(RECENT_KEY, JSON.stringify(ids));
  } catch {
    // Tracking by ID still works without storage.
  }
}
