const { initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
const { getMessaging } = require("firebase-admin/messaging");
const { logger } = require("firebase-functions");
const { onDocumentCreated, onDocumentUpdated, onDocumentWritten } = require("firebase-functions/v2/firestore");

initializeApp();

const ADMIN_UID = "WhT8jBMYjkdafDXrz8BZPelpv6h1";
const MAX_TOKENS_PER_SEND = 500;
const INVALID_TOKEN_ERROR = "messaging/registration-token-not-registered";

async function getDeviceTokens(uid) {
  const snapshot = await getFirestore()
    .collection("users")
    .doc(uid)
    .collection("deviceTokens")
    .get();
  return snapshot.docs
    .map((tokenDoc) => ({ token: tokenDoc.get("token"), ref: tokenDoc.ref }))
    .filter(({ token }) => typeof token === "string" && token.length > 0);
}

// Everyone who should hear about new products and offers: signed-in customers' devices plus
// guests who allowed notifications. A device can be in both lists, so each token is sent once.
async function getCustomerDeviceTokens() {
  const [userTokens, guestTokens] = await Promise.all([
    getFirestore().collectionGroup("deviceTokens").get(),
    getFirestore().collection("pushSubscribers").get(),
  ]);
  const docs = [
    ...userTokens.docs.filter((tokenDoc) =>
      tokenDoc.ref.path.startsWith(`users/`) &&
      !tokenDoc.ref.path.startsWith(`users/${ADMIN_UID}/`)
    ),
    ...guestTokens.docs,
  ];
  const seen = new Set();
  return docs
    .map((tokenDoc) => ({ token: tokenDoc.get("token"), ref: tokenDoc.ref }))
    .filter(({ token }) => {
      if (typeof token !== "string" || token.length === 0 || seen.has(token)) return false;
      seen.add(token);
      return true;
    });
}

// Android delivery options. Studio alerts (route "admin": orders, bookings, enquiries) go to the
// app's "orders" channel at high priority, so they pop up with sound even when the phone is idle.
function androidOptions(data = {}) {
  return data.route === "admin"
    ? { priority: "high", notification: { channelId: "orders", sound: "default", defaultVibrateTimings: true } }
    : { priority: "high" };
}

async function sendToDevices(deviceTokens, title, body, data = {}) {
  if (deviceTokens.length === 0) return { successCount: 0, failureCount: 0 };

  let successCount = 0;
  let failureCount = 0;
  for (let offset = 0; offset < deviceTokens.length; offset += MAX_TOKENS_PER_SEND) {
    const batch = deviceTokens.slice(offset, offset + MAX_TOKENS_PER_SEND);
    const result = await getMessaging().sendEachForMulticast({
      tokens: batch.map(({ token }) => token),
      notification: { title, body },
      data,
      android: androidOptions(data),
    });

    successCount += result.successCount;
    failureCount += result.failureCount;
    const expiredTokenDeletes = [];
    result.responses.forEach((response, index) => {
      if (response.success) return;
      if (response.error?.code === INVALID_TOKEN_ERROR) {
        expiredTokenDeletes.push(batch[index].ref.delete());
      } else {
        logger.error("Could not send notification", {
          tokenDocumentId: batch[index].ref.id,
          errorCode: response.error?.code || "unknown",
        });
      }
    });
    await Promise.all(expiredTokenDeletes);
  }
  return { successCount, failureCount };
}

exports.notifyAdminOnNewOrder = onDocumentCreated("orders/{orderId}", async (event) => {
  const orderId = event.params.orderId;
  const deviceTokens = await getDeviceTokens(ADMIN_UID);

  if (deviceTokens.length === 0) {
    logger.info("No registered admin devices for new order notification", { orderId });
    return;
  }

  let successCount = 0;
  let failureCount = 0;
  for (let offset = 0; offset < deviceTokens.length; offset += MAX_TOKENS_PER_SEND) {
    const batch = deviceTokens.slice(offset, offset + MAX_TOKENS_PER_SEND);
    const result = await getMessaging().sendEachForMulticast({
      tokens: batch.map(({ token }) => token),
      notification: {
        title: "New order received",
        body: `Order ${orderId} has been placed.`,
      },
      data: {
        route: "admin",
      },
      android: androidOptions({ route: "admin" }),
    });

    successCount += result.successCount;
    failureCount += result.failureCount;

    const expiredTokenRefs = [];
    result.responses.forEach((response, index) => {
      if (response.success) return;
      if (response.error?.code === INVALID_TOKEN_ERROR) {
        expiredTokenRefs.push(batch[index].ref.delete());
      } else {
        logger.error("Could not send new order notification", {
          orderId,
          tokenDocumentId: batch[index].ref.id,
          errorCode: response.error?.code || "unknown",
        });
      }
    });
    await Promise.all(expiredTokenRefs);
  }

  logger.info("Finished new order notification", {
    orderId,
    successCount,
    failureCount,
  });
});

exports.notifyAdminOnNewInquiry = onDocumentCreated("inquiries/{inquiryId}", async (event) => {
  const inquiry = event.data?.data();
  if (!inquiry) return;
  const deviceTokens = await getDeviceTokens(ADMIN_UID);
  const isBooking = Boolean(inquiry.bookingDate) || /book|session|shoot/i.test(inquiry.type || "");
  const bookingDate = inquiry.bookingDate ? ` for ${inquiry.bookingDate}` : "";
  const name = inquiry.name || "A customer";
  const body = isBooking
    ? `${name} requested a studio booking${bookingDate}${inquiry.product ? ` (${inquiry.product})` : ""}.`
    : `${name} asked about ${inquiry.product || inquiry.type || "your services"}.`;
  const result = await sendToDevices(
    deviceTokens,
    isBooking ? "New booking request" : "New customer enquiry",
    body,
    { route: "admin" }
  );
  logger.info("Finished new enquiry notification", { inquiryId: event.params.inquiryId, ...result });
});

exports.notifyCustomersOnNewProduct = onDocumentWritten("products/{productId}", async (event) => {
  const before = event.data?.before.exists ? event.data.before.data() : null;
  const product = event.data?.after.exists ? event.data.after.data() : null;
  if (!product) return;
  const isNew = !before;
  const isOffer = before && Number(product.price) > 0 && Number(product.price) < Number(before.price);
  if (before && product.name === before.name && product.price === before.price) return;

  const deviceTokens = await getCustomerDeviceTokens();
  const result = await sendToDevices(
    deviceTokens,
    isOffer ? "New offer" : isNew ? "New product" : "Product update",
    isOffer
      ? `${product.name} is now available for ₹${product.price}.`
      : `${product.name} is now available${product.price ? ` for ₹${product.price}` : ""}.`,
    { route: "shop" }
  );
  logger.info("Finished product notification", { productId: event.params.productId, ...result });
});

exports.notifyCustomerOnOrderStatus = onDocumentUpdated("tracking/{orderId}", async (event) => {
  const before = event.data?.before?.data();
  const after = event.data?.after?.data();
  if (!before || !after || before.status === after.status) return;

  const orderId = event.params.orderId;

  // The customer cancelled it themselves from their profile: tell the studio instead.
  if (after.status === "cancelled" && after.cancelledBy === "customer") {
    const items = (after.items || []).map((item) => item.name).join(", ");
    const result = await sendToDevices(
      await getDeviceTokens(ADMIN_UID),
      "Order cancelled by customer",
      `Order ${orderId}${items ? ` (${items})` : ""} was cancelled by the customer.`,
      { route: "admin" }
    );
    logger.info("Finished customer cancellation notification", { orderId, ...result });
    return;
  }


  const orderSnapshot = await getFirestore().collection("orders").doc(orderId).get();
  const customerUid = orderSnapshot.get("uid");
  if (typeof customerUid !== "string" || customerUid.length === 0) return;

  const deviceTokens = await getDeviceTokens(customerUid);
  const status = String(after.status || "updated").replace(/-/g, " ");
  const result = await sendToDevices(
    deviceTokens,
    "Your order status changed",
    `Order ${orderId}: ${status}.${after.note ? ` ${after.note}` : ""}`,
    { route: "track", orderId }
  );
  logger.info("Finished customer status notification", { orderId, ...result });
});

exports.notifyAdminOnInquiryCancelled = onDocumentUpdated("inquiries/{inquiryId}", async (event) => {
  const before = event.data?.before?.data();
  const after = event.data?.after?.data();
  if (!before || !after || before.status === "cancelled" || after.status !== "cancelled") return;
  const name = after.name || "A customer";
  const result = await sendToDevices(
    await getDeviceTokens(ADMIN_UID),
    "Booking cancelled",
    `${name} cancelled their ${(after.type || "booking").toLowerCase()} request${after.bookingDate ? ` for ${after.bookingDate}` : ""}.`,
    { route: "admin" }
  );
  logger.info("Finished booking cancellation notification", { inquiryId: event.params.inquiryId, ...result });
});

// Offers and announcements typed in the admin panel go to every subscribed phone and browser.
exports.notifyCustomersOnAnnouncement = onDocumentCreated("announcements/{announcementId}", async (event) => {
  const announcement = event.data?.data();
  if (!announcement?.title) return;
  const result = await sendToDevices(
    await getCustomerDeviceTokens(),
    announcement.title,
    announcement.body || "",
    { route: announcement.route || "shop" }
  );
  logger.info("Finished announcement notification", { announcementId: event.params.announcementId, ...result });
});
