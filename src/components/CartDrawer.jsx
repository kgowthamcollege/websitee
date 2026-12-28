import React, { useState } from "react";
import QRCode from "qrcode";
import { UPI_ID, currency } from "../data/constants";
import { CartIcon, CloseIcon, LockIcon, TruckIcon, WhatsAppIcon } from "./Icons";

export default function CartDrawer({
  open,
  onClose,
  cart,
  onRemove,
  total,
  onCheckoutWhatsapp,
  onRazorpay,
  onPayUpi,
  upiPay,
  onUpiPaid,
  onContinueShopping,
  customerDetails,
  onEditDetails,
}) {
  const itemCount = cart.reduce((sum, item) => sum + item.qty, 0);
  const [copied, setCopied] = useState(false);
  const [upiQr, setUpiQr] = useState("");
  const [upiQrError, setUpiQrError] = useState("");

  React.useEffect(() => {
    let active = true;
    setUpiQr("");
    setUpiQrError("");
    if (!upiPay?.link) return () => { active = false; };

    QRCode.toDataURL(upiPay.link, { errorCorrectionLevel: "M", margin: 2, width: 240 })
      .then((dataUrl) => {
        if (active) setUpiQr(dataUrl);
      })
      .catch((error) => {
        if (active) setUpiQrError(`Could not create payment QR code: ${error.message}`);
      });

    return () => { active = false; };
  }, [upiPay?.link]);

  async function copyUpiId() {
    try {
      await navigator.clipboard.writeText(UPI_ID);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // The ID is shown on screen, so it can still be typed by hand.
    }
  }

  return (
    <>
      {open && <div className="as-overlay" onClick={onClose} />}
      <aside className={`as-cart-drawer ${open ? "open" : ""}`} aria-label="Shopping cart" aria-hidden={!open} inert={open ? undefined : ""}>
        <div className="as-cart-head">
          <h3>Your cart {itemCount > 0 && <span>({itemCount} item{itemCount === 1 ? "" : "s"})</span>}</h3>
          <button onClick={onClose} aria-label="Close cart"><CloseIcon size={20} /></button>
        </div>
        <div className="as-cart-items">
          {cart.length === 0 && (
            <div className="as-cart-empty">
              <span className="as-cart-empty-icon"><CartIcon size={30} strokeWidth={1.5} /></span>
              <strong>Your cart is empty</strong>
              <p>Add a personalised gift to get started.</p>
              {onContinueShopping && <button type="button" onClick={onContinueShopping}>Continue shopping</button>}
            </div>
          )}
          {cart.map((i) => (
            <div key={i.id} className="as-cart-item">
              <span className="as-cart-thumb">{i.image ? <img src={i.image} alt="" /> : <CartIcon size={20} strokeWidth={1.5} />}</span>
              <div className="as-cart-info">
                <div className="as-cart-name">{i.name}</div>
                <div className="as-cart-meta">Qty {i.qty} · {currency(i.price)} each</div>
                <button onClick={() => onRemove(i.id)}>Remove</button>
              </div>
              <div className="as-cart-line">{currency(i.price * i.qty)}</div>
            </div>
          ))}
        </div>
        {cart.length > 0 && (
        <div className="as-cart-foot">
          <div className="as-cart-details">
            <div className="as-cart-details-head">
              <strong>Delivery details</strong>
              {onEditDetails && <button type="button" onClick={onEditDetails}>{customerDetails ? "Edit" : "Add"}</button>}
            </div>
            {customerDetails ? (
              <dl>
                <dt>Name</dt><dd>{customerDetails.name || "-"}</dd>
                <dt>Mobile</dt><dd>{customerDetails.phone || "-"}</dd>
                <dt>Email</dt><dd>{customerDetails.email || "-"}</dd>
                <dt>Address</dt><dd>{customerDetails.address || "-"}</dd>
                <dt>Location</dt>
                <dd>
                  {customerDetails.location
                    ? <a href={customerDetails.location} target="_blank" rel="noreferrer">View on map</a>
                    : "Not shared"}
                </dd>
              </dl>
            ) : (
              <p>Add your name, mobile number and address before checkout.</p>
            )}
          </div>
          <div className="as-cart-total">
            <span>Subtotal</span>
            <span>{currency(total)}</span>
          </div>
          <p className="as-cart-delivery"><TruckIcon size={15} /> 48 hours in Chennai · 3–5 days across India</p>
          <button className="as-checkout-btn" onClick={onCheckoutWhatsapp} disabled={cart.length === 0}>
            <WhatsAppIcon size={18} /> Checkout via WhatsApp
          </button>
          <button className="as-checkout-btn as-razorpay-btn" onClick={onRazorpay} disabled={cart.length === 0}>
            <LockIcon size={16} /> Pay now — card, UPI, netbanking
          </button>
          <button className="as-checkout-btn as-qr-toggle-btn" onClick={onPayUpi} disabled={cart.length === 0}>
            Pay by UPI ID / QR
          </button>
          {upiPay && (
            <div className="as-qr-pay-box as-upi-pay-box">
              <div className="as-qr-pay-label">Order saved — payment is pending until we confirm receipt.</div>
              <div className="as-upi-amount">{currency(upiPay.total)}</div>
              {upiQr && (
                <img
                  src={upiQr}
                  alt={`UPI payment QR code for ${currency(upiPay.total)} to ${UPI_ID}`}
                  style={{ width: 220, height: 220, display: "block", margin: "0 auto 12px" }}
                />
              )}
              {upiQrError && <div className="as-qr-pay-label" role="alert">{upiQrError}</div>}
              <div className="as-qr-pay-label">Scan this code or open a UPI app to pay the exact amount.</div>
              <div className="as-upi-id-row">
                <span className="as-qr-pay-id">{UPI_ID}</span>
                <button type="button" onClick={copyUpiId}>{copied ? "Copied" : "Copy"}</button>
              </div>
              <a className="as-upi-open-link" href={upiPay.link} aria-label={`Pay ${currency(upiPay.total)} to ${UPI_ID} using a UPI app`}>Open UPI app</a>
              <div className="as-qr-pay-label">Order reference: {upiPay.reference}</div>
              <button className="as-checkout-btn" onClick={onUpiPaid}>I’ve paid — send order on WhatsApp</button>
            </div>
          )}
          <div className="as-upi-note">
            Pay by UPI to <b>{UPI_ID}</b> — we'll confirm and send a receipt.
          </div>
        </div>
        )}
      </aside>
    </>
  );
}
