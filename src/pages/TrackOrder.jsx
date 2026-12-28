import React, { useEffect, useState } from "react";
import { doc, getDoc } from "firebase/firestore";
import { db } from "../firebase";
import { WHATSAPP_NUMBER, currency } from "../data/constants";
import { ORDER_STEPS, parseOrderId, recentOrderIds, statusLabel, trackingUrl } from "../data/tracking";
import { TruckIcon } from "../components/Icons";

async function fetchTracking(orderId) {
  const snapshot = await getDoc(doc(db, "tracking", orderId));
  return snapshot.exists() ? { id: orderId, ...snapshot.data() } : null;
}

function formatTime(ts) {
  return new Date(ts).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
}

function Timeline({ order }) {
  const reached = ORDER_STEPS.findIndex((s) => s.id === order.status);
  const when = Object.fromEntries((order.history || []).map((h) => [h.status, h.ts]));
  return (
    <ol className="ap-timeline">
      {ORDER_STEPS.map((step, i) => (
        <li key={step.id} className={i < reached ? "done" : i === reached ? "current" : ""}>
          <span className="ap-timeline-dot" />
          <div>
            <strong>{step.label}</strong>
            <small>{when[step.id] ? formatTime(when[step.id]) : step.hint}</small>
          </div>
        </li>
      ))}
    </ol>
  );
}

export default function TrackOrder({ initialId = "", onIdChange, onShop }) {
  const [input, setInput] = useState(initialId);
  const [order, setOrder] = useState(null);
  const [state, setState] = useState("idle"); // idle | loading | missing | error
  const [recent, setRecent] = useState([]);
  const [copied, setCopied] = useState(false);

  async function lookup(rawId) {
    const orderId = parseOrderId(rawId);
    if (!orderId) return;
    setInput(orderId);
    setState("loading");
    setCopied(false);
    try {
      const found = await fetchTracking(orderId);
      setOrder(found);
      setState(found ? "idle" : "missing");
      if (found) onIdChange(orderId);
    } catch {
      setOrder(null);
      setState("error");
    }
  }

  useEffect(() => {
    if (initialId) lookup(initialId);
    const ids = recentOrderIds();
    if (!ids.length) return;
    // Orders whose record can't be read (deleted, or rules not yet published) are just left out.
    Promise.all(ids.map((id) => fetchTracking(id).catch(() => null))).then((list) => setRecent(list.filter(Boolean)));
    // Only on first open; later lookups come from the form.
  }, []);

  function copyLink() {
    navigator.clipboard?.writeText(trackingUrl(order.id)).then(() => setCopied(true), () => {});
  }

  return (
    <section id="section-track" className="ap-home ap-track">
      <div className="ap-wrap">
        <div className="ap-track-head">
          <TruckIcon size={34} strokeWidth={1.5} />
          <div>
            <h1>Track Your Order</h1>
            <p>Enter the order ID from your confirmation, or paste your tracking link.</p>
          </div>
        </div>

        <form
          className="ap-track-form"
          onSubmit={(e) => {
            e.preventDefault();
            lookup(input);
          }}
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="e.g. 7fK2pQx9LmN3aBcD1eFg"
            aria-label="Order ID"
            autoComplete="off"
            spellCheck="false"
          />
          <button type="submit" disabled={state === "loading" || !input.trim()}>
            {state === "loading" ? "Checking…" : "Track"}
          </button>
        </form>

        {state === "missing" && (
          <p className="ap-track-msg">We couldn't find an order with that ID. Check the ID, or message us on WhatsApp and we'll look it up.</p>
        )}
        {state === "error" && <p className="ap-track-msg">We couldn't check your order just now. Please try again in a moment.</p>}

        {order && state === "idle" && (
          <article className="ap-track-card">
            <div className="ap-track-card-top">
              <div>
                <small>Order ID</small>
                <strong className="ap-track-id">{order.id}</strong>
                <small>Placed {formatTime(order.ts)}</small>
              </div>
              <span className={`ap-status ap-status-${order.status}`}>{statusLabel(order.status)}</span>
            </div>

            {order.status === "cancelled" ? (
              <p className="ap-track-cancelled">This order was cancelled. If you have questions, message us on WhatsApp.</p>
            ) : (
              <Timeline order={order} />
            )}

            {order.note && (
              <div className="ap-track-note">
                <strong>Update from Amman Studios</strong>
                <p>{order.note}</p>
              </div>
            )}

            <ul className="ap-track-items">
              {order.items.map((item, i) => (
                <li key={i}><span>{item.name}</span><span>× {item.qty}</span></li>
              ))}
              {order.total > 0 && <li className="ap-track-total"><span>Total</span><span>{currency(order.total)}</span></li>}
            </ul>

            <div className="ap-track-actions">
              <button onClick={copyLink}>{copied ? "Link copied" : "Copy tracking link"}</button>
              <a
                href={`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(`Hi Amman Studios! I have a question about my order ${order.id}.`)}`}
                target="_blank"
                rel="noreferrer"
              >
                Ask on WhatsApp
              </a>
            </div>
          </article>
        )}

        {recent.length > 0 && (
          <div className="ap-track-recent">
            <h2>Orders from this device</h2>
            {recent.map((o) => (
              <button key={o.id} className={order?.id === o.id ? "active" : ""} onClick={() => lookup(o.id)}>
                <span>
                  <strong>{o.items.map((item) => item.name).join(", ")}</strong>
                  <small>{formatTime(o.ts)} · #{o.id.slice(0, 8)}</small>
                </span>
                <span className={`ap-status ap-status-${o.status}`}>{statusLabel(o.status)}</span>
              </button>
            ))}
          </div>
        )}

        {!order && !recent.length && state !== "loading" && (
          <p className="ap-track-empty">
            No orders yet? <button onClick={onShop}>Browse our gifts</button>
          </p>
        )}
      </div>
    </section>
  );
}
