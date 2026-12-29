import React, { useState, useRef, useEffect } from "react";
import { BackCircleIcon } from "./components/Icons";
import { getIdTokenResult, onAuthStateChanged, signInWithEmailAndPassword, signOut } from "firebase/auth";
import { addDoc, arrayUnion, collection, deleteDoc, doc, getDoc, getDocs, onSnapshot, setDoc } from "firebase/firestore";
import { auth, db } from "./firebase";
import { askNotificationPermission, getPushDiagnostics, isAdminApp, notifyAdminDevices, notificationPermission, registerWebPushNotifications, sendAdminTestNotification, unlinkDeviceToken } from "./data/pushNotifications";
import { Capacitor } from "@capacitor/core";
import { googleErrorMessage, hasGoogleProvider, isGoogleCancel, linkGoogleToCurrentUser, signInWithGoogle as firebaseSignInWithGoogle } from "./data/googleAuth";

import Splash from "./components/Splash";
import Nav from "./components/Nav";
import Sidebar from "./components/Sidebar";
import BottomNav from "./components/BottomNav";
import CartDrawer from "./components/CartDrawer";
import ChatWidget from "./components/ChatWidget";
import AdminPanel from "./components/AdminPanel";
import Footer from "./components/Footer";
import GoogleSignIn from "./components/GoogleSignIn";
import NotifyPrompt from "./components/NotifyPrompt";
import CookieBanner from "./components/CookieBanner";
import PrivacyNote from "./components/PrivacyNote";

import Home, { CategoryStrip, CorporatePromo } from "./pages/Home";
import Shop from "./pages/Shop";
import About, { AboutTeaser } from "./pages/About";
import Gallery, { GalleryTeaser } from "./pages/Gallery";
import UploadPage from "./pages/UploadPage";
import Process from "./pages/Process";
import Faq from "./pages/Faq";
import Contact from "./pages/Contact";
import TrackOrder from "./pages/TrackOrder";
import Profile from "./pages/Profile";
import Privacy from "./pages/Privacy";

import { HOME_CATEGORIES, PRODUCTS, UPI_ID, WHATSAPP_NUMBER, currency, findCategory } from "./data/constants";
import { rememberOrder, trackingRecord, trackingUrl } from "./data/tracking";
import { getOptional, setOptional, useCookieChoice } from "./data/cookieConsent";

const USER_KEY = "amman-studios-user";
const ADMIN_UID = "WhT8jBMYjkdafDXrz8BZPelpv6h1";
const PAGE_TITLES = { gallery: "Photo gallery", about: "About us", wishlist: "Your wishlist", upload: "Upload photos", process: "How it works", faq: "FAQ", contact: "Contact", track: "Track order", profile: "Your profile", privacy: "Privacy & cookies" };
const NOTIFICATION_ROUTES = ["home", "shop", "categories", "gallery", "about", "upload", "process", "faq", "contact"];

function getAdminAuthorizationError(user, claims) {
  if (user.uid !== ADMIN_UID) {
    return `This is not the configured admin Firebase account. Sign in with the account whose UID is ${ADMIN_UID}.`;
  }
  if (claims.admin !== true) {
    return "The configured admin account is missing the admin: true claim. Grant it with the trusted Admin SDK setup in README.md, then sign out and sign in again.";
  }
  return "";
}

function initialPage() {
  const pushRoute = new URLSearchParams(window.location.search).get("pushRoute");
  if (NOTIFICATION_ROUTES.includes(pushRoute)) return pushRoute;
  if (isPrivacyPath()) return "privacy";
  return trackIdFromPath() === null ? "home" : "track";
}

function readStoredUser() {
  try {
    return JSON.parse(localStorage.getItem(USER_KEY) || "null");
  } catch {
    return null;
  }
}

async function saveOrder(order, files = []) {
  const record = {
    ...order,
    uid: auth.currentUser?.uid || "",
    photoNames: files.map((file) => file.name),
    ts: Date.now(),
  };
  const saved = await addDoc(collection(db, "orders"), record);
  notifyAdminDevices("order", saved.id);
  // The public tracking record is written separately so a failure here never loses the order.
  try {
    await setDoc(doc(db, "tracking", saved.id), trackingRecord(record));
  } catch (error) {
    console.warn(`Could not create tracking for order ${saved.id}: ${error.message}`);
  }
  rememberOrder(saved.id);
  return saved.id;
}

// "/track" or "/track/<orderId>" opens the tracking page; returns the ID ("" for none), or null off that route.
function trackIdFromPath() {
  const match = window.location.pathname.match(/^\/track(?:\/([A-Za-z0-9]+))?\/?$/);
  return match ? match[1] || "" : null;
}

function isPrivacyPath() {
  return /^\/privacy\/?$/.test(window.location.pathname);
}

async function saveInquiry(inquiry) {
  const record = {
    ...inquiry,
    // Lets the customer see and cancel the request from their profile.
    uid: auth.currentUser?.uid || "",
    ts: Date.now(),
  };
  const saved = await addDoc(collection(db, "inquiries"), record);
  notifyAdminDevices("inquiry", saved.id);
  return saved.id;
}

const CLOUDINARY_CLOUD_NAME = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME || "";
const CLOUDINARY_UPLOAD_PRESET = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET || "";
const photoUploadEnabled = Boolean(CLOUDINARY_CLOUD_NAME && CLOUDINARY_UPLOAD_PRESET);

// Uploads one photo with an unsigned Cloudinary preset and returns its public link.
async function uploadPhoto(file) {
  const body = new FormData();
  body.append("file", file);
  body.append("upload_preset", CLOUDINARY_UPLOAD_PRESET);
  const response = await fetch(`https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`, { method: "POST", body });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error?.message || `Upload failed for ${file.name}.`);
  return data.secure_url;
}

// Shrinks a product photo to a small JPEG stored inside the product record itself,
// so adding products works even when Cloudinary uploads are not configured.
function compressImage(file, maxSide = 800) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL("image/jpeg", 0.8));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("That file could not be read as an image."));
    };
    img.src = url;
  });
}

// Gallery photos without Cloudinary are stored inside their database record, which has a size cap,
// so try sharp sizes first and step down until the photo fits.
const GALLERY_MAX_CHARS = 880000;
async function compressGalleryPhoto(file) {
  for (const side of [1600, 1366, 1100, 900, 700]) {
    const dataUrl = await compressImage(file, side);
    if (dataUrl.length <= GALLERY_MAX_CHARS) return dataUrl;
  }
  throw new Error(`${file.name} is too large to store. Try a smaller photo.`);
}

// Posts JSON to one of the site's own /api routes.
async function postApi(path, payload) {
  const response = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return { ok: response.ok, data: await response.json().catch(() => null) };
}

// Asks the backend to message the studio's WhatsApp. The order is already
// saved by the time this runs, so a failed notification is not an error.
async function notifyStudioOnWhatsapp(message) {
  try {
    await postApi("/api/notify-whatsapp", { message });
  } catch {
    // The order still shows in the admin panel.
  }
}

async function postPaymentApi(path, payload, fallbackError) {
  const { ok, data } = await postApi(path, payload);
  // Plain `npm run dev` has no /api routes, so the reply is not JSON there.
  if (!data || typeof data !== "object") throw new Error("The payment server is not reachable. Please try again in a moment.");
  if (!ok) throw new Error(data.error || fallbackError);
  return data;
}

function createRazorpayOrder(amount, paymentCurrency = "INR") {
  return postPaymentApi("/api/create-razorpay-order", { amount, currency: paymentCurrency }, "Failed to create Razorpay order.");
}

function verifyRazorpayPayment(payment) {
  return postPaymentApi("/api/verify-razorpay-payment", payment, "Payment could not be verified.");
}

let razorpayScriptPromise = null;

function loadRazorpayScript() {
  if (window.Razorpay) return Promise.resolve();
  if (!razorpayScriptPromise) {
    razorpayScriptPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () => {
        razorpayScriptPromise = null;
        script.remove();
        reject(new Error("Failed to load Razorpay checkout. Check your connection and try again."));
      };
      document.body.appendChild(script);
    });
  }
  return razorpayScriptPromise;
}

/**
 * Amman Studios Gifts — React conversion
 * -----------------------------------------------------------
 * This file only holds top-level state and wiring; the markup lives in
 * src/pages/* (one file per page/section) and src/components/* (reusable
 * chrome: nav, sidebar, cart drawer, chat widget, admin panel, footer).
 *
 * Notes on what changed vs. the original static HTML file:
 *  - All vanilla-JS state (cart, sidebar, splash, upload previews,
 *    FAQ toggles, chat) is now React state, owned here and passed down
 *    as props.
 *  - The huge embedded base64 product photos were dropped (they were
 *    multiple megabytes of inline data) and replaced with the same CSS
 *    gradient placeholders the page already used as a fallback. Swap in
 *    real image URLs via the `gradient`/`img` fields in src/data/constants.js.
 *  - Orders and inquiries are stored in Firebase Firestore before their
 *    WhatsApp confirmation links are opened.
 *  - The AI chat widget sends canned responses instead of calling an
 *    LLM API (there's nowhere to safely put a key in front-end code).
 *    Wire `sendMessage` up to your own backend to make it real.
 */

export default function App() {
  const [splashHidden, setSplashHidden] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState(initialPage);
  const [activeDockItem, setActiveDockItem] = useState(() => {
    const initial = initialPage();
    return initial === "shop" || initial === "categories" ? "shop" : initial === "upload" ? "upload" : initial === "track" || initial === "privacy" ? "" : "home";
  });
  const [trackId, setTrackId] = useState(() => trackIdFromPath() || "");
  // Set after checkout so the customer sees their order ID and a link to track it.
  const [placedOrderId, setPlacedOrderId] = useState(null);
  const [homeAnimationKey, setHomeAnimationKey] = useState(0);
  const [cartOpen, setCartOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  // Set once the customer chooses "Pay by UPI ID": the amount to pay and the UPI app link.
  const [upiPay, setUpiPay] = useState(null);

  const [cart, setCart] = useState([]);
  // A changed cart is a different order, so the UPI payment step starts over.
  useEffect(() => setUpiPay(null), [cart]);
  const [bump, setBump] = useState(false);
  const [customerDetailsOpen, setCustomerDetailsOpen] = useState(false);
  // Google sign-in started by "Continue to cart" in the details popup.
  const [cartSigningIn, setCartSigningIn] = useState(false);
  const [cartSignInError, setCartSignInError] = useState("");
  const [customerDetails, setCustomerDetails] = useState(null);
  // The signed-in customer's saved name, phone and delivery address (users/{uid}).
  const [savedProfile, setSavedProfile] = useState(null);
  const [user, setUser] = useState(readStoredUser);
  const [authenticatedUid, setAuthenticatedUid] = useState(() => auth.currentUser?.uid || "");
  const [pushNotice, setPushNotice] = useState(null);
  // Bumped after someone taps Allow, so the device registers for notifications straight away.
  const [pushRefresh, setPushRefresh] = useState(0);
  const [customerForm, setCustomerForm] = useState(() => ({ name: readStoredUser()?.name || "", phone: "", address: "", email: readStoredUser()?.email || "", location: "" }));
  // "", "locating", "done", or an error message for the "Use my current location" button.
  const [locationStatus, setLocationStatus] = useState("");
  const [pendingCartItem, setPendingCartItem] = useState(null);
  const [uploadStatus, setUploadStatus] = useState("");
  const [uploadFallbackUrl, setUploadFallbackUrl] = useState("");
  const [uploadBusy, setUploadBusy] = useState(false);

  const [selectedFrame, setSelectedFrame] = useState(null);
  const [activeCategory, setActiveCategory] = useState(HOME_CATEGORIES[0].id);
  const [searchNotice, setSearchNotice] = useState("");
  const cookieChoice = useCookieChoice();
  const [cookieSettingsOpen, setCookieSettingsOpen] = useState(false);
  // Saved in the browser (if the visitor accepts optional cookies) so hearts survive a page refresh.
  const [wishlist, setWishlist] = useState(() => {
    try {
      const saved = JSON.parse(getOptional("wishlist") || "[]");
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  });
  useEffect(() => {
    setOptional("wishlist", JSON.stringify(wishlist));
  }, [wishlist]);

  const [photos, setPhotos] = useState([]);
  const [uploadDone, setUploadDone] = useState(false);
  const [upForm, setUpForm] = useState({ name: "", phone: "", product: "", occasion: "", notes: "" });

  const [cfForm, setCfForm] = useState({
    name: "",
    phone: "",
    email: "",
    type: "Custom Order Enquiry",
    bookingDate: "",
    eventDetails: "",
    location: "",
    product: "",
  });

  const [openFaq, setOpenFaq] = useState(null);

  const [chatMessages, setChatMessages] = useState([
    { role: "bot", text: "Hi! I'm Amman AI. Ask me about gift ideas, orders, or delivery." },
  ]);
  const [chatInput, setChatInput] = useState("");

  const [adminOpen, setAdminOpen] = useState(() => window.location.pathname.replace(/\/+$/, "") === "/admin");
  const [adminUser, setAdminUser] = useState(null);
  // Set when an admin notification is tapped: the admin panel opens that order or booking
  // once the admin sign-in is verified (also when the tap started the app).
  const [adminFocus, setAdminFocus] = useState(null);
  const [adminEmail, setAdminEmail] = useState("");
  const [adminPw, setAdminPw] = useState("");
  const [adminError, setAdminError] = useState(false);
  const [adminMessage, setAdminMessage] = useState("");
  const [adminGoogleBusy, setAdminGoogleBusy] = useState(false);
  // Whether the admin account can also be opened with Google (shown in the admin top bar).
  const [adminGoogleLinked, setAdminGoogleLinked] = useState(false);
  useEffect(() => setAdminGoogleLinked(hasGoogleProvider(adminUser)), [adminUser]);
  const [orders, setOrders] = useState([]);
  const [inquiries, setInquiries] = useState([]);
  const [tracking, setTracking] = useState({});
  // Products the admin added from the admin panel; shown in the shop after the built-in ones.
  const [storeProducts, setStoreProducts] = useState([]);

  const fileInputRef = useRef(null);

  // The splash times itself and calls back once its lift-away animation has finished.
  const hideSplash = React.useCallback(() => setSplashHidden(true), []);

  useEffect(() => {
    const url = new URL(window.location.href);
    if (!url.searchParams.has("pushRoute")) return;
    url.searchParams.delete("pushRoute");
    window.history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`);
  }, []);

  useEffect(() => onAuthStateChanged(auth, async (firebaseUser) => {
    setAuthenticatedUid(firebaseUser?.uid || "");
    if (!firebaseUser) {
      setAdminUser(null);
      setUser(null);
      localStorage.removeItem(USER_KEY);
      return;
    }
    try {
      const token = await getIdTokenResult(firebaseUser, true);
      if (!getAdminAuthorizationError(firebaseUser, token.claims)) {
        setAdminUser(firebaseUser);
        setUser(null);
        localStorage.removeItem(USER_KEY);
      } else {
        setAdminUser(null);
        const profile = {
          id: firebaseUser.uid,
          name: firebaseUser.displayName || "",
          email: firebaseUser.email || "",
          picture: firebaseUser.photoURL || "",
        };
        setUser(profile);
        localStorage.setItem(USER_KEY, JSON.stringify(profile));
      }
    } catch (error) {
      setAdminError(true);
      setAdminMessage(`Could not verify admin access: ${error.message}`);
    }
  }), []);

  useEffect(() => {
    // Runs for guests too (uid null), so anyone who allowed notifications gets new-product and offer alerts.
    let disposed = false;
    let removePushListeners;

    const handlers = {
      onReceived: (notification) => {
        setPushNotice({
          title: notification.title || "New notification",
          body: notification.body || "",
        });
      },
      onAction: ({ notification }) => {
        const data = notification.data || {};
        if (data.route === "admin") {
          // The panel shows its sign-in screen first if the admin is not verified yet.
          setAdminOpen(true);
          const orderId = typeof data.adminOrderId === "string" && /^[A-Za-z0-9]+$/.test(data.adminOrderId) ? data.adminOrderId : "";
          const inquiryId = typeof data.adminInquiryId === "string" && /^[A-Za-z0-9]+$/.test(data.adminInquiryId) ? data.adminInquiryId : "";
          setAdminFocus(orderId ? { type: "order", id: orderId, at: Date.now() } : inquiryId ? { type: "enquiry", id: inquiryId, at: Date.now() } : null);
          return;
        }
        const orderId = notification.data?.orderId;
        if (typeof orderId === "string" && /^[A-Za-z0-9]+$/.test(orderId)) {
          openTracking(orderId);
          return;
        }
        const route = notification.data?.route;
        if (typeof route === "string" && ["home", "shop", "categories", "gallery", "about", "upload", "process", "faq", "contact"].includes(route)) {
          navigate(route);
        }
      },
    };

    // In the apps, signing in shows the "Allow notifications?" prompt; the website asks via the Allow card.
    // The admin account's devices (which get order alerts) are saved only after the admin
    // sign-in and claim are verified; until then the device registers as a guest.
    const pushUid = authenticatedUid === ADMIN_UID ? (adminUser?.uid === ADMIN_UID ? ADMIN_UID : null) : authenticatedUid || null;
    const registration = registerWebPushNotifications(pushUid, handlers, {
      // The admin app asks on launch, so booking alerts work as soon as "Allow" is tapped.
      ask: Capacitor.isNativePlatform() && (Boolean(pushUid) || isAdminApp()),
    });

    registration
      .then((removeListeners) => {
        if (disposed) removeListeners();
        else removePushListeners = removeListeners;
      })
      .catch((error) => {
        if (!disposed) console.error("Could not initialize push notifications:", error);
      });

    return () => {
      disposed = true;
      if (removePushListeners) removePushListeners();
    };
  }, [authenticatedUid, adminUser, pushRefresh]);

  useEffect(() => {
    if (!pushNotice) return undefined;
    const timer = setTimeout(() => setPushNotice(null), 8000);
    return () => clearTimeout(timer);
  }, [pushNotice]);

  // Saved contact details fill in checkout, so signed-in customers aren't asked every time.
  useEffect(() => {
    if (!user?.id) {
      setSavedProfile(null);
      return undefined;
    }
    let active = true;
    getDoc(doc(db, "users", user.id))
      .then((snapshot) => {
        if (!active || !snapshot.exists()) return;
        const profile = snapshot.data();
        setSavedProfile(profile);
        applySavedDetails(profile, user.email);
      })
      .catch((error) => console.warn(`Could not load saved details: ${error.message}`));
    return () => {
      active = false;
    };
  }, [user?.id]);

  useEffect(() => onSnapshot(collection(db, "products"), (snapshot) => {
    setStoreProducts(
      snapshot.docs
        .map((record) => ({ ...record.data(), id: `custom-${record.id}`, docId: record.id, custom: true }))
        .sort((a, b) => a.ts - b.ts)
    );
  }, () => setStoreProducts([])), []);

  // Photo gallery (managed from the admin panel), newest first.
  const [galleryPhotos, setGalleryPhotos] = useState([]);
  useEffect(() => onSnapshot(collection(db, "gallery"), (snapshot) => {
    setGalleryPhotos(
      snapshot.docs
        .map((record) => ({ ...record.data(), id: record.id }))
        .filter((photo) => photo.image && photo.category)
        .sort((a, b) => b.ts - a.ts)
    );
  }, () => setGalleryPhotos([])), []);

  useEffect(() => {
    if (!adminUser) {
      setOrders([]);
      setInquiries([]);
      setTracking({});
      return undefined;
    }
    const stopOrders = onSnapshot(collection(db, "orders"), (snapshot) => {
      setOrders(snapshot.docs.map((record) => ({ id: record.id, ...record.data() })).sort((a, b) => b.ts - a.ts));
    }, (error) => setAdminMessage(`Could not load orders: ${error.message}`));
    let isInitialInquirySnapshot = true;
    const stopInquiries = onSnapshot(collection(db, "inquiries"), (snapshot) => {
      setInquiries(snapshot.docs.map((record) => ({ id: record.id, ...record.data() })).sort((a, b) => b.ts - a.ts));
      if (!isInitialInquirySnapshot) {
        const newBooking = snapshot.docChanges()
          .filter((change) => change.type === "added")
          .map((change) => change.doc.data())
          .find((inquiry) => inquiry.bookingDate || /book|session|shoot/i.test(inquiry.type || ""));
        if (newBooking) {
          setPushNotice({
            title: "New booking request",
            body: `${newBooking.name || "A customer"}${newBooking.bookingDate ? ` requested ${newBooking.bookingDate}` : " requested a booking"}.`,
          });
        }
      }
      isInitialInquirySnapshot = false;
    }, (error) => setAdminMessage(`Could not load enquiries: ${error.message}`));
    const stopTracking = onSnapshot(collection(db, "tracking"), (snapshot) => {
      setTracking(Object.fromEntries(snapshot.docs.map((record) => [record.id, record.data()])));
    }, (error) => setAdminMessage(`Could not load order statuses: ${error.message}`));
    return () => {
      stopOrders();
      stopInquiries();
      stopTracking();
    };
  }, [adminUser]);

  useEffect(() => {
    const syncAdminRoute = () => {
      setAdminOpen(window.location.pathname.replace(/\/+$/, "") === "/admin");
      const id = trackIdFromPath();
      if (id !== null) {
        setTrackId(id);
        setCurrentPage("track");
      } else if (isPrivacyPath()) {
        setCurrentPage("privacy");
      } else {
        setCurrentPage((page) => (page === "privacy" ? "home" : page));
      }
    };
    window.addEventListener("popstate", syncAdminRoute);
    return () => window.removeEventListener("popstate", syncAdminRoute);
  }, []);

  // Leaving the tracking or privacy page drops its URL so a reload doesn't reopen it.
  useEffect(() => {
    if (currentPage !== "privacy" && isPrivacyPath()) window.history.replaceState({}, "", "/");
    if (currentPage !== "track" && trackIdFromPath() !== null) window.history.replaceState({}, "", "/");
  }, [currentPage]);

  useEffect(() => {
    const revealItems = document.querySelectorAll(".as-section, .as-hero");
    if (!revealItems.length) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12 }
    );

    revealItems.forEach((item) => observer.observe(item));
    return () => observer.disconnect();
  }, [currentPage, homeAnimationKey, user]);

  const cartCount = cart.reduce((s, i) => s + i.qty, 0);
  const cartTotal = cart.reduce((s, i) => s + i.qty * i.price, 0);

  function signInWithGoogle(profile) {
    setUser(profile);
    try {
      localStorage.setItem(USER_KEY, JSON.stringify(profile));
    } catch {
      // Sign-in still works for this visit if storage is unavailable.
    }
    setCustomerForm((form) => ({ ...form, name: form.name || profile.name || "", email: form.email || profile.email }));
    setUpForm((form) => ({ ...form, name: form.name || profile.name }));
    setCfForm((form) => ({ ...form, name: form.name || profile.name }));
  }

  async function signOutOfGoogle() {
    await unlinkDeviceToken(auth.currentUser?.uid);
    await signOut(auth);
    setSavedProfile(null);
    setCustomerDetails(null);
    setCustomerForm({ name: "", phone: "", address: "", email: "", location: "" });
    setLocationStatus("");
    if (currentPage === "profile") goHome();
  }

  function applySavedDetails(profile, email) {
    // Skip the details form only when name, phone, address and email are all known.
    // Details typed in this visit win over the saved ones (they may be a new address).
    if (profile.name && profile.phone && profile.address && email) {
      setCustomerDetails((current) => current || { name: profile.name, phone: profile.phone, address: profile.address, email });
    }
    setCustomerForm((form) => ({ ...form, name: form.name || profile.name || "", phone: form.phone || profile.phone || "", address: form.address || profile.address || "" }));
    setUpForm((form) => ({ ...form, name: form.name || profile.name || "", phone: form.phone || profile.phone || "" }));
    setCfForm((form) => ({ ...form, name: form.name || profile.name || "", phone: form.phone || profile.phone || "" }));
  }

  async function saveProfileDetails({ name, phone, address }) {
    const uid = auth.currentUser?.uid;
    if (!uid) throw new Error("Please sign in again.");
    const profile = {
      name: name.slice(0, 120),
      phone: phone.slice(0, 30),
      address: address.slice(0, 500),
      updatedAt: Date.now(),
    };
    await setDoc(doc(db, "users", uid), profile);
    setSavedProfile(profile);
    setCustomerDetails((details) => ({ email: user?.email || "", ...details, name: profile.name, phone: profile.phone, address: profile.address }));
    setCustomerForm((form) => ({ ...form, name: profile.name, phone: profile.phone, address: profile.address }));
  }

  // Shop page: the sticky category bar highlights whichever category is on screen.
  const [shopSection, setShopSection] = useState("");
  const shopJumpRef = useRef(null);

  useEffect(() => {
    if (currentPage !== "shop") return undefined;
    // The bar sticks just under the fixed header, whose height differs on phones.
    function measureHeader() {
      const nav = document.querySelector(".ap-nav");
      document.documentElement.style.setProperty("--shop-nav-h", `${nav ? nav.offsetHeight : 0}px`);
    }
    measureHeader();
    window.addEventListener("resize", measureHeader);

    const sections = HOME_CATEGORIES.map((c) => document.getElementById(`section-shop-${c.id}`)).filter(Boolean);
    let observer;
    if ("IntersectionObserver" in window && sections.length) {
      observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) setShopSection(entry.target.id.replace("section-shop-", ""));
          });
        },
        { rootMargin: "-35% 0px -60% 0px" }
      );
      sections.forEach((section) => observer.observe(section));
    }
    return () => {
      window.removeEventListener("resize", measureHeader);
      observer?.disconnect();
    };
  }, [currentPage, storeProducts.length]);

  // Keep the highlighted chip in view when the bar is wider than the screen.
  useEffect(() => {
    const bar = shopJumpRef.current;
    const chip = bar?.querySelector(".active");
    if (bar && chip) bar.scrollTo({ left: chip.offsetLeft - (bar.clientWidth - chip.clientWidth) / 2, behavior: "smooth" });
  }, [shopSection]);

  function jumpToShopSection(id) {
    setShopSection(id);
    document.getElementById(`section-shop-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function navigate(target) {
    if (target === "home") {
      goHome();
      return;
    }
    if (target === "track") {
      openTracking();
      return;
    }

    const page = target === "featured" ? "shop" : target;
    if (page === "privacy" && !isPrivacyPath()) window.history.pushState({}, "", "/privacy");
    setSidebarOpen(false);
    setActiveDockItem(page === "shop" || page === "categories" ? "shop" : page === "upload" || page === "profile" ? page : "");
    setCurrentPage(page);
    window.scrollTo({ top: 0 });
  }

  // Each category opens on its own page.
  function chooseCategory(id) {
    setActiveCategory(id);
    setActiveDockItem("shop");
    setSearchNotice("");
    setSidebarOpen(false);
    setCurrentPage("category");
    window.scrollTo({ top: 0 });
  }

  function searchShop(query) {
    if (!query) {
      navigate("categories");
      return;
    }
    const match = findCategory(query);
    if (match) {
      chooseCategory(match);
      return;
    }
    setSearchNotice(`No gifts match "${query}" yet — pick a category below, or message us on WhatsApp and we'll make it for you.`);
    navigate("categories");
  }

  // Hearted products that still exist (an admin may have removed one since it was saved).
  const likedIds = wishlist.filter((id) => [...PRODUCTS, ...storeProducts].some((p) => p.id === id));

  function toggleWishlist(id) {
    setWishlist((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  function goHome() {
    setCurrentPage("home");
    setActiveDockItem("home");
    setHomeAnimationKey((k) => k + 1);
    setSidebarOpen(false);
    window.scrollTo({ top: 0 });
  }

  function closeAdmin() {
    if (window.location.pathname.replace(/\/+$/, "") === "/admin") {
      window.history.replaceState({}, "", "/");
    }
    setAdminOpen(false);
  }

  function renderCategoryPage() {
    return (
      <div className="ap-home ap-category-page">
        <nav className="ap-wrap ap-breadcrumb" aria-label="Breadcrumb">
          <button type="button" onClick={goHome}>Home</button>
          <span aria-hidden="true">/</span>
          <button type="button" onClick={() => navigate("categories")}>Categories</button>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{HOME_CATEGORIES.find((c) => c.id === activeCategory)?.name}</span>
        </nav>
        <CategoryStrip activeCategory={activeCategory} onCategoryClick={chooseCategory} />
        <Shop
          category={HOME_CATEGORIES.find((c) => c.id === activeCategory)}
          extraProducts={storeProducts}
          onAddToCart={addToCart}
          selectedFrame={selectedFrame}
          onSelectFrame={setSelectedFrame}
          onAddFrame={addFrameToCart}
          wishlist={wishlist}
          onToggleWishlist={toggleWishlist}
        />
      </div>
    );
  }

  function renderShopPage() {
    return (
      <div className="ap-home ap-shop-page">
        <header className="ap-wrap ap-shop-intro">
          <p className="as-eyebrow">Made personal, made to last</p>
          <h1>Shop all gifts</h1>
          <p>Browse our full collection of custom photo gifts and keepsakes.</p>
        </header>
        <nav className="ap-wrap ap-shop-jump" ref={shopJumpRef} aria-label="Jump to a category">
          {HOME_CATEGORIES.map((category, index) => (
            <button
              type="button"
              key={category.id}
              className={shopSection === category.id ? "active" : ""}
              aria-current={shopSection === category.id ? "true" : undefined}
              style={{ "--i": index }}
              onClick={() => jumpToShopSection(category.id)}
            >
              <img src={category.image} alt="" loading="lazy" />
              {category.name}
            </button>
          ))}
        </nav>
        {HOME_CATEGORIES.map((category) => (
          <Shop
            key={category.id}
            category={category}
            extraProducts={storeProducts}
            onAddToCart={addToCart}
            selectedFrame={selectedFrame}
            onSelectFrame={setSelectedFrame}
            onAddFrame={addFrameToCart}
            wishlist={wishlist}
            onToggleWishlist={toggleWishlist}
          />
        ))}
      </div>
    );
  }

  function renderCategoriesPage() {
    return (
      <div className="ap-home ap-category-directory">
        <header className="ap-wrap ap-shop-intro">
          <p className="as-eyebrow">Find something meaningful</p>
          <h1>Shop by category</h1>
          <p>Choose a category to explore personalized gifts for every occasion.</p>
        </header>
        {searchNotice && <p className="ap-wrap ap-slot-notice">{searchNotice}</p>}
        <CategoryStrip activeCategory={activeCategory} onCategoryClick={chooseCategory} />
      </div>
    );
  }

  function openTracking(orderId = "") {
    setPlacedOrderId(null);
    setCartOpen(false);
    setSidebarOpen(false);
    setTrackId(orderId);
    setCurrentPage("track");
    setActiveDockItem("");
    window.history.pushState({}, "", orderId ? `/track/${orderId}` : "/track");
    window.scrollTo({ top: 0 });
  }

  // The content of each menu section, used both on its own page and stacked on the home page.
  function sectionContent(page) {
    return {
      about: <About onNavigate={navigate} onCategoryClick={chooseCategory} />,
      gallery: <Gallery photos={galleryPhotos} onNavigate={navigate} />,
      wishlist: (
        <div className="ap-home ap-wishlist-page">
          <header className="ap-wrap ap-shop-intro">
            <p className="as-eyebrow">Saved for later</p>
            <h1>Your wishlist</h1>
            <p>
              {likedIds.length
                ? `${likedIds.length} gift${likedIds.length === 1 ? "" : "s"} you've hearted. Tap the heart again to remove one.`
                : "Tap the heart on any gift to save it here."}
            </p>
          </header>
          {likedIds.length ? (
            <Shop
              category={{ id: "wishlist", name: "" }}
              onlyIds={likedIds}
              extraProducts={storeProducts}
              onAddToCart={addToCart}
              wishlist={wishlist}
              onToggleWishlist={toggleWishlist}
            />
          ) : (
            <div className="ap-wrap">
              <div className="ap-slot-empty ap-wishlist-empty">
                <p>Your wishlist is empty.</p>
                <button type="button" className="ap-btn ap-btn-primary" onClick={() => navigate("shop")}>
                  Browse gifts
                </button>
              </div>
            </div>
          )}
        </div>
      ),
      upload: <UploadPage fileInputRef={fileInputRef} photos={photos} onFiles={handleFiles} onRemovePhoto={removePhoto} form={upForm} onFormChange={setUpForm} uploadDone={uploadDone} uploadStatus={uploadStatus} uploadFallbackUrl={uploadFallbackUrl} uploadBusy={uploadBusy} photoUploadEnabled={photoUploadEnabled} onConfirm={confirmUploadOrder} onReset={resetUploadForm} />,
      process: <Process />,
      faq: <Faq openIndex={openFaq} onToggle={(i) => setOpenFaq(openFaq === i ? null : i)} />,
      contact: <Contact form={cfForm} onFormChange={setCfForm} onSubmit={submitContactForm} />,
      // Signed out: a Google sign-in card; once signed in, the same page shows their orders and profile.
      profile: user ? (
        <Profile
          user={user}
          details={savedProfile}
          onSaveDetails={saveProfileDetails}
          onSignOut={signOutOfGoogle}
          onTrack={openTracking}
          onShop={() => navigate("shop")}
        />
      ) : (
        <div className="ap-wrap ap-orders-signin">
          <div className="as-signin-card ap-orders-signin-card">
            <img src="/assets/logo-mark.png" alt="Amman Digital Studio Gifts" />
            <h1>Sign in to see your orders</h1>
            <p>Sign in with your Google account to see your orders, track deliveries and save your delivery details.</p>
            <GoogleSignIn user={null} onSignIn={signInWithGoogle} large />
            <small className="as-signin-fine">We only use your name and email to manage your orders.</small>
            <PrivacyNote>See how we handle your information:</PrivacyNote>
            <button type="button" className="ap-orders-signin-track" onClick={() => openTracking()}>
              Have an order ID? Track it without signing in
            </button>
          </div>
        </div>
      ),
      privacy: <Privacy onCookieSettings={() => setCookieSettingsOpen(true)} />,
      track: (
        <TrackOrder
          key={trackId}
          initialId={trackId}
          onIdChange={(id) => window.history.replaceState({}, "", `/track/${id}`)}
          onShop={() => navigate("shop")}
        />
      ),
    }[page];
  }

  function renderSectionPage(page) {
    return (
      <div className="as-page-shell">
        <nav className="ap-wrap ap-breadcrumb" aria-label="Breadcrumb">
          <button type="button" onClick={goHome}>Home</button>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{PAGE_TITLES[page] || page}</span>
        </nav>
        {sectionContent(page)}
      </div>
    );
  }

  // Everything from the menus, shown in order below the home page's hero and featured products.
  function renderHomeSections() {
    return (
      <>
        <div id="home-shop" className="ap-home ap-home-shop">
          <header className="ap-wrap ap-shop-intro">
            <p className="as-eyebrow">Made personal, made to last</p>
            <h2>Shop all gifts</h2>
            <p>Browse our full collection of custom photo gifts and keepsakes.</p>
          </header>
          {/* One grid of every product, then the frame-size picker. */}
          <Shop
            category={{ id: "all", name: "", all: true, frame: true }}
            extraProducts={storeProducts}
            onAddToCart={addToCart}
            selectedFrame={selectedFrame}
            onSelectFrame={setSelectedFrame}
            onAddFrame={addFrameToCart}
            wishlist={wishlist}
            onToggleWishlist={toggleWishlist}
          />
        </div>
        <CorporatePromo onClick={() => navigate("contact")} />
        <GalleryTeaser photos={galleryPhotos} onOpen={() => navigate("gallery")} onBook={() => navigate("contact")} />
        <AboutTeaser onNavigate={navigate} />
        {sectionContent("upload")}
        {sectionContent("process")}
        {sectionContent("faq")}
        {sectionContent("contact")}
        <div className="ap-home-track">
          {/* Lookups here stay on the home page instead of switching the address to /track. */}
          <TrackOrder key="home" initialId="" onIdChange={() => {}} onShop={() => navigate("shop")} />
        </div>
      </>
    );
  }

  function addItemToCart(item) {
    setCart((prev) => {
      const existing = prev.find((x) => x.id === item.id);
      if (existing) {
        return prev.map((x) => (x.id === item.id ? { ...x, qty: x.qty + 1 } : x));
      }
      return [...prev, { ...item, qty: 1 }];
    });
    setBump(true);
    setTimeout(() => setBump(false), 400);
  }

  // Every "Add to cart" opens the details popup, filled in with anything already known.
  function addToCart(item) {
    if (customerDetails) setCustomerForm((form) => ({ ...form, ...customerDetails }));
    setLocationStatus(customerDetails?.location ? "done" : "");
    setPendingCartItem(item);
    setCustomerDetailsOpen(true);
  }

  function submitCustomerDetails(event) {
    event.preventDefault();
    const details = {
      name: customerForm.name.trim(),
      phone: customerForm.phone.trim(),
      address: customerForm.address.trim(),
      email: customerForm.email.trim(),
      location: customerForm.location || "",
    };
    setCustomerDetails(details);
    setCartSignInError("");
    // Only a customer signed in with Google skips the sign-in (an admin login doesn't count).
    if (!pendingCartItem || user) {
      finishCustomerDetails(details);
      return;
    }
    // Adding to the cart needs a Google account. The Google window is opened right here,
    // inside the click, so the browser doesn't block it; once signed in we carry on to the cart.
    setCartSigningIn(true);
    firebaseSignInWithGoogle()
      .then((firebaseUser) => {
        signInWithGoogle({
          id: firebaseUser.uid,
          name: firebaseUser.displayName || "",
          email: firebaseUser.email || "",
          picture: firebaseUser.photoURL || "",
        });
        finishCustomerDetails(details);
      })
      .catch((error) => {
        setCartSignInError(
          isGoogleCancel(error) ? "Please sign in with Google to add this to your cart." : googleErrorMessage(error)
        );
      })
      .finally(() => setCartSigningIn(false));
  }

  // Bottom-menu Profile button: open the profile, signing in with Google first if needed.
  function openProfileFromDock() {
    setCartOpen(false);
    setChatOpen(false);
    if (user) {
      navigate("profile");
      return;
    }
    firebaseSignInWithGoogle()
      .then((firebaseUser) => {
        signInWithGoogle({
          id: firebaseUser.uid,
          name: firebaseUser.displayName || "",
          email: firebaseUser.email || "",
          picture: firebaseUser.photoURL || "",
        });
        navigate("profile");
      })
      .catch((error) => {
        if (!isGoogleCancel(error)) alert(googleErrorMessage(error));
      });
  }

  function finishCustomerDetails(details) {
    setCustomerDetailsOpen(false);
    // Remember them on the profile for next time; checkout carries on even if this fails.
    if (auth.currentUser) {
      saveProfileDetails({ name: details.name, phone: details.phone, address: details.address })
        .catch((error) => console.warn(`Could not save details to profile: ${error.message}`));
    }
    if (pendingCartItem) {
      addItemToCart(pendingCartItem);
      setCartOpen(true); // "Continue to cart": show the cart with the new item in it.
    }
    setPendingCartItem(null);
  }

  // Asks the browser for location access, saves a map link, and fills the address from it.
  function shareCurrentLocation() {
    if (!navigator.geolocation) {
      setLocationStatus("Location is not supported on this device. Please type your address.");
      return;
    }
    setLocationStatus("locating");
    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        const lat = coords.latitude.toFixed(6);
        const lng = coords.longitude.toFixed(6);
        const mapLink = `https://www.google.com/maps?q=${lat},${lng}`;
        setCustomerForm((form) => ({ ...form, location: mapLink }));
        setLocationStatus("done");
        // Turn the coordinates into a readable address; the map link is kept even if this fails.
        try {
          const response = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}`, { headers: { Accept: "application/json" } });
          const data = await response.json();
          if (data.display_name) {
            setCustomerForm((form) => ({ ...form, address: form.address.trim() ? form.address : data.display_name }));
          }
        } catch (error) {
          console.warn(`Could not look up the address: ${error.message}`);
        }
      },
      (error) => {
        setLocationStatus(
          error.code === error.PERMISSION_DENIED
            ? "Location access was blocked. Allow it in your browser settings, or type your address."
            : "We couldn't find your location. Please type your address."
        );
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 }
    );
  }

  // Reopens the details popup from the cart, filled in with what was entered before.
  function editCustomerDetails() {
    if (customerDetails) setCustomerForm((form) => ({ ...form, ...customerDetails }));
    setLocationStatus(customerDetails?.location ? "done" : "");
    setPendingCartItem(null);
    setCustomerDetailsOpen(true);
  }

  function cancelCustomerDetails() {
    setCustomerDetailsOpen(false);
    setCartSignInError("");
    setPendingCartItem(null);
  }

  function removeFromCart(id) {
    setCart((prev) => prev.filter((x) => x.id !== id));
  }

  function addFrameToCart(type) {
    if (!selectedFrame) return;
    const price = type === "frame" ? selectedFrame.frame : selectedFrame.glass;
    if (price == null) return;
    const label = type === "frame" ? "Frame Only" : "Glass + Frame";
    addToCart({
      id: `frame-${selectedFrame.size}-${type}`,
      name: `Photo Frame ${selectedFrame.size} (${label})`,
      price,
    });
  }

  function buildCartWaMessage(opening = "I'd like to order:", orderId = null) {
    const lines = cart.map((i) => `${i.name} × ${i.qty} — ${currency(i.price * i.qty)}`);
    lines.push(
      "",
      `Total: ${currency(cartTotal)}`,
      `Name: ${customerDetails?.name || "-"}`,
      `Phone: ${customerDetails?.phone || "-"}`,
      `Address: ${customerDetails?.address || "-"}`,
      `Email: ${customerDetails?.email || "-"}`
    );
    if (customerDetails?.location) lines.push(`Location: ${customerDetails.location}`);
    if (orderId) lines.push("", `Order ID: ${orderId}`, `Track: ${trackingUrl(orderId)}`);
    return encodeURIComponent(`Hi Amman Studios! ${opening}\n\n${lines.join("\n")}`);
  }

  async function checkoutViaWhatsapp() {
    if (cart.length === 0) return;
    let orderId;
    try {
      orderId = await saveOrder({ customer: customerDetails, items: cart, total: cartTotal, method: "WhatsApp" });
    } catch (error) {
      alert(`We couldn't save your order just now. Please try again. (${error.message})`);
      return;
    }
    window.open(`https://wa.me/${WHATSAPP_NUMBER}?text=${buildCartWaMessage("I'd like to order:", orderId)}`, "_blank");
    setCartOpen(false);
    setPlacedOrderId(orderId);
  }

  async function payWithUPI() {
    if (cart.length === 0) return;

    const total = Number(cartTotal || 0);
    const reference = upiPay?.reference || `AS${Date.now()}`;
    const params = new URLSearchParams({
      pa: UPI_ID,
      pn: "Amman Studios Gifts",
      am: total.toFixed(2),
      cu: "INR",
      tn: `Amman Studios order ${reference}`,
      tr: reference,
    });
    const link = `upi://pay?${params.toString()}`;

    // Save the order once per cart, however many times the button is pressed.
    let orderId = upiPay?.orderId;
    if (!upiPay) {
      try {
        orderId = await saveOrder({
          customer: customerDetails,
          items: cart,
          total,
          method: "UPI (awaiting payment confirmation)",
          paymentReference: reference,
        });
      } catch (error) {
        alert(`We couldn't save your order. Please try again. (${error.message})`);
        return;
      }
    }
    setUpiPay({ total, link, reference, orderId });

    // Only phones have UPI apps; on a computer the cart shows the UPI ID and QR code instead.
    if (/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)) window.location.href = link;
  }

  function confirmUpiPaid() {
    const message = buildCartWaMessage(
      `I have paid ${currency(upiPay?.total || cartTotal)} by UPI to ${UPI_ID} for order reference ${upiPay?.reference || "not provided"}:`,
      upiPay?.orderId
    );
    window.open(`https://wa.me/${WHATSAPP_NUMBER}?text=${message}`, "_blank");
    setCart([]);
    setCartOpen(false);
    if (upiPay?.orderId) setPlacedOrderId(upiPay.orderId);
  }

  // App only: Razorpay's native Android checkout. Hands the result to the same onPaid as the website.
  async function payWithNativeRazorpay(onPaid, total) {
    const { Checkout } = await import("capacitor-razorpay");
    const { keyId, orderId, amount, currency: orderCurrency } = await createRazorpayOrder(Math.round(total * 100), "INR");
    let result;
    try {
      result = await Checkout.open({
        key: keyId,
        amount: String(amount),
        currency: orderCurrency,
        order_id: orderId,
        name: "Amman Studios Gifts",
        description: `Order for ${cartCount} item${cartCount === 1 ? "" : "s"}`,
        image: "https://www.ammanstudiosgifts.com/assets/logo-mark.png",
        prefill: {
          name: customerDetails?.name || "",
          email: customerDetails?.email || "",
          contact: customerDetails?.phone || "",
        },
        theme: { color: "#C84B30" },
      });
    } catch (error) {
      // The native checkout reports problems as a JSON string like {"code":0,"description":"..."}.
      let detail = {};
      try {
        detail = JSON.parse(error?.message || error?.code || "{}");
      } catch {
        detail = { description: error?.message };
      }
      const description = detail.description || detail.reason || "";
      if (/cancel/i.test(description) || detail.code === 0 || detail.code === 2) return; // closed by the customer
      alert(`Payment failed: ${description || "please try again."}`);
      return;
    }
    // The response may arrive as an object or a JSON string.
    const response = typeof result?.response === "string" ? JSON.parse(result.response) : result?.response || {};
    await onPaid(response);
  }

  async function payWithRazorpay() {
    if (cart.length === 0) return;

    // Snapshot the cart so the saved order matches what was actually charged.
    const items = cart;
    const total = cartTotal;

    async function onPaid(response) {
      const payment = {
        orderId: response.razorpay_order_id,
        paymentId: response.razorpay_payment_id,
        signature: response.razorpay_signature,
      };
      try {
        await verifyRazorpayPayment(payment);
      } catch (error) {
        alert(`We could not confirm your payment (${error.message}). If money was debited, message us on WhatsApp with payment ID ${payment.paymentId}.`);
        return;
      }
      try {
        const savedId = await saveOrder({ customer: customerDetails, items, total, method: "Razorpay", ...payment });
        setCart([]);
        setCartOpen(false);
        setPlacedOrderId(savedId);
      } catch (error) {
        alert(`Payment succeeded but order save failed: ${error.message}. Please message us on WhatsApp with payment ID ${payment.paymentId}.`);
      }
    }

    try {
      // Inside the Android app, use Razorpay's native checkout: it opens UPI apps (GPay, PhonePe, Paytm)
      // and bank OTP pages properly, which Razorpay's web pop-up can't do inside an app.
      if (Capacitor.isNativePlatform()) {
        await payWithNativeRazorpay(onPaid, total);
        return;
      }

      await loadRazorpayScript();
      const { keyId, orderId, amount, currency: orderCurrency } = await createRazorpayOrder(Math.round(total * 100), "INR");

      const options = {
        key: keyId,
        amount,
        currency: orderCurrency,
        order_id: orderId,
        name: "Amman Studios Gifts",
        description: `Order for ${cartCount} item${cartCount === 1 ? "" : "s"}`,
        prefill: {
          name: customerDetails?.name || "",
          email: customerDetails?.email || "",
          contact: customerDetails?.phone || "",
        },
        theme: { color: "#1a1a2e" },
      };

      const razorpay = new window.Razorpay({ ...options, handler: onPaid });
      razorpay.on("payment.failed", (response) => {
        alert(`Payment failed: ${response.error?.description || "please try again."}`);
      });
      razorpay.open();
    } catch (error) {
      alert(`${error?.message || "Unable to start Razorpay checkout right now."} You can also pay by UPI from the cart.`);
    }
  }

  function handleFiles(fileList) {
    const files = Array.from(fileList).slice(0, 10 - photos.length);
    const withUrls = files.map((f) => ({ file: f, url: URL.createObjectURL(f) }));
    setPhotos((prev) => [...prev, ...withUrls].slice(0, 10));
  }

  function removePhoto(idx) {
    setPhotos((prev) => prev.filter((_, i) => i !== idx));
  }

  async function confirmUploadOrder() {
    if (!upForm.name.trim() || !upForm.phone.trim() || !upForm.product) {
      alert("Please enter your name, phone number, and select a product.");
      return;
    }
    if (photos.length === 0) {
      alert("Please select at least one photo to send.");
      return;
    }
    const lines = [
      `Order details:`,
      `Send to: Amman Studios Gifts (+91 86820 01729)`,
      `Name: ${upForm.name || "-"}`,
      `Phone: ${upForm.phone || "-"}`,
      `Product: ${upForm.product || "-"}`,
      `Occasion: ${upForm.occasion || "-"}`,
      upForm.notes ? `Notes: ${upForm.notes}` : null,
    ].filter(Boolean);
    const files = photos.map(({ file }) => file);
    const order = {
      customer: { name: upForm.name.trim(), phone: upForm.phone.trim() },
      items: [{ name: upForm.product, qty: 1 }],
      total: 0,
      method: "Photo order via WhatsApp",
      occasion: upForm.occasion,
      notes: upForm.notes,
    };

    // With cloud storage configured, the photos and details go straight to the
    // admin panel and the studio gets them on WhatsApp without the customer
    // having to send anything.
    if (photoUploadEnabled) {
      if (uploadBusy) return;
      setUploadBusy(true);
      setUploadFallbackUrl("");
      setUploadStatus(`Uploading ${files.length} photo${files.length === 1 ? "" : "s"}…`);
      try {
        const photoUrls = await Promise.all(files.map(uploadPhoto));
        const orderId = await saveOrder({ ...order, method: "Photo upload", photoUrls }, files);
        const notifyLines = ["New photo order from the website", `Order ID: ${orderId}`, ...lines.slice(2), "", "Photos:", ...photoUrls.map((url, i) => `${i + 1}. ${url}`)];
        await notifyStudioOnWhatsapp(notifyLines.join("\n"));
        setUploadStatus("");
        setUploadDone(true);
        setPlacedOrderId(orderId);
      } catch (error) {
        setUploadStatus(`We couldn't upload your order just now. Please try again. (${error.message})`);
      } finally {
        setUploadBusy(false);
      }
      return;
    }

    const message = lines.join("\n");
    const whatsappUrl = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;

    if (navigator.share && navigator.canShare?.({ files })) {
      try {
        await navigator.share({
          files,
          title: "Amman Studios Gifts photo order",
          text: message,
        });
        const orderId = await saveOrder(order, files);
        setUploadStatus("");
        setUploadFallbackUrl("");
        setUploadDone(true);
        setPlacedOrderId(orderId);
      } catch (error) {
        if (error.name === "AbortError") return;
        setUploadFallbackUrl(whatsappUrl);
        setUploadStatus("Your browser couldn't attach the photos automatically. Open WhatsApp and attach the selected photos in the chat before sending.");
      }
      return;
    }

    window.open(whatsappUrl, "_blank", "noopener,noreferrer");
    try {
      const orderId = await saveOrder(order, files);
      setUploadFallbackUrl(whatsappUrl);
      setUploadStatus(`WhatsApp can open the order text, but it cannot attach photos from a website link. Attach the selected photos in the WhatsApp chat before sending. Your order ID is ${orderId} — use it on the Track Order page.`);
    } catch (error) {
      setUploadFallbackUrl(whatsappUrl);
      setUploadStatus(`WhatsApp opened, but the order couldn't be saved to Firebase: ${error.message}`);
    }
  }

  function resetUploadForm() {
    setUploadDone(false);
    setUploadStatus("");
    setUploadFallbackUrl("");
    setPhotos([]);
    setUpForm({ name: "", phone: "", product: "", occasion: "", notes: "" });
  }

  async function submitContactForm() {
    if (!cfForm.name.trim() || !cfForm.phone.trim()) {
      alert("Please enter your name and phone number.");
      return;
    }
    try {
      await saveInquiry({
        ...cfForm,
        name: cfForm.name.trim(),
        phone: cfForm.phone.trim(),
        email: cfForm.email.trim(),
      });
    } catch (error) {
      alert(`We couldn't save your enquiry. Please try again. (${error.message})`);
      return;
    }
    const lines = [
      `${cfForm.type} from the website:`,
      `Name: ${cfForm.name || "-"}`,
      `Phone: ${cfForm.phone || "-"}`,
      cfForm.email ? `Email: ${cfForm.email}` : null,
      `Type: ${cfForm.type}`,
      cfForm.bookingDate ? `Preferred date: ${cfForm.bookingDate}` : null,
      cfForm.location ? `Location: ${cfForm.location}` : null,
      cfForm.eventDetails ? `Details: ${cfForm.eventDetails}` : null,
      cfForm.product ? `Product of interest: ${cfForm.product}` : null,
    ].filter(Boolean);
    window.open(`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(lines.join("\n"))}`, "_blank");
  }

  async function checkAdminCredentials() {
    try {
      const credential = await signInWithEmailAndPassword(auth, adminEmail.trim(), adminPw);
      const token = await getIdTokenResult(credential.user, true);
      const authorizationError = getAdminAuthorizationError(credential.user, token.claims);
      if (authorizationError) {
        await signOut(auth);
        throw new Error(authorizationError);
      }
      setAdminError(false);
      setAdminMessage("");
      setAdminPw("");
      setAdminUser(credential.user);
    } catch (error) {
      setAdminError(true);
      setAdminMessage(
        error.code === "auth/invalid-credential"
          ? "Email or password is incorrect. Check that the admin account exists in this Firebase project, Email/Password sign-in is enabled, and reset the password if needed."
          : error.message || "Could not sign in. Check your Firebase email and password."
      );
    }
  }

  // Admin sign-in with Google: only works for the Google account linked to the admin account.
  async function checkAdminGoogle() {
    if (adminGoogleBusy) return;
    setAdminGoogleBusy(true);
    setAdminError(false);
    setAdminMessage("");
    try {
      const firebaseUser = await firebaseSignInWithGoogle();
      const token = await getIdTokenResult(firebaseUser, true);
      const authorizationError = getAdminAuthorizationError(firebaseUser, token.claims);
      if (authorizationError) {
        await signOut(auth);
        throw new Error(firebaseUser.uid !== ADMIN_UID
          ? `${firebaseUser.email || "This Google account"} is not the configured admin account. Sign in with the admin email and password, then use "Link Google sign-in" in the admin panel.`
          : authorizationError);
      }
      setAdminUser(firebaseUser);
    } catch (error) {
      if (isGoogleCancel(error)) return;
      setAdminError(true);
      setAdminMessage(error.code ? googleErrorMessage(error) : error.message);
    } finally {
      setAdminGoogleBusy(false);
    }
  }

  // Adds Google as a second way into the signed-in admin account (same account, same admin access).
  async function linkAdminGoogle() {
    try {
      const linked = await linkGoogleToCurrentUser();
      setAdminGoogleLinked(hasGoogleProvider(linked));
      const email = linked.providerData.find((p) => p.providerId === "google.com")?.email;
      setAdminMessage(`Google sign-in linked${email ? ` (${email})` : ""}. You can now use "Continue with Google" on the admin login.`);
    } catch (error) {
      if (isGoogleCancel(error)) return;
      setAdminMessage(googleErrorMessage(error));
    }
  }

  // "Allow" on the notification card: show the permission prompt, then register this device.
  async function allowNotifications() {
    const result = await askNotificationPermission();
    if (result === "granted") {
      setPushRefresh((n) => n + 1);
      setPushNotice({ title: "Notifications are on", body: "We'll let you know about new gifts and offers." });
    }
    return result;
  }

  // Admin: send an offer or announcement to everyone who allowed notifications.
  async function sendAnnouncement({ title, body, route }) {
    await addDoc(collection(db, "announcements"), {
      title: title.trim().slice(0, 80),
      body: body.trim().slice(0, 200),
      route,
      ts: Date.now(),
    });
  }

  async function addStoreProduct({ name, price, cat, file }) {
    const image = !file ? "" : photoUploadEnabled ? await uploadPhoto(file) : await compressImage(file);
    await addDoc(collection(db, "products"), { name: name.trim(), price: Number(price), cat: cat.trim() || "Gifts", image, ts: Date.now() });
  }

  // Adds photos to the gallery one at a time, reporting progress so the admin sees how far it got.
  async function addGalleryPhotos({ category, title, files }, onProgress) {
    const cleanCategory = category.trim().slice(0, 60);
    const cleanTitle = title.trim().slice(0, 120);
    for (let i = 0; i < files.length; i += 1) {
      onProgress?.(i, files.length);
      const image = photoUploadEnabled ? await uploadPhoto(files[i]) : await compressGalleryPhoto(files[i]);
      // Small offset keeps the upload order when they share a millisecond.
      await addDoc(collection(db, "gallery"), { category: cleanCategory, title: cleanTitle, image, ts: Date.now() + i });
    }
    onProgress?.(files.length, files.length);
  }

  async function deleteGalleryPhoto(photo) {
    if (!window.confirm(`Remove this ${photo.category} photo from the gallery?`)) return;
    try {
      await deleteDoc(doc(db, "gallery", photo.id));
      setAdminMessage("");
    } catch (error) {
      setAdminMessage(`Could not remove the photo: ${error.message}`);
    }
  }

  async function deleteStoreProduct(product) {
    if (!window.confirm(`Remove "${product.name}" from the store?`)) return;
    try {
      await deleteDoc(doc(db, "products", product.docId));
      setAdminMessage("");
    } catch (error) {
      setAdminMessage(`Could not remove the product: ${error.message}`);
    }
  }

  // Moves an order to a new status; the customer sees it on the tracking page.
  async function updateOrderStatus(order, status, note) {
    const now = Date.now();
    const base = trackingRecord({ ...order, ts: order.ts || now });
    delete base.history;
    await setDoc(
      doc(db, "tracking", order.id),
      { ...base, status, note: note.trim(), updatedTs: now, history: arrayUnion({ status, ts: now }) },
      { merge: true }
    );
  }

  async function clearAdminRecords() {
    try {
      const [orderSnapshot, inquirySnapshot, trackingSnapshot] = await Promise.all([
        getDocs(collection(db, "orders")),
        getDocs(collection(db, "inquiries")),
        getDocs(collection(db, "tracking")),
      ]);
      await Promise.all([
        ...orderSnapshot.docs.map((record) => deleteDoc(record.ref)),
        ...inquirySnapshot.docs.map((record) => deleteDoc(record.ref)),
        ...trackingSnapshot.docs.map((record) => deleteDoc(record.ref)),
      ]);
      setAdminMessage("");
    } catch (error) {
      setAdminMessage(`Could not clear saved data: ${error.message}`);
    }
  }

  function sendMessage(overrideText) {
    const text = (overrideText ?? chatInput).trim();
    if (!text) return;
    setChatMessages((prev) => [...prev, { role: "user", text }]);
    setChatInput("");
    // Canned reply — replace with a real API call to your backend.
    setTimeout(() => {
      let reply = "Thanks! Someone from the team will follow up shortly — or message us directly on WhatsApp at +91 86820 01729.";
      if (/deliver/i.test(text)) reply = "Delivery is 48 hours within Chennai, and 3–5 days pan-India.";
      else if (/gift|birthday|under/i.test(text)) reply = "A photo mug or a small photo frame both make lovely gifts under ₹1000 — want me to add one to your cart?";
      else if (/photo book|custom/i.test(text)) reply = "Happy to help with a custom photo book! Head to Upload Photos and fill in the details — we'll take it from there.";
      setChatMessages((prev) => [...prev, { role: "bot", text: reply }]);
    }, 500);
  }

  // Visitors browse freely; Google sign-in is asked for only when they first add something to the cart.
  return (
    <div className="as-app">
      <Splash hidden={splashHidden} onDone={hideSplash} />
      <NotifyPrompt hidden={!splashHidden || adminOpen || !cookieChoice || cookieSettingsOpen} onAllow={allowNotifications} />
      <CookieBanner
        hidden={!splashHidden || adminOpen || chatOpen}
        reopened={cookieSettingsOpen}
        onDone={() => setCookieSettingsOpen(false)}
        onPrivacy={() => navigate("privacy")}
      />

      {pushNotice && (
        <div className="as-push-notice" role="status" aria-live="polite">
          <div>
            <strong>{pushNotice.title}</strong>
            {pushNotice.body && <span>{pushNotice.body}</span>}
          </div>
          <button type="button" onClick={() => setPushNotice(null)} aria-label="Dismiss notification">×</button>
        </div>
      )}

      <Nav
        user={user}
        onSignIn={signInWithGoogle}
        onSignOut={signOutOfGoogle}
        onProfileClick={() => navigate("profile")}
        sidebarOpen={sidebarOpen}
        onToggleSidebar={() => setSidebarOpen((v) => !v)}
        cartCount={cartCount}
        wishlistCount={likedIds.length}
        bump={bump}
        activeLink={currentPage === "category" ? "shop" : currentPage}
        onNavClick={navigate}
        onSearch={searchShop}
        onWishlistClick={() => navigate("wishlist")}
        onTrackClick={() => openTracking()}
        onCartClick={() => setCartOpen(true)}
        onLogoClick={goHome}
        chatOpen={chatOpen}
        onChatClick={() => setChatOpen((open) => !open)}
      />

      <Sidebar
        open={sidebarOpen}
        activeLink={currentPage === "category" ? "shop" : currentPage}
        onClose={() => setSidebarOpen(false)}
        onNavClick={navigate}
        onCategoryClick={searchShop}
      />

      {currentPage !== "home" && (
        <div className="ap-wrap as-back-home-row">
          <button type="button" className="as-back-home" onClick={goHome} aria-label="Back to Home" title="Back to Home">
            <BackCircleIcon size={34} strokeWidth={1.6} />
          </button>
        </div>
      )}

      {currentPage === "home" ? (
        <div key={homeAnimationKey} className="as-home-animate">
          <Home
            activeCategory={activeCategory}
            onCategoryClick={chooseCategory}
            notice={searchNotice}
            onShopClick={() => document.getElementById("home-shop")?.scrollIntoView({ behavior: "smooth" })}
            onUploadClick={() => navigate("upload")}
            onNavigate={navigate}
          />
          {renderHomeSections()}
        </div>
      ) : currentPage === "category" ? (
        renderCategoryPage()
      ) : currentPage === "shop" ? (
        renderShopPage()
      ) : currentPage === "categories" ? (
        renderCategoriesPage()
      ) : (
        renderSectionPage(currentPage)
      )}

      <Footer onLogoClick={goHome} onNavClick={navigate} onCategoryClick={chooseCategory} onCookieSettings={() => setCookieSettingsOpen(true)} />

      <BottomNav
        cartCount={cartCount}
        activeItem={
          cartOpen
            ? "cart"
            : chatOpen
              ? "chat"
              : activeDockItem
        }
        onHome={goHome}
        onShop={() => navigate("shop")}
        onUpload={() => navigate("upload")}
        onCart={() => setCartOpen(true)}
        onChat={() => setChatOpen(true)}
        user={user}
        onProfile={openProfileFromDock}
      />

      <CartDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        cart={cart}
        onRemove={removeFromCart}
        total={cartTotal}
        onCheckoutWhatsapp={checkoutViaWhatsapp}
        onRazorpay={payWithRazorpay}
        onPayUpi={payWithUPI}
        upiPay={upiPay}
        onUpiPaid={confirmUpiPaid}
        onContinueShopping={() => {
          setCartOpen(false);
          navigate("shop");
        }}
        customerDetails={customerDetails}
        onEditDetails={editCustomerDetails}
      />

      {customerDetailsOpen && (
        <div className="as-customer-modal-overlay" onClick={cancelCustomerDetails}>
          <form
            className="as-customer-modal"
            onClick={(event) => event.stopPropagation()}
            onSubmit={submitCustomerDetails}
            role="dialog"
            aria-modal="true"
            aria-labelledby="as-customer-modal-title"
          >
            <p className="as-eyebrow">{pendingCartItem ? "Before adding to cart" : "Delivery details"}</p>
            <h2 id="as-customer-modal-title">Your contact details</h2>
            <label>
              Full name
              <input
                type="text"
                name="name"
                autoComplete="name"
                maxLength={120}
                value={customerForm.name}
                onChange={(event) => setCustomerForm({ ...customerForm, name: event.target.value })}
                required
              />
            </label>
            <label>
              Mobile number
              <input
                type="tel"
                name="phone"
                autoComplete="tel"
                inputMode="tel"
                pattern="[+]?[0-9 ]{10,15}"
                title="Enter a valid mobile number (at least 10 digits)"
                placeholder="10-digit mobile number"
                value={customerForm.phone}
                onChange={(event) => setCustomerForm({ ...customerForm, phone: event.target.value })}
                required
              />
            </label>
            <div className="as-location-field">
              <button
                type="button"
                className="as-location-btn"
                onClick={shareCurrentLocation}
                disabled={locationStatus === "locating"}
              >
                {locationStatus === "locating" ? "Finding your location…" : customerForm.location ? "Update my location" : "📍 Allow location access"}
              </button>
              {locationStatus === "done" && customerForm.location && (
                <p className="as-location-note ok">
                  Location shared. <a href={customerForm.location} target="_blank" rel="noreferrer">View on map</a>
                </p>
              )}
              {locationStatus && locationStatus !== "locating" && locationStatus !== "done" && (
                <p className="as-location-note error" role="alert">{locationStatus}</p>
              )}
            </div>
            <label>
              Delivery address
              <textarea
                name="address"
                autoComplete="street-address"
                value={customerForm.address}
                onChange={(event) => setCustomerForm({ ...customerForm, address: event.target.value })}
                required
              />
            </label>
            <label>
              Email address
              <input
                type="email"
                name="email"
                autoComplete="email"
                value={customerForm.email}
                onChange={(event) => setCustomerForm({ ...customerForm, email: event.target.value })}
                required
              />
            </label>
            {pendingCartItem && !user && (
              <p className="as-cart-signin-note">
                <span className="as-google-icon" aria-hidden="true">G</span>
                Next, sign in with Google and we'll add this to your cart.
              </p>
            )}
            <PrivacyNote>We use these details to process and deliver your order.</PrivacyNote>
            {cartSignInError && <p className="as-google-error" role="alert">{cartSignInError}</p>}
            <div className="as-customer-modal-actions">
              <button type="button" onClick={cancelCustomerDetails}>Cancel</button>
              <button type="submit" disabled={cartSigningIn}>
                {cartSigningIn ? "Signing in…" : pendingCartItem ? "Continue to cart" : "Save details"}
              </button>
            </div>
          </form>
        </div>
      )}

      {placedOrderId && (
        <div className="as-customer-modal-overlay" onClick={() => setPlacedOrderId(null)}>
          <div
            className="as-customer-modal ap-placed"
            onClick={(event) => event.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="ap-placed-title"
          >
            <p className="as-eyebrow">Thank you!</p>
            <h2 id="ap-placed-title">Your order is placed</h2>
            <p>Keep this order ID to track your gift any time. You'll also find it under My Orders in your profile.</p>
            <div className="ap-placed-id">{placedOrderId}</div>
            <div className="as-customer-modal-actions">
              <button type="button" onClick={() => setPlacedOrderId(null)}>Close</button>
              <button type="button" onClick={() => openTracking(placedOrderId)}>Track order</button>
            </div>
          </div>
        </div>
      )}

      <ChatWidget
        open={chatOpen}
        onOpen={() => setChatOpen(true)}
        onClose={() => setChatOpen(false)}
        messages={chatMessages}
        input={chatInput}
        onInputChange={setChatInput}
        onSend={sendMessage}
        onQuickReply={(text) => sendMessage(text)}
      />

      <AdminPanel
        open={adminOpen}
        onClose={closeAdmin}
        unlocked={Boolean(adminUser)}
        email={adminEmail}
        onEmailChange={setAdminEmail}
        password={adminPw}
        onPasswordChange={setAdminPw}
        onCheckPassword={checkAdminCredentials}
        onGoogleSignIn={checkAdminGoogle}
        googleBusy={adminGoogleBusy}
        googleLinked={adminGoogleLinked}
        onLinkGoogle={linkAdminGoogle}
        error={adminError}
        message={adminMessage}
        inquiries={inquiries}
        orders={orders}
        onClearOrders={clearAdminRecords}
        tracking={tracking}
        onUpdateStatus={updateOrderStatus}
        products={storeProducts}
        onAddProduct={addStoreProduct}
        onDeleteProduct={deleteStoreProduct}
        galleryPhotos={galleryPhotos}
        onAddGalleryPhotos={addGalleryPhotos}
        onDeleteGalleryPhoto={deleteGalleryPhoto}
        onSendAnnouncement={sendAnnouncement}
        photoUploadEnabled={photoUploadEnabled}
        focus={adminFocus}
        onFocusHandled={() => setAdminFocus(null)}
        onGetPushStatus={getPushDiagnostics}
        onAllowNotifications={allowNotifications}
        onTestNotification={sendAdminTestNotification}
        onSignOut={async () => {
          await unlinkDeviceToken(auth.currentUser?.uid);
          await signOut(auth);
        }}
      />
    </div>
  );
}
