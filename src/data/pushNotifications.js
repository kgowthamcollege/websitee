import { deleteDoc, doc, serverTimestamp, setDoc } from "firebase/firestore";
import { getToken, onMessage } from "firebase/messaging";
import { getFunctions, httpsCallable } from "firebase/functions";
import { Capacitor } from "@capacitor/core";
import { app, auth, db, getWebMessaging } from "../firebase";

export const WEB_VAPID_KEY = "BAyGXkYoHld4a2t1UZHaXYuoCmO7X04dNNhqn59Nm_dsZAUPUBCg48SZFrGDefW2MGh8-EXIx3BfBEmlO_meCwE";

// Android channel for orders and bookings: high importance, so it pops up with sound.
// The server functions send to this channel id (functions/index.js, ORDERS_CHANNEL_ID).
export const ORDERS_CHANNEL_ID = "orders";
const HIGH_IMPORTANCE = 4;

// What happened the last time this device registered, for the admin "Notifications" page.
// The token itself is never shown, only its last few characters.
const state = {
  registered: false,
  token: "",
  savedFor: "", // the uid, "guest" or ""
  saveError: "",
  registrationError: "",
  adminDevice: "", // admin app only: "saved" or "failed: …"
};

// The Amman Admin app starts on /admin (the customer app never opens that page), so a native
// app that started there is the admin app. Remembered for later launches.
const ADMIN_APP_KEY = "amman-admin-app";
export function isAdminApp() {
  if (!Capacitor.isNativePlatform()) return false;
  try {
    if (window.location.pathname.replace(/\/+$/, "") === "/admin") localStorage.setItem(ADMIN_APP_KEY, "1");
    return localStorage.getItem(ADMIN_APP_KEY) === "1";
  } catch {
    return window.location.pathname.replace(/\/+$/, "") === "/admin";
  }
}
isAdminApp();

// In the admin app, every phone that allowed notifications gets booking and order alerts,
// signed in or not. The server stores it (no customer details go to phones that are not signed in).
async function registerAdminAppDevice(token) {
  try {
    const response = await fetch("/api/register-admin-device", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    });
    const data = await response.json().catch(() => ({}));
    state.adminDevice = response.ok ? "saved" : `failed: ${data.error || response.status}`;
  } catch (error) {
    state.adminDevice = `failed: ${error.message}`;
  }
}

function tokenDocId(token) {
  return encodeURIComponent(token);
}

// Saves this device's push token so the server can notify it: under the signed-in user,
// or (for guests) in the shared subscriber list that gets new-product and offer alerts.
// The document ID is the token, so registering again never creates duplicates.
async function saveDeviceToken(uid, token, platform) {
  state.token = token;
  state.saveError = "";
  try {
    if (uid) {
      await setDoc(doc(db, "users", uid, "deviceTokens", tokenDocId(token)), { uid, token, platform, updatedAt: serverTimestamp() }, { merge: true });
    } else {
      await setDoc(doc(db, "pushSubscribers", tokenDocId(token)), { token, platform, updatedAt: serverTimestamp() }, { merge: true });
    }
    state.savedFor = uid || "guest";
  } catch (error) {
    state.savedFor = "";
    state.saveError = error.code || error.message || "unknown error";
    throw error;
  }
}

// Removes this device from the signed-in account, so a phone that signed out stops getting
// that account's alerts. Call before signing out.
export async function unlinkDeviceToken(uid) {
  if (!uid || !state.token) return;
  try {
    await deleteDoc(doc(db, "users", uid, "deviceTokens", tokenDocId(state.token)));
  } catch (error) {
    console.warn("Could not unlink this device from notifications:", error);
  }
  if (state.savedFor === uid) state.savedFor = "";
}

// Whether this browser/app can show notifications, and the current permission:
// "granted", "denied", "default" (not asked yet) or "unsupported".
export async function notificationPermission() {
  if (Capacitor.isNativePlatform()) {
    const { PushNotifications } = await import("@capacitor/push-notifications");
    const { receive } = await PushNotifications.checkPermissions();
    return receive === "granted" ? "granted" : receive === "denied" ? "denied" : "default";
  }
  if (!("Notification" in window) || !("serviceWorker" in navigator)) return "unsupported";
  if (!(await getWebMessaging())) return "unsupported";
  return Notification.permission;
}

// Shows the browser's/phone's "Allow notifications?" prompt. Call it from a button click:
// browsers only show the prompt in response to a tap. Returns the resulting permission.
export async function askNotificationPermission() {
  if (Capacitor.isNativePlatform()) {
    const { PushNotifications } = await import("@capacitor/push-notifications");
    const { receive } = await PushNotifications.requestPermissions();
    return receive === "granted" ? "granted" : "denied";
  }
  if (!("Notification" in window)) return "unsupported";
  return Notification.requestPermission();
}

// The "orders" channel: "missing", "high" or "low" (turned down in Android settings; Android
// never lets an app raise a channel's importance again, only the user can).
async function ordersChannelStatus() {
  if (!Capacitor.isNativePlatform()) return "not-applicable";
  const { PushNotifications } = await import("@capacitor/push-notifications");
  const { channels } = await PushNotifications.listChannels();
  const channel = channels.find((item) => item.id === ORDERS_CHANNEL_ID);
  if (!channel) return "missing";
  return channel.importance >= HIGH_IMPORTANCE ? "high" : "low";
}

async function ensureOrdersChannel(PushNotifications) {
  await PushNotifications.createChannel({
    id: ORDERS_CHANNEL_ID,
    name: "Orders, bookings & offers",
    description: "New orders, booking requests, payments, cancellations and offers",
    importance: 5,
    visibility: 1,
    sound: "default",
    vibration: true,
    lights: true,
    lightColor: "#C84B30",
  });
}

// Inside the Android app: ask for notification permission ("Allow … to send you notifications?"),
// register with Firebase Cloud Messaging, and listen for notifications.
async function registerNativePushNotifications(uid, handlers, ask) {
  const { PushNotifications } = await import("@capacitor/push-notifications");

  let permission = await PushNotifications.checkPermissions();
  if (ask && (permission.receive === "prompt" || permission.receive === "prompt-with-rationale")) {
    permission = await PushNotifications.requestPermissions();
  }

  // Listeners first: a tap that opened the app from a closed state is delivered to the first
  // "pushNotificationActionPerformed" listener, and the token arrives through "registration".
  const listeners = await Promise.all([
    PushNotifications.addListener("registration", ({ value }) => {
      state.registered = true;
      state.registrationError = "";
      state.token = value;
      if (isAdminApp()) {
        // Booking and order alerts for this phone straight away; full details once the admin signs in.
        registerAdminAppDevice(value);
        if (!uid) return; // not signed in: no visitor (offer) subscription for the studio's phone
      }
      saveDeviceToken(uid, value, "android").catch((error) => console.error("Could not save the device for notifications:", error));
    }),
    PushNotifications.addListener("registrationError", (error) => {
      state.registered = false;
      state.registrationError = error?.error || "registration failed";
      console.error("Push registration failed:", error);
    }),
    // App open: Android shows the pop-up itself (presentationOptions "alert" in capacitor.config.json),
    // so no in-app banner is added on top of it.
    PushNotifications.addListener("pushNotificationReceived", (notification) => {
      handlers.onForeground?.(notification);
    }),
    // Notification tapped (also when it launched the app): open the right screen.
    PushNotifications.addListener("pushNotificationActionPerformed", ({ notification }) => {
      handlers.onAction?.({ notification: { ...notification, data: notification.data || {} } });
    }),
  ]);
  const removeAll = () => listeners.forEach((listener) => listener.remove());

  if (permission.receive !== "granted") return removeAll;

  await ensureOrdersChannel(PushNotifications).catch((error) => console.warn("Could not create the notification channel:", error));
  await PushNotifications.register();
  return removeAll;
}

async function registerBrowserPushNotifications(uid, handlers) {
  const messaging = await getWebMessaging();
  if (!messaging) return () => {};
  if (!("serviceWorker" in navigator) || !("Notification" in window)) return () => {};

  // The website never pops the browser prompt on its own; the "Allow" card asks first.
  if (Notification.permission !== "granted") return () => {};

  const registration = await navigator.serviceWorker.register("/firebase-messaging-sw.js");
  await navigator.serviceWorker.ready;
  try {
    const token = await getToken(messaging, { vapidKey: WEB_VAPID_KEY, serviceWorkerRegistration: registration });
    state.registered = Boolean(token);
    if (token) await saveDeviceToken(uid, token, "web");
  } catch (error) {
    state.registrationError = error.code || error.message || "registration failed";
    throw error;
  }

  // In the browser a message for an open tab is not shown by the system, so show the banner.
  return onMessage(messaging, (message) => {
    handlers.onReceived({
      title: message.notification?.title || message.data?.title || "New notification",
      body: message.notification?.body || message.data?.body || "",
      data: message.data || {},
    });
  });
}

// Same entry point for the website and the apps. `uid` is null for guests.
// `ask` lets the apps show the permission prompt themselves (used when someone signs in in the app).
export async function registerWebPushNotifications(uid, handlers, { ask = false } = {}) {
  if (Capacitor.isNativePlatform()) return registerNativePushNotifications(uid, handlers, ask);
  return registerBrowserPushNotifications(uid, handlers);
}

// Status for the admin "Notifications" page.
export async function getPushDiagnostics() {
  const permission = await notificationPermission().catch(() => "unsupported");
  const channel = await ordersChannelStatus().catch(() => "unknown");
  return {
    platform: Capacitor.isNativePlatform() ? "Android app" : "Web browser",
    permission,
    registered: state.registered,
    registrationError: state.registrationError,
    tokenPreview: state.token ? `…${state.token.slice(-6)}` : "",
    savedFor: state.savedFor,
    adminApp: isAdminApp(),
    adminDevice: state.adminDevice,
    saveError: state.saveError,
    channel,
  };
}

// Tells the server an order or booking was just saved or cancelled, so it pushes an alert to the
// admin's phones. The server reads the record itself and sends each event only once.
// Never throws: the order or booking is already saved either way.
export function notifyAdminDevices(kind, id) {
  fetch("/api/notify-admin", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ kind, id }),
    keepalive: true,
  }).catch(() => {});
}

// Sends a real FCM notification to the admin's registered devices through the server:
// the Vercel route first, then the Cloud Function if that one is deployed instead.
export async function sendAdminTestNotification() {
  const idToken = await auth.currentUser?.getIdToken();
  if (!idToken) throw Object.assign(new Error("Sign in to the admin panel first."), { code: "functions/unauthenticated" });
  const response = await fetch("/api/notify-admin", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${idToken}` },
    body: JSON.stringify({ kind: "test" }),
  }).catch(() => null);
  const data = response ? await response.json().catch(() => null) : null;
  if (response?.ok && data) return data;
  if (response && data && response.status !== 503 && response.status !== 404) {
    throw Object.assign(new Error(data.error || "The notification server refused the test."), { code: response.status === 403 ? "functions/permission-denied" : "server" });
  }
  try {
    const call = httpsCallable(getFunctions(app, "us-central1"), "sendAdminTestNotification");
    return (await call()).data;
  } catch (error) {
    if (data?.code === "not-configured") {
      throw Object.assign(new Error("The notification server is not set up: add FIREBASE_SERVICE_ACCOUNT in Vercel → Settings → Environment Variables, then redeploy."), { code: "not-configured" });
    }
    throw error;
  }
}
