import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { galleryCategoryNames } from "../pages/Gallery";
import { BellIcon, CartIcon, ChatIcon, GiftIcon, HomeIcon, ImageIcon } from "./Icons";
import { AdminOrders, AdminOverview, AdminProducts, EMPTY_PRODUCT } from "./AdminPages";

const PAGE_ICONS = { overview: HomeIcon, orders: CartIcon, products: GiftIcon, gallery: ImageIcon, enquiries: ChatIcon, notifications: BellIcon };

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
  // The order or enquiry opened from a notification or the overview: { id, at }.
  const [highlighted, setHighlighted] = useState(null);
  // Set by overview shortcuts: the order status to show.
  const [orderFilter, setOrderFilter] = useState("");
  const [productForm, setProductForm] = useState(EMPTY_PRODUCT);

  function scrollToRecord(type, id) {
    return setTimeout(() => document.getElementById(`admin-${type}-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" }), 150);
  }

  // `target` is an order status for the orders page, or the id of a form on the products page.
  function openPage(id, target = "") {
    setHighlighted(null);
    setOrderFilter(target);
    setPage(id);
    document.querySelector(".as-admin-screen")?.scrollTo({ top: 0, behavior: "instant" });
    if (id === "products" && target) setTimeout(() => document.getElementById(target)?.scrollIntoView({ behavior: "smooth", block: "start" }), 150);
  }

  function openRecord(type, id) {
    setPage(type === "order" ? "orders" : "enquiries");
    setHighlighted({ id, at: Date.now() });
    scrollToRecord(type, id);
  }

  // A tapped notification: show that order or booking (only once the admin is verified).
  useEffect(() => {
    if (!focus || !unlocked) return undefined;
    setPage(focus.type === "order" ? "orders" : "enquiries");
    setHighlighted({ id: focus.id, at: focus.at });
    const timer = setTimeout(() => {
      document.getElementById(`admin-${focus.type}-${focus.id}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
      onFocusHandled?.();
    }, 150);
    return () => clearTimeout(timer);
  }, [focus, unlocked]);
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
              onSelect={(id) => openPage(id)}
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
                <AdminOverview orders={orders} inquiries={inquiries} tracking={tracking} onOpen={openPage} onOpenRecord={openRecord} showNotifications={Boolean(onGetPushStatus)} />
              )}

              {page === "orders" && (
                <AdminOrders orders={orders} tracking={tracking} initialFilter={orderFilter} highlighted={highlighted} onUpdateStatus={onUpdateStatus} onClear={onClearOrders} />
              )}

              {page === "products" && (
                <AdminProducts products={products} form={productForm} onFormChange={setProductForm} onAdd={onAddProduct} onDelete={onDeleteProduct} onSendOffer={onSendAnnouncement} />
              )}

              {page === "gallery" && (
                <GalleryManager photos={galleryPhotos} onAdd={onAddGalleryPhotos} onDelete={onDeleteGalleryPhoto} cloudUploads={photoUploadEnabled} />
              )}

              {page === "enquiries" && (
                <>
                  {inquiries.length === 0 && <div className="as-admin-empty">No enquiries yet.</div>}
                  {inquiries.map((inquiry) => (
                    <article key={inquiry.id} id={`admin-enquiry-${inquiry.id}`} className={`as-admin-record${highlighted?.id === inquiry.id ? " is-highlighted" : ""}`}>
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
