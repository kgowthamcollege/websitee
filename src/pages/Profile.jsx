import React, { useEffect, useState } from "react";
import { arrayUnion, collection, doc, getDoc, getDocs, query, updateDoc, where } from "firebase/firestore";
import { db } from "../firebase";
import { notifyAdminDevices } from "../data/pushNotifications";
import { WHATSAPP_NUMBER, currency } from "../data/constants";
import { statusLabel } from "../data/tracking";
import { ArrowRightIcon, ChevronLeftIcon, PhoneIcon, MapPinIcon } from "../components/Icons";

// Customers may cancel an order themselves only before the studio confirms it
// (firestore.rules enforces the same).
const CANCELLABLE_ORDER_STATUSES = ["placed"];

function formatTime(ts) {
  return ts ? new Date(ts).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" }) : "";
}

function formatDate(isoDate) {
  if (!isoDate) return "";
  return new Date(`${isoDate}T00:00:00`).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
}

function todayIso() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

function isPhotoOrder(order) {
  return /photo/i.test(order.method || "");
}

// A booking is done once its date has passed; it is history from then on.
function bookingState(booking) {
  if (booking.status === "cancelled") return "cancelled";
  if (booking.bookingDate && booking.bookingDate < todayIso()) return "done";
  return "active";
}

function orderState(order) {
  if (order.status === "cancelled") return "cancelled";
  if (order.status === "delivered") return "done";
  return "active";
}

async function loadOrders(uid) {
  const snapshot = await getDocs(query(collection(db, "orders"), where("uid", "==", uid)));
  const orders = await Promise.all(
    snapshot.docs.map(async (record) => {
      const order = { id: record.id, ...record.data() };
      try {
        const trackingSnap = await getDoc(doc(db, "tracking", record.id));
        order.tracking = trackingSnap.exists() ? trackingSnap.data() : null;
      } catch {
        order.tracking = null;
      }
      order.status = order.tracking?.status || "placed";
      return order;
    })
  );
  return orders.sort((a, b) => b.ts - a.ts);
}

async function loadBookings(uid) {
  const snapshot = await getDocs(query(collection(db, "inquiries"), where("uid", "==", uid)));
  return snapshot.docs.map((record) => ({ id: record.id, ...record.data() })).sort((a, b) => b.ts - a.ts);
}

function whatsappLink(text) {
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(`Hi Amman Studios! ${text}`)}`;
}

function OrderCard({ order, busy, onCancel, onTrack }) {
  const canCancel = order.tracking && CANCELLABLE_ORDER_STATUSES.includes(order.status);
  const state = orderState(order);
  return (
    <article className="ap-pf-card">
      <div className="ap-pf-card-top">
        <div>
          <strong>{(order.items || []).map((item) => `${item.name}${item.qty > 1 ? ` × ${item.qty}` : ""}`).join(", ")}</strong>
          <small>Order #{order.id.slice(0, 8)} · {formatTime(order.ts)} · {order.method}</small>
        </div>
        <span className={`ap-status ap-status-${order.status}`}>{statusLabel(order.status)}</span>
      </div>
      {order.total > 0 && <div className="ap-pf-total">{currency(order.total)}</div>}
      {state === "cancelled" && (
        <p className="ap-pf-note">
          {order.tracking?.cancelledBy === "customer" ? "You cancelled this order" : "This order was cancelled"}
          {order.tracking?.updatedTs ? ` on ${formatTime(order.tracking.updatedTs)}` : ""}.
        </p>
      )}
      {order.tracking?.note && state !== "cancelled" && <p className="ap-pf-note">{order.tracking.note}</p>}
      <div className="ap-pf-actions">
        <button type="button" onClick={() => onTrack(order.id)}>Track order</button>
        {canCancel && (
          <button type="button" className="ap-pf-cancel" disabled={busy} onClick={() => onCancel(order)}>
            {busy ? "Cancelling…" : "Cancel order"}
          </button>
        )}
        {!canCancel && state === "active" && (
          <a href={whatsappLink(`I'd like to cancel or change my order ${order.id}.`)} target="_blank" rel="noreferrer">
            Need to cancel? Ask on WhatsApp
          </a>
        )}
      </div>
    </article>
  );
}

function BookingCard({ booking, busy, onCancel }) {
  const state = bookingState(booking);
  const label = { cancelled: "Cancelled", done: "Completed", active: "Requested" }[state];
  const statusClass = { cancelled: "cancelled", done: "delivered", active: "placed" }[state];
  return (
    <article className="ap-pf-card">
      <div className="ap-pf-card-top">
        <div>
          <strong>{booking.type}{booking.product ? ` · ${booking.product}` : ""}</strong>
          <small>Request #{booking.id.slice(0, 8)} · sent {formatTime(booking.ts)}</small>
        </div>
        <span className={`ap-status ap-status-${statusClass}`}>{label}</span>
      </div>
      {(booking.bookingDate || booking.location || booking.eventDetails) && (
        <ul className="ap-pf-details">
          {booking.bookingDate && <li><span>Preferred date</span><span>{formatDate(booking.bookingDate)}</span></li>}
          {booking.location && <li><span>Location</span><span>{booking.location}</span></li>}
          {booking.eventDetails && <li><span>Details</span><span>{booking.eventDetails}</span></li>}
        </ul>
      )}
      {state === "cancelled" && <p className="ap-pf-note">You cancelled this request{booking.cancelledTs ? ` on ${formatTime(booking.cancelledTs)}` : ""}.</p>}
      {state === "active" && (
        <div className="ap-pf-actions">
          <button type="button" className="ap-pf-cancel" disabled={busy} onClick={() => onCancel(booking)}>
            {busy ? "Cancelling…" : "Cancel booking"}
          </button>
          <a href={whatsappLink(`I have a question about my booking request #${booking.id.slice(0, 8)}.`)} target="_blank" rel="noreferrer">
            Ask on WhatsApp
          </a>
        </div>
      )}
    </article>
  );
}

function Section({ title, empty, children }) {
  const items = React.Children.toArray(children);
  return (
    <section className="ap-pf-section">
      <h2>{title}</h2>
      {items.length ? items : <div className="ap-pf-empty">{empty}</div>}
    </section>
  );
}

export default function Profile({ user, details, onSaveDetails, onSignOut, onTrack, onShop }) {
  const [orders, setOrders] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [state, setState] = useState("loading"); // loading | ready | error
  const [view, setView] = useState("profile"); // profile | cancelled | successful
  const [busyId, setBusyId] = useState("");
  const [message, setMessage] = useState("");
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ name: "", phone: "", address: "" });
  const [saving, setSaving] = useState(false);

  async function refresh() {
    if (!user?.id) return;
    try {
      const [orderList, bookingList] = await Promise.all([loadOrders(user.id), loadBookings(user.id)]);
      setOrders(orderList);
      setBookings(bookingList);
      setState("ready");
    } catch (error) {
      console.error("Could not load profile history:", error);
      setState("error");
    }
  }

  useEffect(() => {
    setState("loading");
    refresh();
  }, [user?.id]);

  function startEditing() {
    setForm({ name: details?.name || user.name || "", phone: details?.phone || "", address: details?.address || "" });
    setEditing(true);
    setMessage("");
  }

  async function saveDetails(event) {
    event.preventDefault();
    setSaving(true);
    try {
      await onSaveDetails({ name: form.name.trim(), phone: form.phone.trim(), address: form.address.trim() });
      setEditing(false);
      setMessage("Your details are saved. We'll use them at checkout.");
    } catch (error) {
      setMessage(`We couldn't save your details (${error.code || error.message}). Please try again.`);
    } finally {
      setSaving(false);
    }
  }

  async function cancelOrder(order) {
    if (!window.confirm(`Cancel your order of ${(order.items || []).map((item) => item.name).join(", ")}?`)) return;
    setBusyId(order.id);
    setMessage("");
    try {
      const now = Date.now();
      await updateDoc(doc(db, "tracking", order.id), {
        status: "cancelled",
        cancelledBy: "customer",
        updatedTs: now,
        history: arrayUnion({ status: "cancelled", ts: now }),
      });
      notifyAdminDevices("order-cancelled", order.id);
      await refresh();
      setMessage("Your order has been cancelled. If you already paid, we'll contact you about the refund.");
    } catch (error) {
      setMessage(`We couldn't cancel this order (${error.code || error.message}). It may already be confirmed — please message us on WhatsApp.`);
    } finally {
      setBusyId("");
    }
  }

  async function cancelBooking(booking) {
    if (!window.confirm(`Cancel your ${String(booking.type).toLowerCase()} request${booking.bookingDate ? ` for ${formatDate(booking.bookingDate)}` : ""}?`)) return;
    setBusyId(booking.id);
    setMessage("");
    try {
      await updateDoc(doc(db, "inquiries", booking.id), { status: "cancelled", cancelledTs: Date.now() });
      notifyAdminDevices("inquiry-cancelled", booking.id);
      await refresh();
      setMessage("Your booking request has been cancelled.");
    } catch (error) {
      setMessage(`We couldn't cancel this booking (${error.code || error.message}). Please message us on WhatsApp.`);
    } finally {
      setBusyId("");
    }
  }

  const activeShopOrders = orders.filter((o) => orderState(o) === "active" && !isPhotoOrder(o));
  const activePhotoOrders = orders.filter((o) => orderState(o) === "active" && isPhotoOrder(o));
  const activeBookings = bookings.filter((b) => bookingState(b) === "active");
  const historyOf = (wanted) => [
    ...orders.filter((o) => orderState(o) === wanted).map((o) => ({ kind: "order", item: o })),
    ...bookings.filter((b) => bookingState(b) === wanted).map((b) => ({ kind: "booking", item: b })),
  ].sort((a, b) => b.item.ts - a.item.ts);
  const cancelled = historyOf("cancelled");
  const successful = historyOf("done");

  const renderOrder = (order) => <OrderCard key={order.id} order={order} busy={busyId === order.id} onCancel={cancelOrder} onTrack={onTrack} />;
  const renderBooking = (booking) => <BookingCard key={booking.id} booking={booking} busy={busyId === booking.id} onCancel={cancelBooking} />;
  const renderHistory = (list) => list.map(({ kind, item }) => (kind === "order" ? renderOrder(item) : renderBooking(item)));

  const displayName = details?.name || user.name || "Your name";

  return (
    <section className="ap-home ap-pf">
      <div className="ap-wrap">
        <header className="ap-pf-head">
          <div className="ap-pf-avatar">
            {user.picture ? <img src={user.picture} alt="" referrerPolicy="no-referrer" /> : (user.name || user.email || "?").charAt(0).toUpperCase()}
          </div>
          <div className="ap-pf-who">
            <h1>Your Profile</h1>
            <p>{user.email}</p>
          </div>
          <button type="button" className="ap-pf-signout" onClick={onSignOut}>Sign out</button>
        </header>

        <div className="ap-pf-details-card">
          {!editing ? (
            <>
              <div className="ap-pf-details-top">
                <div>
                  <p className="ap-pf-eyebrow">Contact &amp; delivery details</p>
                  <h2>{displayName}</h2>
                  {details?.phone || details?.address ? (
                    <ul className="ap-pf-contact">
                      {details?.phone && <li><PhoneIcon size={15} /> {details.phone}</li>}
                      {details?.address && <li><MapPinIcon size={15} /> {details.address}</li>}
                    </ul>
                  ) : (
                    <p className="ap-pf-hint">Add your phone number and delivery address to check out faster.</p>
                  )}
                </div>
                <button type="button" className="ap-pf-edit" onClick={startEditing}>Edit Profile</button>
              </div>
              <div className="ap-pf-history-links">
                <button type="button" className={view === "cancelled" ? "active" : ""} onClick={() => setView("cancelled")}>
                  Cancelled History ({cancelled.length}) <ArrowRightIcon size={16} strokeWidth={2} />
                </button>
                <button type="button" className={view === "successful" ? "active" : ""} onClick={() => setView("successful")}>
                  Successful History ({successful.length}) <ArrowRightIcon size={16} strokeWidth={2} />
                </button>
              </div>
            </>
          ) : (
            <form className="ap-pf-form" onSubmit={saveDetails}>
              <p className="ap-pf-eyebrow">Edit contact &amp; delivery details</p>
              <label>
                Full name
                <input type="text" autoComplete="name" maxLength={120} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
              </label>
              <label>
                Phone / WhatsApp number
                <input type="tel" autoComplete="tel" maxLength={30} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} required />
              </label>
              <label className="ap-pf-form-wide">
                Delivery address
                <textarea autoComplete="street-address" maxLength={500} value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} required />
              </label>
              <div className="ap-pf-form-actions">
                <button type="button" onClick={() => setEditing(false)}>Cancel</button>
                <button type="submit" className="ap-pf-edit" disabled={saving}>{saving ? "Saving…" : "Save details"}</button>
              </div>
            </form>
          )}
        </div>

        {message && <p className="ap-pf-msg" role="status">{message}</p>}
        {state === "loading" && <div className="ap-pf-empty">Loading your orders…</div>}
        {state === "error" && (
          <div className="ap-pf-empty">
            We couldn't load your orders just now. <button type="button" className="ap-pf-link" onClick={refresh}>Try again</button>
          </div>
        )}

        {state === "ready" && view === "profile" && (
          <>
            <Section title="Shop Orders" empty={<>No active orders. <button type="button" className="ap-pf-link" onClick={onShop}>Browse gifts</button></>}>
              {activeShopOrders.map(renderOrder)}
            </Section>
            <Section title="Photo Orders" empty="No active photo orders.">
              {activePhotoOrders.map(renderOrder)}
            </Section>
            <Section title="Studio Bookings & Enquiries" empty="No active bookings or enquiries.">
              {activeBookings.map(renderBooking)}
            </Section>
          </>
        )}

        {state === "ready" && view !== "profile" && (
          <section className="ap-pf-section">
            <button type="button" className="ap-pf-back" onClick={() => setView("profile")}>
              <ChevronLeftIcon size={16} strokeWidth={2} /> Back to profile
            </button>
            <h2>{view === "cancelled" ? "Cancelled History" : "Successful History"}</h2>
            {(view === "cancelled" ? cancelled : successful).length ? (
              renderHistory(view === "cancelled" ? cancelled : successful)
            ) : (
              <div className="ap-pf-empty">
                {view === "cancelled" ? "Nothing cancelled." : "Delivered orders and completed bookings will appear here."}
              </div>
            )}
          </section>
        )}
      </div>
    </section>
  );
}
