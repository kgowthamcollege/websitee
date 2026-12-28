// POST /api/notify-admin { kind, id }: called by the website/app right after an order or booking is
// saved or cancelled. The server reads the real record from Firestore (so the text can't be faked),
// sends each event at most once, and pushes it to the admin's phones.
// POST /api/notify-admin { kind: "test" } with "Authorization: Bearer <Firebase ID token>": a test
// notification, only for the verified admin account.
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { ADMIN_UID, ConfigError, adminApp, claimEvent, releaseEvent, rupees, sendToAdmin } from "./_lib/adminPush.js";

const ID_PATTERN = /^[A-Za-z0-9]{1,64}$/;
// A new order or booking must be this recent; older records never trigger a "new" alert.
const MAX_AGE_MS = 30 * 60 * 1000;

function isRecent(ts) {
  const value = Number(ts);
  return Number.isFinite(value) && Math.abs(Date.now() - value) < MAX_AGE_MS;
}

async function buildMessage(kind, id) {
  const db = getFirestore(adminApp());

  if (kind === "order") {
    const order = (await db.collection("orders").doc(id).get()).data();
    if (!order || !isRecent(order.ts)) return null;
    const name = order.customer?.name || "A customer";
    const total = rupees(order.total);
    const paid = order.method === "Razorpay" && order.paymentId;
    return {
      key: `order-${id}`,
      title: paid ? "💳 Payment Received — New Order" : "🛍️ New Order Received",
      body: paid
        ? `Order #${id}: ${name} paid ${total} online. Tap to view order details.`
        : `Order #${id} has been placed successfully${total ? ` (${total}, ${order.method || "order"})` : ""}. Tap to view order details.`,
      data: { kind: paid ? "payment" : "order", adminOrderId: id },
      brief: { title: paid ? "💳 Payment Received — New Order" : "🛍️ New Order Received", body: "A new order has arrived. Tap to view order details." },
    };
  }

  if (kind === "inquiry") {
    const inquiry = (await db.collection("inquiries").doc(id).get()).data();
    if (!inquiry || !isRecent(inquiry.ts)) return null;
    const isBooking = Boolean(inquiry.bookingDate) || /book|session|shoot/i.test(inquiry.type || "");
    const name = inquiry.name || "A customer";
    return {
      key: `inquiry-${id}`,
      title: isBooking ? "📅 New Booking Request" : "💬 New Customer Enquiry",
      body: isBooking
        ? `${name} requested a studio booking${inquiry.bookingDate ? ` for ${inquiry.bookingDate}` : ""}${inquiry.product ? ` (${inquiry.product})` : ""}. Tap to view booking details.`
        : `${name} asked about ${inquiry.product || inquiry.type || "your services"}. Tap to view the enquiry.`,
      data: { kind: isBooking ? "booking" : "enquiry", adminInquiryId: id },
      brief: isBooking
        ? { title: "📅 New Booking Request", body: "A new booking request has arrived. Tap to view booking details." }
        : { title: "💬 New Customer Enquiry", body: "A new enquiry has arrived. Tap to view it." },
    };
  }

  if (kind === "order-cancelled") {
    const tracking = (await db.collection("tracking").doc(id).get()).data();
    if (!tracking || tracking.status !== "cancelled" || tracking.cancelledBy !== "customer") return null;
    const items = (tracking.items || []).map((item) => item.name).join(", ");
    return {
      key: `order-cancelled-${id}`,
      title: "❌ Order Cancelled",
      body: `Order #${id}${items ? ` (${items})` : ""} was cancelled by the customer.`,
      data: { kind: "order-cancelled", adminOrderId: id },
      brief: { title: "❌ Order Cancelled", body: "A customer cancelled an order. Tap to view." },
    };
  }

  if (kind === "inquiry-cancelled") {
    const inquiry = (await db.collection("inquiries").doc(id).get()).data();
    if (!inquiry || inquiry.status !== "cancelled") return null;
    return {
      key: `inquiry-cancelled-${id}`,
      title: "❌ Booking Cancelled",
      body: `${inquiry.name || "A customer"} cancelled their ${(inquiry.type || "booking").toLowerCase()} request${inquiry.bookingDate ? ` for ${inquiry.bookingDate}` : ""}.`,
      data: { kind: "booking-cancelled", adminInquiryId: id },
      brief: { title: "❌ Booking Cancelled", body: "A customer cancelled a booking. Tap to view." },
    };
  }

  return undefined;
}

async function sendTest(req, res) {
  const header = String(req.headers.authorization || "");
  const idToken = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!idToken) return res.status(401).json({ error: "Sign in to the admin panel first." });
  let decoded;
  try {
    decoded = await getAuth(adminApp()).verifyIdToken(idToken);
  } catch {
    return res.status(401).json({ error: "Your admin sign-in has expired. Sign out and sign in again." });
  }
  if (decoded.uid !== ADMIN_UID || decoded.admin !== true) {
    return res.status(403).json({ error: "Only the studio admin can send test notifications." });
  }
  const time = new Date().toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata" });
  const result = await sendToAdmin("🔔 Test Notification", `Amman Admin notifications are working (${time}).`, { kind: "test" }, "admin-test");
  return res.status(200).json(result);
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const kind = String(req.body?.kind || "");
    if (kind === "test") return await sendTest(req, res);

    const id = String(req.body?.id || "");
    if (!ID_PATTERN.test(id)) return res.status(400).json({ error: "Invalid id." });

    const message = await buildMessage(kind, id);
    if (message === undefined) return res.status(400).json({ error: "Unknown notification kind." });
    if (message === null) return res.status(200).json({ sent: false, reason: "not-eligible" });
    if (!(await claimEvent(message.key))) return res.status(200).json({ sent: false, reason: "already-sent" });

    try {
      const result = await sendToAdmin(message.title, message.body, message.data, message.key, message.brief);
      return res.status(200).json({ sent: result.successCount > 0, deviceCount: result.deviceCount, errors: result.errors });
    } catch (error) {
      await releaseEvent(message.key); // let a retry try again
      throw error;
    }
  } catch (error) {
    if (error instanceof ConfigError) {
      console.error(error.message);
      return res.status(503).json({ error: error.message, code: "not-configured" });
    }
    console.error("notify-admin failed", error);
    return res.status(500).json({ error: "Could not send the notification." });
  }
}
