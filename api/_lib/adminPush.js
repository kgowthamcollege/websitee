// Sends admin push notifications (orders, bookings, payments, cancellations) through Firebase
// Cloud Messaging from the Vercel server, using the Firebase Admin SDK.
// Needs the FIREBASE_SERVICE_ACCOUNT environment variable in Vercel (the service account JSON
// from Firebase Console → Project settings → Service accounts). It never reaches the browser.
import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { FieldValue, getFirestore } from "firebase-admin/firestore";
import { getMessaging } from "firebase-admin/messaging";

export const ADMIN_UID = "WhT8jBMYjkdafDXrz8BZPelpv6h1";
const ORDERS_CHANNEL_ID = "orders"; // same as the app (src/data/pushNotifications.js)
const DEAD_TOKEN_ERRORS = new Set([
  "messaging/registration-token-not-registered",
  "messaging/invalid-registration-token",
  "messaging/invalid-argument",
]);

export class ConfigError extends Error {}

export function adminApp() {
  if (getApps().length) return getApps()[0];
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!raw) throw new ConfigError("FIREBASE_SERVICE_ACCOUNT is not set in Vercel.");
  let account;
  try {
    account = JSON.parse(raw);
  } catch {
    throw new ConfigError("FIREBASE_SERVICE_ACCOUNT is not valid JSON. Paste the whole service account file.");
  }
  if (account.private_key) account.private_key = account.private_key.replace(/\\n/g, "\n");
  return initializeApp({ credential: cert(account), projectId: account.project_id });
}

// The first caller for a key wins; any repeat (a retry, a double tap, the Cloud Function
// doing the same job) finds the record and sends nothing. Same keys as functions/index.js.
export async function claimEvent(key) {
  try {
    await getFirestore(adminApp()).collection("notificationEvents").doc(key).create({ ts: FieldValue.serverTimestamp(), via: "vercel" });
    return true;
  } catch (error) {
    if (error.code === 6) return false; // ALREADY_EXISTS
    throw error;
  }
}

export async function releaseEvent(key) {
  await getFirestore(adminApp()).collection("notificationEvents").doc(key).delete().catch(() => {});
}

async function adminIsVerified() {
  const admin = await getAuth(adminApp()).getUser(ADMIN_UID);
  return admin.customClaims?.admin === true && !admin.disabled;
}

async function tokensIn(query) {
  const snapshot = await query.get();
  return snapshot.docs
    .map((tokenDoc) => ({ token: tokenDoc.get("token"), ref: tokenDoc.ref }))
    .filter(({ token }) => typeof token === "string" && token.length > 0);
}

async function sendBatch(devices, title, body, data, tag, summary) {
  if (devices.length === 0) return;
  const stringData = Object.fromEntries(
    Object.entries({ route: "admin", ...data, title, body }).map(([key, value]) => [key, String(value ?? "")])
  );
  const result = await getMessaging(adminApp()).sendEachForMulticast({
    tokens: devices.map(({ token }) => token),
    notification: { title, body },
    data: stringData,
    android: {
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
    },
    webpush: { headers: { Urgency: "high" }, notification: { icon: "/assets/logo-mark.png", ...(tag ? { tag } : {}) } },
  });
  summary.successCount += result.successCount;
  summary.failureCount += result.failureCount;
  const deletes = [];
  result.responses.forEach((response, index) => {
    if (response.success) return;
    const code = response.error?.code || "unknown";
    if (!summary.errors.includes(code)) summary.errors.push(code);
    if (DEAD_TOKEN_ERRORS.has(code)) deletes.push(devices[index].ref.delete());
  });
  await Promise.all(deletes);
  summary.removedTokens += deletes.length;
}

// Sends an alert to the studio's phones:
// - phones signed in to the verified admin account get the full message (customer name, date);
// - phones that only tapped "Allow" in the Amman Admin app get `brief` (no customer details).
// A phone in both lists gets the full message once. Returns counts and FCM error codes, never tokens.
export async function sendToAdmin(title, body, data = {}, tag = "", brief = null) {
  const summary = { deviceCount: 0, successCount: 0, failureCount: 0, removedTokens: 0, errors: [] };
  const db = getFirestore(adminApp());
  const verified = await adminIsVerified();
  if (!verified) summary.errors.push("admin-claim-missing");

  const signedIn = verified ? await tokensIn(db.collection("users").doc(ADMIN_UID).collection("deviceTokens")) : [];
  const seen = new Set(signedIn.map(({ token }) => token));
  const appOnly = (await tokensIn(db.collection("adminDevices"))).filter(({ token }) => !seen.has(token) && seen.add(token));

  summary.deviceCount = signedIn.length + appOnly.length;
  if (summary.deviceCount === 0) {
    summary.errors.push("no-registered-devices");
  } else {
    await sendBatch(signedIn, title, body, data, tag, summary);
    await sendBatch(appOnly, brief?.title || title, brief?.body || body, data, tag, summary);
  }
  console.log("Admin push result", { kind: data.kind || "", signedInDevices: signedIn.length, appDevices: appOnly.length, ...summary });
  return summary;
}

export function rupees(amount) {
  const value = Number(amount);
  return Number.isFinite(value) && value > 0 ? `₹${value.toLocaleString("en-IN")}` : "";
}
