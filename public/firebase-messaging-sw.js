importScripts("https://www.gstatic.com/firebasejs/12.19.0/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/12.19.0/firebase-messaging-compat.js");

firebase.initializeApp({
  apiKey: "AIzaSyChWIr9RhO6-FiUbeyVOFewYrgJIqtSv8Y",
  authDomain: "commerce-c02d2.firebaseapp.com",
  projectId: "commerce-c02d2",
  storageBucket: "commerce-c02d2.firebasestorage.app",
  messagingSenderId: "321976624558",
  appId: "1:321976624558:web:54ee96099584e7cda9943f",
});

firebase.messaging().onBackgroundMessage((message) => {
  const notification = message.notification || {};
  self.registration.showNotification(notification.title || "Amman Studios Gifts", {
    body: notification.body || "",
    icon: "/assets/logo-mark.png",
    data: message.data || {},
  });
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const { route, orderId } = event.notification.data || {};
  const validRoutes = ["home", "shop", "categories", "gallery", "about", "upload", "process", "faq", "contact"];
  let targetUrl = "/";

  if (typeof orderId === "string" && /^[A-Za-z0-9]+$/.test(orderId)) {
    targetUrl = `/track/${orderId}`;
  } else if (route === "admin") {
    targetUrl = "/admin";
  } else if (validRoutes.includes(route)) {
    targetUrl = `/?pushRoute=${encodeURIComponent(route)}`;
  }

  const target = new URL(targetUrl, self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      const client = clients.find((windowClient) => new URL(windowClient.url).origin === self.location.origin);
      if (client) {
        return client.navigate(target).then((navigatedClient) => navigatedClient?.focus());
      }
      return self.clients.openWindow(target);
    })
  );
});
