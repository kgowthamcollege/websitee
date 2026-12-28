const { initializeApp } = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");
const { getMessaging } = require("firebase-admin/messaging");
const { logger } = require("firebase-functions");
const { onDocumentCreated, onDocumentUpdated, onDocumentWritten } = require("firebase-functions/v2/firestore");
const { onCall, HttpsError } = require("firebase-functions/v2/https");

initializeApp();

const ADMIN_UID = "WhT8jBMYjkdafDXrz8BZPelpv6h1";
const MAX_TOKENS_PER_SEND = 500;
// The Android channel the apps create (src/data/pushNotifications.js, ORDERS_CHANNEL_ID).
const ORDERS_CHANNEL_ID = "orders";
// FCM errors that mean the token will never work again, so it is deleted.
const DEAD_TOKEN_ERRORS = new Set([
  "messaging/registration-token-not-registered",
  "messaging/invalid-registration-token",
  "messaging/invalid-argument",
]);

// Firestore triggers can run more than once for the same change. The first run records the
// event ID; any repeat finds the record and sends nothing, so the admin never gets duplicates.
async function claimEvent(eventId, kind) {
  try {
    await getFirestore().collection("notificationEvents").doc(eventId).create({ kind, ts: FieldValue.serverTimestamp() });
    return true;
  } catch (error) {
    if (error.code === 6 /* ALREADY_EXISTS */) {
      logger.info("Skipping repeated event", { eventId, kind });
      return false;
    }
    throw error;
  }
}

// Admin alerts go only to the configured admin account, and only while it still has the admin claim.
async function adminIsVerified() {
  try {
    const admin = await getAuth().getUser(ADMIN_UID);
    return admin.customClaims?.admin === true && !admin.disabled;
  } catch (error) {
    logger.error("Could not look up the admin account", { errorCode: error.code || "unknown" });
    return false;
  }
}

async function getDeviceTokens(uid) {
  const snapshot = await getFirestore().collection("users").doc(uid).collection("deviceTokens").get();
  return snapshot.docs
    .map((tokenDoc) => ({ token: tokenDoc.get("token"), ref: tokenDoc.ref }))
    .filter(({ token }) => typeof token === "string" && token.length > 0);
}

async function getAdminDeviceTokens() {
  if (!(await adminIsVerified())) {
    logger.warn("Admin account is missing the admin claim; admin alert not sent");
    return [];
  }
  return getDeviceTokens(ADMIN_UID);
}

// Everyone who should hear about new products and offers: signed-in customers' devices plus
// guests who allowed notifications. Each token is sent once, and the admin's own phones are left out.
async function getCustomerDeviceTokens() {
  const [userTokens, guestTokens, adminTokens] = await Promise.all([
    getFirestore().collectionGroup("deviceTokens").get(),
    getFirestore().collection("pushSubscribers").get(),
    getDeviceTokens(ADMIN_UID),
  ]);
  const docs = [
    ...userTokens.docs.filter((tokenDoc) =>
      tokenDoc.ref.path.startsWith("users/") && !tokenDoc.ref.path.startsWith(`users/${ADMIN_UID}/`)
    ),
    ...guestTokens.docs,
  ];
  const seen = new Set(adminTokens.map(({ token }) => token));
  return docs
    .map((tokenDoc) => ({ token: tokenDoc.get("token"), ref: tokenDoc.ref }))
    .filter(({ token }) => {
      if (typeof token !== "string" || token.length === 0 || seen.has(token)) return false;
      seen.add(token);
      return true;
    });
}

// Android delivery: high priority so it arrives at once on a sleeping phone, on the app's
// high-importance "orders" channel, with sound, vibration and full text on the lock screen.
function androidOptions(tag) {
  return {
    priority: "high",
    ttl: 24 * 60 * 60 * 1000,
    notification: {
      channelId: ORDERS_CHANNEL_ID,
      sound: "default",
      defaultVibrateTimings: true,
      visibility: "public",
      notificationPriority: "PRIORITY_MAX",
      icon: "ic_stat_notify",
      color: "#C84B30",
      ...(tag ? { tag } : {}),
    },
  };
}

// Sends one notification to many devices. Data values must be strings (FCM rule).
// Returns counts and the FCM error codes (never the tokens themselves).
async function sendToDevices(deviceTokens, title, body, data = {}, tag) {
  const summary = { deviceCount: deviceTokens.length, successCount: 0, failureCount: 0, removedTokens: 0, errors: [] };
  if (deviceTokens.length === 0) return summary;

  const stringData = Object.fromEntries(
    Object.entries({ ...data, title, body }).map(([key, value]) => [key, String(value ?? "")])
  );

  for (let offset = 0; offset < deviceTokens.length; offset += MAX_TOKENS_PER_SEND) {
    const batch = deviceTokens.slice(offset, offset + MAX_TOKENS_PER_SEND);
    const result = await getMessaging().sendEachForMulticast({
      tokens: batch.map(({ token }) => token),
      notification: { title, body },
      data: stringData,
      android: androidOptions(tag),
      webpush: { headers: { Urgency: "high" }, notification: { tag: tag || undefined, icon: "/assets/logo-mark.png" } },
    });

    summary.successCount += result.successCount;
    summary.failureCount += result.failureCount;
    const deletes = [];
    result.responses.forEach((response, index) => {
      if (response.success) return;
      const code = response.error?.code || "unknown";
      if (!summary.errors.includes(code)) summary.errors.push(code);
      if (DEAD_TOKEN_ERRORS.has(code)) {
        deletes.push(batch[index].ref.delete());
      } else {
        logger.error("Could not send notification", { tokenDocumentId: batch[index].ref.id.slice(-8), errorCode: code });
      }
    });
    await Promise.all(deletes);
    summary.removedTokens += deletes.length;
  }
  return summary;
}

// Same dedupe keys as the Vercel route (api/notify-admin.js), so only one of them sends.
async function notifyAdmin(key, kind, title, body, data) {
  if (!(await claimEvent(key, kind))) return;
  const deviceTokens = await getAdminDeviceTokens();
  if (deviceTokens.length === 0) {
    logger.warn("No registered admin devices; open the Amman Admin app and sign in to register this phone", { kind });
    return;
  }
  const result = await sendToDevices(deviceTokens, title, body, { route: "admin", kind, ...data }, `${kind}-${data.adminOrderId || data.adminInquiryId || ""}`);
  logger.info("Admin notification sent", { kind, ...result });
}

function rupees(amount) {
  const value = Number(amount);
  return Number.isFinite(value) && value > 0 ? `₹${value.toLocaleString("en-IN")}` : "";
}

// New order. A Razorpay order is saved only after the payment is verified, so it is also the
// "payment received" alert (one notification, not two, for the same order).
exports.notifyAdminOnNewOrder = onDocumentCreated("orders/{orderId}", async (event) => {
  const order = event.data?.data();
  if (!order) return;
  const orderId = event.params.orderId;
  const name = order.customer?.name || "A customer";
  const total = rupees(order.total);
  const paid = order.method === "Razorpay" && order.paymentId;
  const title = paid ? "💳 Payment Received — New Order" : "🛍️ New Order Received";
  const body = paid
    ? `Order #${orderId}: ${name} paid ${total} online. Tap to view order details.`
    : `Order #${orderId} has been placed successfully${total ? ` (${total}, ${order.method || "order"})` : ""}. Tap to view order details.`;
  await notifyAdmin(`order-${orderId}`, paid ? "payment" : "order", title, body, { adminOrderId: orderId });
});

// New booking or enquiry from the contact form.
exports.notifyAdminOnNewInquiry = onDocumentCreated("inquiries/{inquiryId}", async (event) => {
  const inquiry = event.data?.data();
  if (!inquiry) return;
  const isBooking = Boolean(inquiry.bookingDate) || /book|session|shoot/i.test(inquiry.type || "");
  const name = inquiry.name || "A customer";
  const body = isBooking
    ? `${name} requested a studio booking${inquiry.bookingDate ? ` for ${inquiry.bookingDate}` : ""}${inquiry.product ? ` (${inquiry.product})` : ""}. Tap to view booking details.`
    : `${name} asked about ${inquiry.product || inquiry.type || "your services"}. Tap to view the enquiry.`;
  await notifyAdmin(`inquiry-${event.params.inquiryId}`, isBooking ? "booking" : "enquiry", isBooking ? "📅 New Booking Request" : "💬 New Customer Enquiry", body, {
    adminInquiryId: event.params.inquiryId,
  });
});

exports.notifyAdminOnInquiryCancelled = onDocumentUpdated("inquiries/{inquiryId}", async (event) => {
  const before = event.data?.before?.data();
  const after = event.data?.after?.data();
  if (!before || !after || before.status === "cancelled" || after.status !== "cancelled") return;
  const name = after.name || "A customer";
  await notifyAdmin(
    `inquiry-cancelled-${event.params.inquiryId}`,
    "booking-cancelled",
    "❌ Booking Cancelled",
    `${name} cancelled their ${(after.type || "booking").toLowerCase()} request${after.bookingDate ? ` for ${after.bookingDate}` : ""}.`,
    { adminInquiryId: event.params.inquiryId }
  );
});

exports.notifyCustomerOnOrderStatus = onDocumentUpdated("tracking/{orderId}", async (event) => {
  const before = event.data?.before?.data();
  const after = event.data?.after?.data();
  if (!before || !after || before.status === after.status) return;
  const orderId = event.params.orderId;

  // The customer cancelled it themselves from their profile: tell the studio instead.
  if (after.status === "cancelled" && after.cancelledBy === "customer") {
    const items = (after.items || []).map((item) => item.name).join(", ");
    await notifyAdmin(
      `order-cancelled-${orderId}`,
      "order-cancelled",
      "❌ Order Cancelled",
      `Order #${orderId}${items ? ` (${items})` : ""} was cancelled by the customer.`,
      { adminOrderId: orderId }
    );
    return;
  }

  if (!(await claimEvent(event.id, "status"))) return;
  const orderSnapshot = await getFirestore().collection("orders").doc(orderId).get();
  const customerUid = orderSnapshot.get("uid");
  if (typeof customerUid !== "string" || customerUid.length === 0 || customerUid === ADMIN_UID) return;

  const status = String(after.status || "updated").replace(/-/g, " ");
  const result = await sendToDevices(
    await getDeviceTokens(customerUid),
    "Your order status changed",
    `Order ${orderId}: ${status}.${after.note ? ` ${after.note}` : ""}`,
    { route: "track", orderId },
    `status-${orderId}`
  );
  logger.info("Customer status notification sent", { ...result });
});

exports.notifyCustomersOnNewProduct = onDocumentWritten("products/{productId}", async (event) => {
  const before = event.data?.before.exists ? event.data.before.data() : null;
  const product = event.data?.after.exists ? event.data.after.data() : null;
  if (!product) return;
  if (before && product.name === before.name && product.price === before.price) return;
  const isNew = !before;
  const isOffer = before && Number(product.price) > 0 && Number(product.price) < Number(before.price);
  if (!(await claimEvent(event.id, "product"))) return;

  const result = await sendToDevices(
    await getCustomerDeviceTokens(),
    isOffer ? "New offer" : isNew ? "New product" : "Product update",
    isOffer
      ? `${product.name} is now available for ₹${product.price}.`
      : `${product.name} is now available${product.price ? ` for ₹${product.price}` : ""}.`,
    { route: "shop" }
  );
  logger.info("Product notification sent", { productId: event.params.productId, ...result });
});

// Offers and announcements typed in the admin panel go to every subscribed phone and browser.
exports.notifyCustomersOnAnnouncement = onDocumentCreated("announcements/{announcementId}", async (event) => {
  const announcement = event.data?.data();
  if (!announcement?.title) return;
  if (!(await claimEvent(event.id, "announcement"))) return;
  const result = await sendToDevices(
    await getCustomerDeviceTokens(),
    announcement.title,
    announcement.body || "",
    { route: announcement.route || "shop" }
  );
  logger.info("Announcement notification sent", { announcementId: event.params.announcementId, ...result });
});

// "Send test notification" in the admin panel: a real FCM message to the admin's registered
// devices. Only the verified admin (UID + admin claim) can call it.
exports.sendAdminTestNotification = onCall(async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Sign in to the admin panel first.");
  if (request.auth.uid !== ADMIN_UID || request.auth.token.admin !== true) {
    throw new HttpsError("permission-denied", "Only the studio admin can send test notifications.");
  }
  const deviceTokens = await getDeviceTokens(ADMIN_UID);
  if (deviceTokens.length === 0) {
    return { deviceCount: 0, successCount: 0, failureCount: 0, removedTokens: 0, errors: ["no-registered-devices"] };
  }
  const result = await sendToDevices(
    deviceTokens,
    "🔔 Test Notification",
    `Amman Admin notifications are working (${new Date().toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata" })}).`,
    { route: "admin", kind: "test" },
    "admin-test"
  );
  logger.info("Admin test notification sent", result);
  return result;
});
