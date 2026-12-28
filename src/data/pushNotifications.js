import { doc, serverTimestamp, setDoc } from "firebase/firestore";
import { getToken, onMessage } from "firebase/messaging";
import { Capacitor } from "@capacitor/core";
import { db, getWebMessaging } from "../firebase";

export const WEB_VAPID_KEY = "BAyGXkYoHld4a2t1UZHaXYuoCmO7X04dNNhqn59Nm_dsZAUPUBCg48SZFrGDefW2MGh8-EXIx3BfBEmlO_meCwE";

// Android channel for orders and bookings: high importance, so it pops up with sound.
// The server functions send to this channel id.
export const ORDERS_CHANNEL_ID = "orders";

// Saves this device's push token so the server can notify it: under the signed-in user,
// or (for guests) in the shared subscriber list that gets new-product and offer alerts.
async function saveDeviceToken(uid, token, platform) {
  const tokenId = encodeURIComponent(token);
  if (uid) {
    await setDoc(doc(db, "users", uid, "deviceTokens", tokenId), { uid, token, platform, updatedAt: serverTimestamp() }, { merge: true });
  } else {
    await setDoc(doc(db, "pushSubscribers", tokenId), { token, platform, updatedAt: serverTimestamp() }, { merge: true });
  }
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

// Inside the Android app: ask for notification permission ("Allow … to send you notifications?"),
// register with Firebase Cloud Messaging, and listen for notifications.
async function registerNativePushNotifications(uid, handlers, ask) {
  const { PushNotifications } = await import("@capacitor/push-notifications");

  let permission = await PushNotifications.checkPermissions();
  if (ask && (permission.receive === "prompt" || permission.receive === "prompt-with-rationale")) {
    permission = await PushNotifications.requestPermissions();
  }
  if (permission.receive !== "granted") return () => {};

  await PushNotifications.createChannel({
    id: ORDERS_CHANNEL_ID,
    name: "Orders, bookings & offers",
    description: "New orders, booking requests, new products and offers",
    importance: 5,
    visibility: 1,
    sound: "default",
    vibration: true,
    lights: true,
  }).catch(() => {});

  const listeners = await Promise.all([
    PushNotifications.addListener("registration", ({ value }) => {
      saveDeviceToken(uid, value, "android").catch((error) => console.error("Could not save the device for notifications:", error));
    }),
    PushNotifications.addListener("registrationError", (error) => {
      console.error("Push registration failed:", error);
    }),
    // App open: show the in-app banner (Android doesn't show the system notification then).
    PushNotifications.addListener("pushNotificationReceived", (notification) => {
      handlers.onReceived({
        title: notification.title || notification.data?.title || "New notification",
        body: notification.body || notification.data?.body || "",
        data: notification.data || {},
      });
    }),
    // Notification tapped: open the right screen.
    PushNotifications.addListener("pushNotificationActionPerformed", ({ notification }) => {
      handlers.onAction?.({ notification: { ...notification, data: notification.data || {} } });
    }),
  ]);

  await PushNotifications.register();

  return () => listeners.forEach((listener) => listener.remove());
}

async function registerBrowserPushNotifications(uid, handlers) {
  const messaging = await getWebMessaging();
  if (!messaging) return () => {};
  if (!("serviceWorker" in navigator) || !("Notification" in window)) return () => {};

  // The website never pops the browser prompt on its own; the "Allow" card asks first.
  if (Notification.permission !== "granted") return () => {};

  const registration = await navigator.serviceWorker.register("/firebase-messaging-sw.js");
  await navigator.serviceWorker.ready;
  const token = await getToken(messaging, {
    vapidKey: WEB_VAPID_KEY,
    serviceWorkerRegistration: registration,
  });

  if (token) await saveDeviceToken(uid, token, "web");

  const unsubscribe = onMessage(messaging, (message) => {
    handlers.onReceived({
      title: message.notification?.title || message.data?.title || "New notification",
      body: message.notification?.body || message.data?.body || "",
      data: message.data || {},
    });
  });

  return unsubscribe;
}

// Same entry point for the website and the apps. `uid` is null for guests.
// `ask` lets the apps show the permission prompt themselves (used when someone signs in in the app).
export async function registerWebPushNotifications(uid, handlers, { ask = false } = {}) {
  if (Capacitor.isNativePlatform()) return registerNativePushNotifications(uid, handlers, ask);
  return registerBrowserPushNotifications(uid, handlers);
}
