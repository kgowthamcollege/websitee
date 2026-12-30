import React, { useEffect, useRef, useState } from "react";
import { PRODUCTS, currency } from "../data/constants";
import { ORDER_STATUSES, ORDER_STEPS, statusLabel, trackingUrl } from "../data/tracking";
import { BellIcon, CartIcon, CheckIcon, ChevronDownIcon, ClockIcon, GiftIcon, ImageIcon, PhoneIcon, RupeeIcon, SearchIcon, UploadIcon, WhatsAppIcon } from "./Icons";

// The admin panel's Overview, Orders and Products pages.

const CHART_DAYS = 14;
const ORDERS_PER_PAGE = 20;

const orderStatus = (order, tracking) => tracking[order.id]?.status || "placed";
const itemSummary = (order) => (order.items || []).map((item) => `${item.name} × ${item.qty || 1}`).join(", ");
const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
const shortDate = (date) => date.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
const dateTime = (ts) => new Date(ts).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });

function isoDay(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

// wa.me needs the number with its country code; Indian numbers are usually entered without one.
function whatsappNumber(phone) {
  const digits = (phone || "").replace(/\D/g, "");
  return digits.length === 10 ? `91${digits}` : digits;
}

// Cloudinary serves variants of an uploaded photo when options are added after
// "/upload/": a small thumbnail, or "fl_attachment" for the full-size download.
function photoVariant(url, options) {
  return url.replace("/upload/", `/upload/${options}/`);
}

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

/* ---------- Overview ---------- */

// Order value per day, today last. Hover, tap or tab to a day for its figures.
function SalesChart({ orders }) {
  const [active, setActive] = useState(null);
  const now = new Date();
  const days = Array.from({ length: CHART_DAYS }, (_, i) => {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (CHART_DAYS - 1 - i));
    const list = orders.filter((order) => isoDay(new Date(order.ts)) === isoDay(date));
    return { label: shortDate(date), count: list.length, total: list.reduce((sum, order) => sum + (order.total || 0), 0) };
  });
  const highest = Math.max(...days.map((day) => day.total));
  // Round the top of the scale up to 1, 2 or 5 × a power of ten.
  const power = 10 ** Math.floor(Math.log10(highest || 1));
  const top = [1, 2, 5, 10].map((n) => n * power).find((n) => n >= highest);
  const sum = days.reduce((total, day) => total + day.total, 0);

  return (
    <section className="as-adm-card as-adm-chart-card">
      <div className="as-adm-card-head">
        <div>
          <h2>Order value, last {CHART_DAYS} days</h2>
          <p>{currency(sum)} from {plural(days.reduce((total, day) => total + day.count, 0), "order")}, not counting cancelled ones</p>
        </div>
      </div>
      {highest === 0 ? (
        <div className="as-adm-blank">No orders with a price in the last {CHART_DAYS} days.</div>
      ) : (
        <>
          <div className="as-adm-chart" onMouseLeave={() => setActive(null)}>
            <span className="as-adm-grid" style={{ bottom: "100%" }}><em>{currency(top)}</em></span>
            <span className="as-adm-grid" style={{ bottom: "50%" }}><em>{currency(top / 2)}</em></span>
            {days.map((day, i) => (
              <button
                type="button"
                key={day.label}
                className={active === i ? "active" : ""}
                aria-label={`${day.label}: ${currency(day.total)}, ${plural(day.count, "order")}`}
                onMouseEnter={() => setActive(i)}
                onFocus={() => setActive(i)}
                onBlur={() => setActive(null)}
                onClick={() => setActive(i)}
              >
                <i style={{ height: `${(day.total / top) * 100}%`, animationDelay: `${i * 0.03}s` }} />
              </button>
            ))}
            {active !== null && (
              <div className="as-adm-tip" aria-hidden="true" style={{ left: `clamp(62px, ${((active + 0.5) / CHART_DAYS) * 100}%, calc(100% - 62px))` }}>
                <strong>{currency(days[active].total)}</strong>
                <span>{days[active].label} · {plural(days[active].count, "order")}</span>
              </div>
            )}
          </div>
          <div className="as-adm-axis" aria-hidden="true">
            <span>{days[0].label}</span><span>{days[Math.floor(CHART_DAYS / 2)].label}</span><span>Today</span>
          </div>
          <details className="as-adm-table">
            <summary>Show as a table</summary>
            <table>
              <thead><tr><th scope="col">Day</th><th scope="col">Orders</th><th scope="col">Value</th></tr></thead>
              <tbody>{days.map((day) => <tr key={day.label}><td>{day.label}</td><td>{day.count}</td><td>{currency(day.total)}</td></tr>)}</tbody>
            </table>
          </details>
        </>
      )}
    </section>
  );
}

export function AdminOverview({ orders, inquiries, tracking, onOpen, onOpenRecord, showNotifications }) {
  const today = isoDay(new Date());
  const live = orders.filter((order) => orderStatus(order, tracking) !== "cancelled");
  const ordersToday = orders.filter((order) => isoDay(new Date(order.ts)) === today).length;
  const waiting = orders.filter((order) => orderStatus(order, tracking) === "placed").length;
  const bookings = inquiries
    .filter((inquiry) => inquiry.bookingDate >= today && inquiry.status !== "cancelled")
    .sort((a, b) => a.bookingDate.localeCompare(b.bookingDate));

  const stats = [
    { icon: ClockIcon, label: "Waiting to be confirmed", value: waiting, note: waiting ? "Tap to review them" : "All caught up", open: () => onOpen("orders", "placed"), alert: waiting > 0 },
    { icon: CartIcon, label: "Orders", value: orders.length, note: `${ordersToday} today`, open: () => onOpen("orders") },
    { icon: RupeeIcon, label: "Order value", value: live.reduce((total, order) => total + (order.total || 0), 0), format: currency, note: "Excludes cancelled orders", open: () => onOpen("orders") },
    { icon: BellIcon, label: "Upcoming bookings", value: bookings.length, note: `${inquiries.length} ${inquiries.length === 1 ? "enquiry" : "enquiries"} in total`, open: () => onOpen("enquiries") },
  ];

  return (
    <>
      <div className="as-admin-stats as-adm-stats">
        {stats.map(({ icon: Icon, label, value, format, note, open, alert }) => (
          <button type="button" key={label} className={`as-admin-stat${alert ? " is-alert" : ""}`} onClick={open}>
            <i><Icon size={20} /></i>
            <span>
              <span className="as-lbl">{label}</span>
              <span className="as-num"><CountUp value={value} format={format} /></span>
              <small>{note}</small>
            </span>
          </button>
        ))}
      </div>

      <div className="as-adm-actions" aria-label="Quick actions">
        <button type="button" onClick={() => onOpen("products", "add-product")}><GiftIcon size={17} /> Add product</button>
        <button type="button" onClick={() => onOpen("products", "send-offer")}><BellIcon size={17} /> Send offer</button>
        <button type="button" onClick={() => onOpen("gallery")}><ImageIcon size={17} /> Upload gallery photos</button>
        {showNotifications && <button type="button" onClick={() => onOpen("notifications")}><CheckIcon size={17} /> Test notifications</button>}
      </div>

      <div className="as-adm-columns">
        <SalesChart orders={live} />
        <section className="as-adm-card">
          <div className="as-adm-card-head"><h2>Orders by stage</h2></div>
          <ul className="as-adm-stages">
            {ORDER_STATUSES.map((status) => {
              const count = orders.filter((order) => orderStatus(order, tracking) === status).length;
              return (
                <li key={status}>
                  <button type="button" onClick={() => onOpen("orders", status)} disabled={!count}>
                    <span className={`ap-status ap-status-${status}`}>{statusLabel(status)}</span><b>{count}</b>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      </div>

      <div className="as-adm-columns is-even">
        <section className="as-adm-card">
          <div className="as-adm-card-head"><h2>Recent orders</h2><button type="button" onClick={() => onOpen("orders")}>View all</button></div>
          {orders.length === 0 && <div className="as-adm-blank">No orders yet. New ones appear here straight away.</div>}
          {orders.slice(0, 5).map((order) => (
            <button type="button" key={order.id} className="as-adm-row" onClick={() => onOpenRecord("order", order.id)}>
              <span><strong>{order.customer?.name || order.method}</strong><small>{itemSummary(order)}</small></span>
              <span><b>{currency(order.total || 0)}</b><span className={`ap-status ap-status-${orderStatus(order, tracking)}`}>{statusLabel(orderStatus(order, tracking))}</span></span>
            </button>
          ))}
        </section>
        <section className="as-adm-card">
          <div className="as-adm-card-head"><h2>Upcoming bookings</h2><button type="button" onClick={() => onOpen("enquiries")}>View all</button></div>
          {bookings.length === 0 && <div className="as-adm-blank">No upcoming booking dates.</div>}
          {bookings.slice(0, 5).map((booking) => (
            <button type="button" key={booking.id} className="as-adm-row" onClick={() => onOpenRecord("enquiry", booking.id)}>
              <span><strong>{booking.name}</strong><small>{booking.type}{booking.location ? ` · ${booking.location}` : ""}</small></span>
              <span><b>{booking.bookingDate === today ? "Today" : shortDate(new Date(`${booking.bookingDate}T00:00:00`))}</b></span>
            </button>
          ))}
        </section>
      </div>
    </>
  );
}

/* ---------- Orders ---------- */

function OrderStatusEditor({ order, tracking, onSave }) {
  const [status, setStatus] = useState(tracking?.status || "placed");
  const [note, setNote] = useState(tracking?.note || "");
  const [saveNote, setSaveNote] = useState("");
  const [busy, setBusy] = useState(false);

  // Keep the form in step when the status changes from another device.
  useEffect(() => {
    setStatus(tracking?.status || "placed");
    setNote(tracking?.note || "");
  }, [tracking?.status, tracking?.note]);

  async function save(newStatus) {
    setBusy(true);
    setSaveNote("Saving…");
    try {
      await onSave(order, newStatus, note);
      setSaveNote("Saved — the customer sees this on their tracking page.");
    } catch (error) {
      setSaveNote(`Could not save: ${error.message}`);
    } finally {
      setBusy(false);
    }
  }

  const step = ORDER_STEPS.findIndex((s) => s.id === (tracking?.status || "placed"));
  const next = step >= 0 ? ORDER_STEPS[step + 1] : null;
  const phone = whatsappNumber(order.customer?.phone);
  const customerMessage = `Hi${order.customer?.name ? ` ${order.customer.name}` : ""}! Your Amman Studios order is now: ${statusLabel(status)}.${note.trim() ? ` ${note.trim()}` : ""}\nTrack it here: ${trackingUrl(order.id)}`;

  return (
    <div className="as-admin-status">
      {step >= 0 && (
        <ol className="as-adm-steps" aria-label="Order progress">
          {ORDER_STEPS.map((s, i) => (
            <li key={s.id} className={i <= step ? "done" : ""} aria-current={i === step ? "step" : undefined}>
              <i>{i <= step ? <CheckIcon size={13} strokeWidth={3} /> : i + 1}</i><span>{s.label}</span>
            </li>
          ))}
        </ol>
      )}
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
        {next && status === ORDER_STEPS[step].id
          ? <button type="button" onClick={() => save(next.id)} disabled={busy}>Mark as {next.label}</button>
          : null}
        <button type="button" className={next && status === ORDER_STEPS[step].id ? "is-quiet" : ""} onClick={() => save(status)} disabled={busy}>
          {status === (tracking?.status || "placed") ? "Save note" : "Update status"}
        </button>
        {phone && (
          <a href={`https://wa.me/${phone}?text=${encodeURIComponent(customerMessage)}`} target="_blank" rel="noreferrer">Tell customer on WhatsApp</a>
        )}
        <a href={trackingUrl(order.id)} target="_blank" rel="noreferrer">Open tracking page</a>
      </div>
      {saveNote && <div className="as-admin-record-meta" role="status">{saveNote}</div>}
    </div>
  );
}

function OrderCard({ order, tracking, open, highlighted, onToggle, onUpdateStatus }) {
  const status = tracking?.status || "placed";
  const customer = order.customer || {};
  const name = customer.name || order.method;
  const phone = whatsappNumber(customer.phone);
  const hasMap = /^https:\/\/www\.google\.com\/maps\?q=/.test(customer.location || "");
  return (
    <article id={`admin-order-${order.id}`} className={`as-admin-record as-adm-order${open ? " is-open" : ""}${highlighted ? " is-highlighted" : ""}`}>
      <button type="button" className="as-adm-order-head" aria-expanded={open} onClick={onToggle}>
        <span className="as-adm-avatar" aria-hidden="true">{(name || "?").charAt(0).toUpperCase()}</span>
        <span className="as-adm-order-who">
          <strong>{name}</strong>
          <span>{itemSummary(order)}</span>
          <small>{dateTime(order.ts)} · {order.method}{order.photoUrls?.length ? ` · ${plural(order.photoUrls.length, "photo")}` : ""}</small>
        </span>
        <span className="as-adm-order-sum">
          <strong>{currency(order.total || 0)}</strong>
          <span key={status} className={`ap-status ap-status-${status}`}>{statusLabel(status)}</span>
        </span>
        <ChevronDownIcon size={18} />
      </button>
      {open && (
        <div className="as-adm-order-body">
          {status === "cancelled" && tracking?.cancelledBy === "customer" && <p className="as-adm-warn">Cancelled by the customer from their profile.</p>}
          {phone && (
            <div className="as-adm-contact">
              <a href={`tel:${customer.phone}`}><PhoneIcon size={15} /> Call</a>
              <a href={`https://wa.me/${phone}`} target="_blank" rel="noreferrer"><WhatsAppIcon size={16} /> WhatsApp</a>
            </div>
          )}
          <dl className="as-adm-facts">
            <div><dt>Order ID</dt><dd>{order.id}</dd></div>
            {customer.phone && <div><dt>Phone</dt><dd>{customer.phone}</dd></div>}
            {customer.email && <div><dt>Email</dt><dd><a href={`mailto:${customer.email}`}>{customer.email}</a></dd></div>}
            {(order.paymentId || order.paymentReference) && <div><dt>Payment reference</dt><dd>{order.paymentId || order.paymentReference}</dd></div>}
            {order.occasion && <div><dt>Occasion</dt><dd>{order.occasion}</dd></div>}
            {customer.address && <div className="is-wide"><dt>Delivery address</dt><dd>{customer.address}{hasMap && <> · <a href={customer.location} target="_blank" rel="noreferrer">Open in Google Maps</a></>}</dd></div>}
            {!customer.address && hasMap && <div><dt>Location</dt><dd><a href={customer.location} target="_blank" rel="noreferrer">Open in Google Maps</a></dd></div>}
            {order.notes && <div className="is-wide"><dt>Notes</dt><dd>{order.notes}</dd></div>}
          </dl>
          {order.photoUrls?.length > 0 && (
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
          )}
          <OrderStatusEditor order={order} tracking={tracking} onSave={onUpdateStatus} />
        </div>
      )}
    </article>
  );
}

export function AdminOrders({ orders, tracking, initialFilter, highlighted, onUpdateStatus, onClear }) {
  const [filter, setFilter] = useState(ORDER_STATUSES.includes(initialFilter) ? initialFilter : "all");
  const [search, setSearch] = useState("");
  const [openIds, setOpenIds] = useState([]);
  const [limit, setLimit] = useState(ORDERS_PER_PAGE);

  // An order opened from a notification or the overview: make sure it is listed, and expand it.
  useEffect(() => {
    if (!highlighted) return;
    setFilter("all");
    setSearch("");
    setOpenIds((ids) => (ids.includes(highlighted.id) ? ids : [...ids, highlighted.id]));
    setLimit((n) => Math.max(n, orders.findIndex((order) => order.id === highlighted.id) + 1));
  }, [highlighted]);

  const query = search.trim().toLowerCase();
  const digits = query.replace(/\D/g, "");
  const found = orders.filter((order) => {
    if (!query) return true;
    const text = `${order.customer?.name || ""} ${order.customer?.email || ""} ${order.id} ${order.paymentId || ""} ${order.paymentReference || ""} ${itemSummary(order)}`.toLowerCase();
    return text.includes(query) || (digits.length >= 3 && (order.customer?.phone || "").replace(/\D/g, "").includes(digits));
  });
  const countOf = (status) => found.filter((order) => orderStatus(order, tracking) === status).length;
  const shown = filter === "all" ? found : found.filter((order) => orderStatus(order, tracking) === filter);

  function clearAll() {
    const typed = window.prompt(`This permanently deletes all ${plural(orders.length, "order")}, every enquiry and booking, and customers' tracking pages. It cannot be undone.\n\nType DELETE to continue.`);
    if (typed?.trim() === "DELETE") onClear();
  }

  return (
    <>
      <div className="as-adm-toolbar">
        <label className="as-adm-search">
          <SearchIcon size={18} />
          <input type="search" aria-label="Search orders" placeholder="Search name, phone, order ID or item" value={search} onChange={(e) => { setSearch(e.target.value); setLimit(ORDERS_PER_PAGE); }} />
        </label>
        <div className="as-admin-chip-row" role="group" aria-label="Show orders">
          {["all", ...ORDER_STATUSES].map((status) => (
            <button type="button" key={status} className={filter === status ? "active" : ""} aria-pressed={filter === status} onClick={() => { setFilter(status); setLimit(ORDERS_PER_PAGE); }}>
              {status === "all" ? "All" : statusLabel(status)} ({status === "all" ? found.length : countOf(status)})
            </button>
          ))}
        </div>
      </div>

      {shown.length === 0 && (
        <div className="as-adm-card as-adm-blank">
          {orders.length === 0 ? "No orders yet. New ones appear here straight away." : "No orders match."}
          {orders.length > 0 && <button type="button" onClick={() => { setFilter("all"); setSearch(""); }}>Show all orders</button>}
        </div>
      )}
      <div className="as-adm-list">
        {shown.slice(0, limit).map((order) => (
          <OrderCard
            key={order.id}
            order={order}
            tracking={tracking[order.id]}
            open={openIds.includes(order.id)}
            highlighted={highlighted?.id === order.id}
            onToggle={() => setOpenIds((ids) => (ids.includes(order.id) ? ids.filter((id) => id !== order.id) : [...ids, order.id]))}
            onUpdateStatus={onUpdateStatus}
          />
        ))}
      </div>
      {shown.length > limit && (
        <button type="button" className="as-adm-more" onClick={() => setLimit(limit + ORDERS_PER_PAGE)}>Show more ({shown.length - limit} left)</button>
      )}
      {orders.length > 0 && (
        <details className="as-adm-danger">
          <summary>Delete records</summary>
          <p>Permanently deletes every order, enquiry, booking and tracking page.</p>
          <button type="button" className="as-admin-clear" onClick={clearAll}>Clear all orders and enquiries</button>
        </details>
      )}
    </>
  );
}

/* ---------- Products ---------- */

// Send an offer or announcement as a notification to everyone who allowed notifications.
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
    <form id="send-offer" className="as-adm-card as-admin-product-form as-admin-offer-form" onSubmit={submit}>
      <h2>Send an offer to customers</h2>
      <p className="as-admin-record-meta">Goes to every phone and browser that allowed notifications. New products are announced automatically.</p>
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
      {note && <div className="as-admin-record-meta" role="status">{note}</div>}
    </form>
  );
}

export const EMPTY_PRODUCT = { name: "", price: "", cat: "", file: null };

function ProductForm({ form, onChange, onAdd, categories }) {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [preview, setPreview] = useState("");
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    if (!form.file) {
      setPreview("");
      return undefined;
    }
    const url = URL.createObjectURL(form.file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [form.file]);

  function chooseFile(file) {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setNote("Choose an image file, such as a JPG or PNG.");
      return;
    }
    setNote("");
    onChange({ ...form, file });
  }

  async function submit(event) {
    event.preventDefault();
    if (!form.name.trim() || !(Number(form.price) > 0)) {
      setNote("Enter a product name and a price above zero.");
      return;
    }
    setBusy(true);
    setNote("Adding product…");
    try {
      await onAdd(form);
      onChange(EMPTY_PRODUCT);
      setNote("Product added — it is now live in the store.");
    } catch (error) {
      setNote(`Could not add the product: ${error.message}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form id="add-product" className="as-adm-card as-admin-product-form" onSubmit={submit}>
      <h2>Add a product</h2>
      <label
        className={`as-adm-drop${dragging ? " is-over" : ""}${preview ? " has-image" : ""}`}
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => { e.preventDefault(); setDragging(false); chooseFile(e.dataTransfer.files[0]); }}
      >
        {/* Clearing the value lets the same photo be chosen again. */}
        <input type="file" accept="image/*" aria-label="Product photo" onChange={(e) => { chooseFile(e.target.files[0]); e.target.value = ""; }} />
        {preview ? <img src={preview} alt="Selected product" /> : <UploadIcon size={24} />}
        <span>{preview ? "Change photo" : "Choose a photo or drop it here"}</span>
      </label>
      <label>Product name
        <input type="text" maxLength={200} placeholder="e.g. Photo Wall Clock" value={form.name} onChange={(e) => onChange({ ...form, name: e.target.value })} />
      </label>
      <div className="as-adm-pair">
        <label>Price (₹)
          <input type="number" min="1" step="1" inputMode="numeric" placeholder="499" value={form.price} onChange={(e) => onChange({ ...form, price: e.target.value })} />
        </label>
        <label>Category (optional)
          <input type="text" list="as-product-categories" maxLength={100} placeholder="e.g. Drinkware" value={form.cat} onChange={(e) => onChange({ ...form, cat: e.target.value })} />
          <datalist id="as-product-categories">{categories.map((cat) => <option key={cat} value={cat} />)}</datalist>
        </label>
      </div>
      <button type="submit" disabled={busy}>{busy ? "Adding…" : "Add to store"}</button>
      {note && <div className="as-admin-record-meta" role="status">{note}</div>}
    </form>
  );
}

export function AdminProducts({ products, form, onFormChange, onAdd, onDelete, onSendOffer }) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const all = [...[...products].reverse(), ...PRODUCTS];
  const categories = [...new Set(all.map((product) => product.cat).filter(Boolean))].sort();
  const query = search.trim().toLowerCase();
  const shown = all.filter((product) =>
    (filter === "all" || (filter === "added") === Boolean(product.custom))
    && `${product.name} ${product.cat || ""}`.toLowerCase().includes(query));

  return (
    <>
      <div className="as-adm-columns is-even is-forms">
        <ProductForm form={form} onChange={onFormChange} onAdd={onAdd} categories={categories} />
        {onSendOffer && <OfferSender onSend={onSendOffer} />}
      </div>

      <div className="as-adm-toolbar">
        <h2>Products in the store</h2>
        <label className="as-adm-search">
          <SearchIcon size={18} />
          <input type="search" aria-label="Search products" placeholder="Search products" value={search} onChange={(e) => setSearch(e.target.value)} />
        </label>
        <div className="as-admin-chip-row" role="group" aria-label="Show products">
          {[["all", "All", all.length], ["added", "Added by you", products.length], ["builtin", "Built-in", PRODUCTS.length]].map(([id, label, count]) => (
            <button type="button" key={id} className={filter === id ? "active" : ""} aria-pressed={filter === id} onClick={() => setFilter(id)}>{label} ({count})</button>
          ))}
        </div>
      </div>

      {shown.length === 0 && (
        <div className="as-adm-card as-adm-blank">{filter === "added" && !products.length ? "You haven't added any products yet. Use the form above." : "No products match."}</div>
      )}
      <div className="as-admin-gallery-grid as-adm-products">
        {shown.map((product) => (
          <figure key={product.id} className="as-admin-gallery-item">
            <span className="as-adm-product-img">{product.image ? <img src={product.image} alt="" loading="lazy" /> : <GiftIcon size={30} />}</span>
            <figcaption>
              <strong>{product.name}</strong>
              <span>{product.cat}</span>
              <b>{currency(product.price)}</b>
            </figcaption>
            {product.custom
              ? <button type="button" onClick={() => onDelete(product)}>Remove</button>
              : <span className="as-adm-builtin" title="Part of the website; it can't be removed from here">Built-in</span>}
          </figure>
        ))}
      </div>
    </>
  );
}
