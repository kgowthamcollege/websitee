import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { currency } from "../data/constants";
import { galleryCategoryNames } from "../pages/Gallery";
import { BellIcon, CartIcon, ChatIcon, GiftIcon, HomeIcon, ImageIcon, RupeeIcon } from "./Icons";

const PAGE_ICONS = { overview: HomeIcon, orders: CartIcon, products: GiftIcon, gallery: ImageIcon, enquiries: ChatIcon, notifications: BellIcon };

// A number that counts up to its value, and on to the new one when it changes.
function CountUp({ value, format = String }) {
  const [shown, setShown] = useState(0);
  const shownRef = useRef(0);
  useEffect(() => {
    const show = (n) => {
      shownRef.current = n;
      setShown(n);
    };
    const from = shownRef.current;
    if (from === value || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      show(value);
      return undefined;
    }
    const start = performance.now();
    let frame;
    const tick = (now) => {
      const t = Math.min(1, Math.max(0, (now - start) / 900));
      show(t === 1 ? value : Math.round(from + (value - from) * (1 - (1 - t) ** 3)));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return format(shown);
}

// The page menu, with a highlight that slides to the chosen page.
function AdminNav({ items, page, onSelect }) {
  const navRef = useRef(null);
  const [marker, setMarker] = useState(null);

  useLayoutEffect(() => {
    const nav = navRef.current;
    const place = () => {
      const button = nav.querySelector(".active");
      if (button) setMarker({ width: button.offsetWidth, height: button.offsetHeight, transform: `translate(${button.offsetLeft}px, ${button.offsetTop}px)` });
    };
    place();
    // Again when the menu or a button changes size (rotation, fonts loading, a longer count).
    const observer = new ResizeObserver(place);
    [nav, ...nav.querySelectorAll("button")].forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, [page, items.length]);

  // On phones the menu scrolls sideways: keep the chosen page in view.
  useEffect(() => {
    const nav = navRef.current;
    const button = nav.querySelector(".active");
    if (button) nav.scrollTo({ left: button.offsetLeft - (nav.clientWidth - button.offsetWidth) / 2, behavior: "smooth" });
  }, [page]);

  return (
    <nav className="as-admin-nav" aria-label="Admin pages" ref={navRef}>
      {marker && <span className="as-admin-nav-marker" style={marker} aria-hidden="true" />}
      {items.map(([id, label, count]) => {
        const Icon = PAGE_ICONS[id];
        return (
          <button key={id} className={page === id ? "active" : ""} aria-current={page === id ? "page" : undefined} onClick={() => onSelect(id)}>
            <Icon size={18} />
            <span>{label}</span>
            {/* The key replays the pop when a new order or enquiry arrives. */}
            {count !== undefined && <span key={count} className="as-admin-count">{count}</span>}
          </button>
        );
      })}
    </nav>
  );
}

// Admin: send an offer or announcement as a notification to everyone who allowed notifications.
const OFFER_LINKS = [
  ["shop", "Shop page"],
  ["home", "Home page"],
  ["categories", "Categories"],
  ["gallery", "Photo gallery"],
  ["contact", "Contact page"],
];

function OfferSender({ onSend }) {
  const empty = { title: "", body: "", route: "shop" };
  const [form, setForm] = useState(empty);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");

  async function submit(event) {
    event.preventDefault();
    if (!form.title.trim() || !form.body.trim()) {
      setNote("Add a title and a message.");
      return;
    }
    if (!window.confirm(`Send "${form.title.trim()}" to everyone who allowed notifications?`)) return;
    setBusy(true);
    setNote("Sending…");
    try {
      await onSend(form);
      setForm(empty);
      setNote("Sent. Customers who allowed notifications will get it in a few seconds.");
    } catch (error) {
      setNote(`Could not send: ${error.message}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="as-admin-product-form as-admin-offer-form" onSubmit={submit}>
      <h2>Send an offer to customers</h2>
      <p className="as-admin-record-meta">
        Goes as a notification to every phone and browser that allowed notifications. New products you add below are announced automatically.
      </p>
      <label>Title ({80 - form.title.length} left)
        <input type="text" maxLength={80} placeholder="e.g. Pongal offer: 20% off photo mugs" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
      </label>
      <label>Message ({200 - form.body.length} left)
        <textarea maxLength={200} rows={3} placeholder="e.g. Order before 15 Jan and get free gift wrapping." value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} />
      </label>
      <label>Opens when tapped
        <select value={form.route} onChange={(e) => setForm({ ...form, route: e.target.value })}>
          {OFFER_LINKS.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select>
      </label>
      {(form.title || form.body) && (
        <div className="as-admin-offer-preview" aria-label="Preview">
          <span>🔔</span>
          <div><strong>{form.title || "Title"}</strong><small>{form.body || "Message"}</small></div>
        </div>
      )}
      <button type="submit" disabled={busy}>{busy ? "Sending…" : "Send notification"}</button>
      {note && <div className="as-admin-record-meta">{note}</div>}
    </form>
  );
}

// Admin "Gallery" page: upload event photos (many at once) and remove them.
function GalleryManager({ photos, onAdd, onDelete, cloudUploads }) {
  const empty = { category: "Wedding", title: "", files: [] };
  const [form, setForm] = useState(empty);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [inputKey, setInputKey] = useState(0);
  const [filter, setFilter] = useState("All");
  const [previews, setPreviews] = useState([]);

  const categories = galleryCategoryNames(photos);
  const usedCategories = categories.filter((c) => photos.some((p) => p.category.toLowerCase() === c.toLowerCase()));
  const shown = filter === "All" ? photos : photos.filter((p) => p.category.toLowerCase() === filter.toLowerCase());

  // Thumbnails of the chosen files, freed when the selection changes.
  useEffect(() => {
    const urls = form.files.map((file) => URL.createObjectURL(file));
    setPreviews(urls);
    return () => urls.forEach((url) => URL.revokeObjectURL(url));
  }, [form.files]);

  async function submit(event) {
    event.preventDefault();
    if (!form.category.trim()) {
      setNote("Choose or type an event type, e.g. Wedding.");
      return;
    }
    if (!form.files.length) {
      setNote("Choose at least one photo.");
      return;
    }
    setBusy(true);
    const total = form.files.length;
    try {
      await onAdd(form, (done) => setNote(done < total ? `Uploading photo ${done + 1} of ${total}…` : "Saving…"));
      setNote(`${total} photo${total === 1 ? "" : "s"} added to ${form.category.trim()} — now live in the gallery.`);
      setForm({ ...empty, category: form.category });
      setInputKey((k) => k + 1);
    } catch (error) {
      setNote(`Upload stopped: ${error.message} Photos before this one were saved.`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <form className="as-admin-product-form as-admin-gallery-form" onSubmit={submit}>
        <label>Event type
          <input
            type="text"
            list="as-gallery-categories"
            placeholder="e.g. Wedding"
            maxLength={60}
            value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value })}
          />
          <datalist id="as-gallery-categories">
            {categories.map((c) => <option key={c} value={c} />)}
          </datalist>
        </label>
        <div className="as-admin-chip-row" aria-label="Quick pick event type">
          {categories.slice(0, 8).map((c) => (
            <button type="button" key={c} className={form.category === c ? "active" : ""} onClick={() => setForm({ ...form, category: c })}>{c}</button>
          ))}
        </div>
        <label>Event name (optional)
          <input type="text" maxLength={120} placeholder="e.g. Priya & Karthik" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
        </label>
        <label>Photos (you can choose many)
          <input key={inputKey} type="file" accept="image/*" multiple onChange={(e) => setForm({ ...form, files: Array.from(e.target.files || []) })} />
        </label>
        {previews.length > 0 && (
          <div className="as-admin-gallery-previews">
            {previews.map((url, i) => <img key={url} src={url} alt={`Selected photo ${i + 1}`} />)}
          </div>
        )}
        <button type="submit" disabled={busy}>{busy ? "Uploading…" : `Add ${form.files.length || ""} photo${form.files.length === 1 ? "" : "s"} to gallery`}</button>
        {note && <div className="as-admin-record-meta">{note}</div>}
        {!cloudUploads && (
          <div className="as-admin-record-meta">
            Photos are resized to fit (up to 1600px). For full-size photos and faster loading, set up Cloudinary uploads.
          </div>
        )}
      </form>

      {photos.length === 0 ? (
        <div className="as-admin-empty">No gallery photos yet. Upload some above and they appear on the Photo Gallery page.</div>
      ) : (
        <>
          <div className="as-admin-chip-row as-admin-gallery-filter" aria-label="Show photos for">
            {["All", ...usedCategories].map((c) => (
              <button type="button" key={c} className={filter === c ? "active" : ""} onClick={() => setFilter(c)}>
                {c} ({c === "All" ? photos.length : photos.filter((p) => p.category.toLowerCase() === c.toLowerCase()).length})
              </button>
            ))}
          </div>
          <div className="as-admin-gallery-grid">
            {shown.map((photo) => (
              <figure key={photo.id} className="as-admin-gallery-item">
                <img src={photo.image} alt={photo.title || photo.category} loading="lazy" />
                <figcaption>
                  <strong>{photo.category}</strong>
                  {photo.title && <span>{photo.title}</span>}
                </figcaption>
                <button type="button" onClick={() => onDelete(photo)}>Remove</button>
              </figure>
            ))}
          </div>
        </>
      )}
    </>
  );
}
import { ORDER_STATUSES, statusLabel, trackingUrl } from "../data/tracking";

// wa.me needs the number with its country code; Indian numbers are usually entered without one.
// Admin: notification health for this phone or browser, plus a real test notification.
const PERMISSION_TEXT = {
  granted: ["ok", "Allowed"],
  denied: ["bad", "Blocked — allow notifications for Amman Admin in Android Settings → Apps → Notifications"],
  default: ["warn", "Not asked yet"],
  unsupported: ["bad", "Not supported in this browser"],
};
const CHANNEL_TEXT = {
  high: ["ok", "Orders, bookings & offers — high importance (pop-up and sound)"],
  low: ["bad", "Turned down — in Android Settings → Notifications, set “Orders, bookings & offers” to Alert / Pop on screen"],
  missing: ["warn", "Not created yet — allow notifications first"],
  unknown: ["warn", "Could not read"],
  "not-applicable": ["ok", "Not needed in a browser"],
};
const TEST_ERRORS = {
  "admin-claim-missing": "The admin account is missing its admin claim on the server. Run the set-admin script again.",
  "no-registered-devices": "No device is registered for the admin account yet. Allow notifications on this phone, wait a few seconds and press Refresh.",
  "messaging/third-party-auth-error": "Firebase could not deliver to this browser (web push credentials).",
  "messaging/mismatched-credential": "The device token belongs to a different Firebase project.",
};

function NotificationSettings({ onGetStatus, onAllow, onTest }) {
  const [status, setStatus] = useState(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);

  async function refresh() {
    try {
      setStatus(await onGetStatus());
    } catch (error) {
      setStatus({ error: error.message });
    }
  }
  useEffect(() => {
    refresh();
    // The token arrives a moment after registering, so look again shortly.
    const timer = setTimeout(refresh, 2500);
    return () => clearTimeout(timer);
  }, []);

  async function allow() {
    await onAllow();
    setTimeout(refresh, 2500);
  }

  async function test() {
    setBusy(true);
    setResult(null);
    try {
      const data = await onTest();
      if (data.successCount > 0) {
        setResult({ tone: "ok", text: `Sent to ${data.successCount} of ${data.deviceCount} device${data.deviceCount === 1 ? "" : "s"}. It should pop up on this phone within a few seconds.${data.removedTokens ? ` ${data.removedTokens} expired device${data.removedTokens === 1 ? " was" : "s were"} removed.` : ""}` });
      } else {
        const code = data.errors?.[0] || "unknown";
        setResult({ tone: "bad", text: TEST_ERRORS[code] || `Firebase did not deliver it (${code}).${data.removedTokens ? " The expired device was removed; reopen the app to register again." : ""}` });
      }
    } catch (error) {
      const code = error.code || "";
      setResult({
        tone: "bad",
        text: code === "not-configured"
          ? error.message
          : code === "functions/not-found" || code === "functions/internal" || code === "functions/unavailable"
          ? "The notification server is not reachable. Add FIREBASE_SERVICE_ACCOUNT in Vercel and redeploy (or deploy the Cloud Functions)."
          : code === "functions/permission-denied" || code === "functions/unauthenticated"
            ? "Only the verified admin account can send a test. Sign out and sign in again."
            : `Could not send the test: ${error.message}`,
      });
    } finally {
      setBusy(false);
      refresh();
    }
  }

  const rows = status && !status.error ? [
    ["Device", ["ok", status.platform]],
    ["Notification permission", PERMISSION_TEXT[status.permission] || ["warn", status.permission]],
    ["FCM registration", status.registered ? ["ok", `Registered (token ${status.tokenPreview})`] : status.registrationError ? ["bad", `Failed: ${status.registrationError}`] : ["warn", "Not registered yet"]],
    ...(status.adminApp ? [["Booking & order alerts on this phone", status.adminDevice === "saved" ? ["ok", "On — this phone gets every new booking and order"] : status.adminDevice ? ["bad", `Could not register: ${status.adminDevice.replace(/^failed: /, "")}`] : ["warn", "Not registered yet — tap Allow notifications"]]] : []),
    ["Full details in alerts (signed in)", status.savedFor && status.savedFor !== "guest" ? ["ok", "Saved to the admin account"] : status.saveError ? ["bad", `Could not save: ${status.saveError}`] : status.savedFor === "guest" ? ["warn", "Saved as a visitor only — sign in as admin"] : ["warn", "Not saved yet"]],
    ["Notification channel", CHANNEL_TEXT[status.channel] || ["warn", status.channel]],
  ] : [];

  return (
    <div className="as-admin-notify">
      <p className="as-admin-notify-intro">Order, booking, payment and cancellation alerts are sent to every phone or browser where this admin account allowed notifications.</p>
      {status?.error && <div className="as-admin-error">Could not read the notification status: {status.error}</div>}
      <dl className="as-admin-notify-list">
        {rows.map(([label, [tone, text]]) => (
          <div key={label} className={`as-admin-notify-row is-${tone}`}>
            <dt>{label}</dt>
            <dd>{text}</dd>
          </div>
        ))}
      </dl>
      <div className="as-admin-notify-actions">
        {status && status.permission !== "granted" && status.permission !== "unsupported" && (
          <button type="button" className="as-admin-notify-primary" onClick={allow}>Allow notifications</button>
        )}
        <button type="button" className="as-admin-notify-primary" onClick={test} disabled={busy}>{busy ? "Sending…" : "Send test notification"}</button>
        <button type="button" onClick={refresh}>Refresh</button>
      </div>
      {result && <div className={`as-admin-notify-result is-${result.tone}`} role="status">{result.text}</div>}
    </div>
  );
}

function whatsappNumber(phone) {
  const digits = (phone || "").replace(/\D/g, "");
  return digits.length === 10 ? `91${digits}` : digits;
}

function OrderStatusEditor({ order, tracking, onSave }) {
  const [status, setStatus] = useState(tracking?.status || "placed");
  const [note, setNote] = useState(tracking?.note || "");
  const [saveNote, setSaveNote] = useState("");

  // Keep the form in step when the status changes from another device.
  useEffect(() => {
    setStatus(tracking?.status || "placed");
    setNote(tracking?.note || "");
  }, [tracking?.status, tracking?.note]);

  async function save() {
    setSaveNote("Saving…");
    try {
      await onSave(order, status, note);
      setSaveNote("Saved — the customer sees this on their tracking page.");
    } catch (error) {
      setSaveNote(`Could not save: ${error.message}`);
    }
  }

  const phone = whatsappNumber(order.customer?.phone);
  const customerMessage = `Hi${order.customer?.name ? ` ${order.customer.name}` : ""}! Your Amman Studios order is now: ${statusLabel(status)}.${note.trim() ? ` ${note.trim()}` : ""}\nTrack it here: ${trackingUrl(order.id)}`;

  return (
    <div className="as-admin-status">
      <label>
        Status
        <select value={status} onChange={(e) => setStatus(e.target.value)}>
          {ORDER_STATUSES.map((s) => <option key={s} value={s}>{statusLabel(s)}</option>)}
        </select>
      </label>
      <label>
        Note for the customer
        <input type="text" value={note} maxLength={300} placeholder="e.g. Shipped via DTDC, AWB 1234567890" onChange={(e) => setNote(e.target.value)} />
      </label>
      <div className="as-admin-status-actions">
        <button type="button" onClick={save}>Update status</button>
        {phone && (
          <a href={`https://wa.me/${phone}?text=${encodeURIComponent(customerMessage)}`} target="_blank" rel="noreferrer">Tell customer on WhatsApp</a>
        )}
        <a href={trackingUrl(order.id)} target="_blank" rel="noreferrer">Open tracking page</a>
      </div>
      {saveNote && <div className="as-admin-record-meta">{saveNote}</div>}
    </div>
  );
}

// Cloudinary serves variants of an uploaded photo when options are added after
// "/upload/": a small thumbnail, or "fl_attachment" for the full-size download.
function photoVariant(url, options) {
  return url.replace("/upload/", `/upload/${options}/`);
}

export default function AdminPanel({
  open,
  onClose,
  unlocked,
  email,
  onEmailChange,
  password,
  onPasswordChange,
  onCheckPassword,
  onGoogleSignIn,
  googleBusy = false,
  googleLinked = false,
  onLinkGoogle,
  error,
  message,
  inquiries,
  orders,
  onClearOrders,
  tracking = {},
  onUpdateStatus,
  products,
  onAddProduct,
  onDeleteProduct,
  galleryPhotos = [],
  onAddGalleryPhotos,
  onDeleteGalleryPhoto,
  onSendAnnouncement,
  photoUploadEnabled = false,
  onSignOut,
  focus = null,
  onFocusHandled,
  onGetPushStatus,
  onAllowNotifications,
  onTestNotification,
}) {
  const [page, setPage] = useState("overview");
  const [highlighted, setHighlighted] = useState("");

  // A tapped notification: show that order or booking (only once the admin is verified).
  useEffect(() => {
    if (!focus || !unlocked) return undefined;
    setPage(focus.type === "order" ? "orders" : "enquiries");
    setHighlighted(focus.id);
    const timer = setTimeout(() => {
      document.getElementById(`admin-${focus.type}-${focus.id}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
      onFocusHandled?.();
    }, 150);
    return () => clearTimeout(timer);
  }, [focus, unlocked]);
  const emptyProduct = { name: "", price: "", cat: "", file: null };
  const [productForm, setProductForm] = useState(emptyProduct);
  const [productBusy, setProductBusy] = useState(false);
  const [productNote, setProductNote] = useState("");
  const [fileInputKey, setFileInputKey] = useState(0);

  async function submitProduct(event) {
    event.preventDefault();
    if (!productForm.name.trim() || !(Number(productForm.price) > 0)) {
      setProductNote("Enter a product name and a price above zero.");
      return;
    }
    setProductBusy(true);
    setProductNote("Adding product…");
    try {
      await onAddProduct(productForm);
      setProductForm(emptyProduct);
      setFileInputKey((k) => k + 1);
      setProductNote("Product added — it is now live in the store.");
    } catch (error) {
      setProductNote(`Could not add the product: ${error.message}`);
    } finally {
      setProductBusy(false);
    }
  }

  if (!open) return null;

  return (
    <div className="as-admin-screen">
      {!unlocked ? (
        <div className={`as-admin-login-box${error ? " is-error" : ""}`}>
          {onClose && <button className="as-admin-back" onClick={onClose}>Back to store</button>}
          <h3>Admin Access</h3>
          <p>Sign in with your authorized admin account.</p>
          {onGoogleSignIn && (
            <>
              <button type="button" className="as-admin-google" onClick={onGoogleSignIn} disabled={googleBusy}>
                <span className="as-google-icon" aria-hidden="true">G</span>
                {googleBusy ? "Signing in…" : "Continue with Google"}
              </button>
              <div className="as-admin-or"><span>or use email</span></div>
            </>
          )}
          <input
            type="email"
            placeholder="Admin email"
            autoComplete="username"
            value={email}
            onChange={(e) => onEmailChange(e.target.value)}
          />
          <input
            type="password"
            placeholder="Password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => onPasswordChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") onCheckPassword();
            }}
          />
          <button onClick={onCheckPassword}>Unlock</button>
          {error && <div className="as-admin-error">{message}</div>}
        </div>
      ) : (
        <div className="as-admin-workspace">
          <header className="as-admin-topbar">
            <div className="as-admin-brand">Amman <span>Studios</span><small>Admin</small></div>
            <div className="as-admin-top-actions">
              {onLinkGoogle && !googleLinked && (
                <button onClick={onLinkGoogle} title="Let this admin account also sign in with Google">Link Google<span className="as-admin-wide"> sign-in</span></button>
              )}
              {onClose && <button onClick={onClose} aria-label="Back to store"><span className="as-admin-wide">Back to </span><span className="as-admin-store">store</span></button>}
              <button onClick={onSignOut}>Sign out</button>
            </div>
          </header>
          <div className="as-admin-layout">
            <AdminNav
              page={page}
              onSelect={(id) => { setPage(id); document.querySelector(".as-admin-screen")?.scrollTo({ top: 0, behavior: "instant" }); }}
              items={[
                ["overview", "Overview"],
                ["orders", "Orders", orders.length],
                ["products", "Products", products.length],
                ["gallery", "Gallery", galleryPhotos.length],
                ["enquiries", "Enquiries", inquiries.length],
                ...(onGetPushStatus ? [["notifications", "Notifications"]] : []),
              ]}
            />
            <main className="as-admin-content">
              {/* A new key per page replays the entrance animation. */}
              <div className="as-admin-page" key={page}>
              <div className="as-admin-page-heading">
                <p className="as-eyebrow">Store management</p>
                <h1>{{ overview: "Overview", orders: "Orders", products: "Products", gallery: "Photo gallery", enquiries: "Enquiries", notifications: "Notification settings" }[page]}</h1>
              </div>

              {page === "overview" && (
                <>
                  <div className="as-admin-stats">
                    <div className="as-admin-stat"><i><CartIcon size={20} /></i><div className="as-num"><CountUp value={orders.length} /></div><div className="as-lbl">Orders</div></div>
                    <div className="as-admin-stat"><i><RupeeIcon size={20} /></i><div className="as-num"><CountUp value={orders.reduce((total, order) => total + (order.total || 0), 0)} format={currency} /></div><div className="as-lbl">Total revenue</div></div>
                    <div className="as-admin-stat"><i><ChatIcon size={20} /></i><div className="as-num"><CountUp value={inquiries.length} /></div><div className="as-lbl">Enquiries</div></div>
                  </div>
                  <div className="as-admin-overview-links">
                    <button onClick={() => setPage("orders")}><strong>Recent orders</strong><span>View and review customer orders</span><b>{orders.length} total →</b></button>
                    <button onClick={() => setPage("enquiries")}><strong>Customer enquiries</strong><span>Review contact and custom-order requests</span><b>{inquiries.length} total →</b></button>
                    <button onClick={() => setPage("products")}><strong>Offers &amp; notifications</strong><span>Send an offer to everyone who allowed notifications</span><b>Send offer →</b></button>
                    {onGetPushStatus && <button onClick={() => setPage("notifications")}><strong>Notification settings</strong><span>Check this phone and send a test alert</span><b>Open →</b></button>}
                    <button onClick={() => setPage("gallery")}><strong>Photo gallery</strong><span>Upload wedding, reception and birthday photos</span><b>{galleryPhotos.length} photos →</b></button>
                  </div>
                </>
              )}

              {page === "orders" && (
                <>
                  {orders.length === 0 && <div className="as-admin-empty">No orders yet.</div>}
                  {orders.map((order) => (
                    <article key={order.id} id={`admin-order-${order.id}`} className={`as-admin-record${highlighted === order.id ? " is-highlighted" : ""}`}>
                      <div className="as-admin-record-top">
                        <strong>{order.customer?.name || order.method}</strong>
                        <span className="as-admin-record-right">
                          <span key={tracking[order.id]?.status || "placed"} className={`ap-status ap-status-${tracking[order.id]?.status || "placed"}`}>{statusLabel(tracking[order.id]?.status || "placed")}</span>
                          <strong>{currency(order.total || 0)}</strong>
                        </span>
                      </div>
                      <div className="as-admin-record-detail"><strong>Order ID:</strong> {order.id}</div>
                      {tracking[order.id]?.status === "cancelled" && tracking[order.id]?.cancelledBy === "customer" && (
                        <div className="as-admin-record-detail"><strong>Cancelled by the customer</strong> from their profile.</div>
                      )}
                      {order.customer?.phone && <div className="as-admin-record-detail"><strong>Phone:</strong> {order.customer.phone}</div>}
                      {order.customer?.email && <div className="as-admin-record-detail"><strong>Email:</strong> <a href={`mailto:${order.customer.email}`}>{order.customer.email}</a></div>}
                      {order.customer?.address && <div className="as-admin-record-detail"><strong>Delivery address:</strong> {order.customer.address}</div>}
                      {/^https:\/\/www\.google\.com\/maps\?q=/.test(order.customer?.location || "") && <div className="as-admin-record-detail"><strong>Location:</strong> <a href={order.customer.location} target="_blank" rel="noreferrer">Open in Google Maps</a></div>}
                      <div className="as-admin-record-detail"><strong>Items:</strong> {(order.items || []).map((item) => `${item.name} × ${item.qty}`).join(", ")}</div>
                      {order.occasion && <div className="as-admin-record-detail"><strong>Occasion:</strong> {order.occasion}</div>}
                      {order.notes && <div className="as-admin-record-detail"><strong>Notes:</strong> {order.notes}</div>}
                      {order.photoUrls?.length > 0 && (
                        <div className="as-admin-record-detail">
                          <strong>Photos ({order.photoUrls.length}):</strong>
                          <div className="as-admin-photos">
                            {order.photoUrls.map((url, i) => (
                              <div key={url} className="as-admin-photo">
                                <a href={url} target="_blank" rel="noreferrer" title="Open full size">
                                  <img src={photoVariant(url, "c_fill,w_240,h_240")} alt={`Customer photo ${i + 1}`} loading="lazy" />
                                </a>
                                <a className="as-admin-photo-download" href={photoVariant(url, "fl_attachment")}>Download</a>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                      <div className="as-admin-record-meta">{order.method} · {new Date(order.ts).toLocaleString("en-IN")}</div>
                      <OrderStatusEditor order={order} tracking={tracking[order.id]} onSave={onUpdateStatus} />
                    </article>
                  ))}
                  <button className="as-admin-clear" onClick={onClearOrders}>Clear all orders and enquiries</button>
                </>
              )}

              {page === "products" && (
                <>
                  {onSendAnnouncement && <OfferSender onSend={onSendAnnouncement} />}
                  <h2 className="as-admin-subheading">Add a product</h2>
                  <form className="as-admin-product-form" onSubmit={submitProduct}>
                    <label>Product name
                      <input type="text" value={productForm.name} onChange={(e) => setProductForm({ ...productForm, name: e.target.value })} />
                    </label>
                    <label>Price (₹)
                      <input type="number" min="1" step="1" value={productForm.price} onChange={(e) => setProductForm({ ...productForm, price: e.target.value })} />
                    </label>
                    <label>Category (optional)
                      <input type="text" placeholder="e.g. Drinkware" value={productForm.cat} onChange={(e) => setProductForm({ ...productForm, cat: e.target.value })} />
                    </label>
                    <label>Product image
                      <input key={fileInputKey} type="file" accept="image/*" onChange={(e) => setProductForm({ ...productForm, file: e.target.files[0] || null })} />
                    </label>
                    {productForm.file && <img className="as-admin-product-preview" src={URL.createObjectURL(productForm.file)} alt="Selected product" />}
                    <button type="submit" disabled={productBusy}>{productBusy ? "Adding…" : "Add to store"}</button>
                    {productNote && <div className="as-admin-record-meta">{productNote}</div>}
                  </form>

                  {products.length === 0 && <div className="as-admin-empty">No products added from here yet. The built-in products always show in the store.</div>}
                  {products.map((product) => (
                    <div key={product.id} className="as-admin-product-row">
                      {product.image ? <img src={product.image} alt="" loading="lazy" /> : <span className="as-admin-product-noimg" />}
                      <div><strong>{product.name}</strong><small>{product.cat} · {currency(product.price)}</small></div>
                      <button onClick={() => onDeleteProduct(product)}>Remove</button>
                    </div>
                  ))}
                </>
              )}

              {page === "gallery" && (
                <GalleryManager photos={galleryPhotos} onAdd={onAddGalleryPhotos} onDelete={onDeleteGalleryPhoto} cloudUploads={photoUploadEnabled} />
              )}

              {page === "enquiries" && (
                <>
                  {inquiries.length === 0 && <div className="as-admin-empty">No enquiries yet.</div>}
                  {inquiries.map((inquiry) => (
                    <article key={inquiry.id} id={`admin-enquiry-${inquiry.id}`} className={`as-admin-record${highlighted === inquiry.id ? " is-highlighted" : ""}`}>
                      <div className="as-admin-record-top">
                        <strong>{inquiry.name}</strong>
                        <span className="as-admin-record-right">
                          {inquiry.status === "cancelled" && <span className="ap-status ap-status-cancelled">Cancelled</span>}
                          <a href={`tel:${inquiry.phone}`}>{inquiry.phone}</a>
                        </span>
                      </div>
                      <div className="as-admin-record-detail">{inquiry.type}{inquiry.product ? ` · ${inquiry.product}` : ""}</div>
                      {inquiry.email && <div className="as-admin-record-detail"><strong>Email:</strong> <a href={`mailto:${inquiry.email}`}>{inquiry.email}</a></div>}
                      {inquiry.bookingDate && <div className="as-admin-record-detail"><strong>Preferred date:</strong> {inquiry.bookingDate}</div>}
                      {inquiry.location && <div className="as-admin-record-detail"><strong>Location:</strong> {inquiry.location}</div>}
                      {inquiry.eventDetails && <div className="as-admin-record-detail"><strong>Details:</strong> {inquiry.eventDetails}</div>}
                      <div className="as-admin-record-meta">
                        {new Date(inquiry.ts).toLocaleString("en-IN")}
                        {inquiry.status === "cancelled" && inquiry.cancelledTs ? ` · cancelled by customer ${new Date(inquiry.cancelledTs).toLocaleString("en-IN")}` : ""}
                      </div>
                    </article>
                  ))}
                </>
              )}

              {page === "notifications" && onGetPushStatus && (
                <NotificationSettings onGetStatus={onGetPushStatus} onAllow={onAllowNotifications} onTest={onTestNotification} />
              )}

              {message && <div className="as-admin-error">{message}</div>}
              </div>
            </main>
          </div>
        </div>
      )}
    </div>
  );
}
