import React from "react";
import { STUDIO_ADDRESS } from "../data/constants";
import { ClockIcon, MapPinIcon, PhoneIcon } from "../components/Icons";
import PrivacyNote from "../components/PrivacyNote";
import { useCookieChoice } from "../data/cookieConsent";

const MAP_QUERY = encodeURIComponent(STUDIO_ADDRESS);

export default function Contact({ form, onFormChange, onSubmit }) {
  // The embedded map can set Google cookies, so it loads only once they are accepted.
  const showMap = useCookieChoice() === "all";
  return (
    <section id="section-contact" className="as-section">
      <div className="as-wrap">
        <div className="as-section-head">
          <div className="as-eyebrow">Get in touch</div>
          <h2>Visit the Studio or Send an Enquiry</h2>
          <p>Book a studio session, ask about a custom order, or request a bulk gifting quote.</p>
        </div>
      </div>
      <div className="as-wrap as-visit-grid">
        <div>
          <div className="as-visit-info">
            <div className="as-row">
              <div className="as-k"><MapPinIcon size={16} /> Studio</div>
              <div className="as-v">{STUDIO_ADDRESS}</div>
            </div>
            <div className="as-row">
              <div className="as-k"><ClockIcon size={16} /> Hours</div>
              <div className="as-v">Mon–Sat, 10:00 AM – 7:30 PM</div>
            </div>
            <div className="as-row">
              <div className="as-k"><PhoneIcon size={16} /> Contact</div>
              <div className="as-v"><a href="tel:+918682001729">+91 86820 01729</a></div>
            </div>
          </div>

          <a
            className="as-map-box"
            href={`https://www.google.com/maps/search/?api=1&query=${MAP_QUERY}`}
            target="_blank"
            rel="noreferrer"
            aria-label="Open Amman Studios in Google Maps"
          >
            {showMap ? (
              <iframe
                title="Amman Studios location"
                src={`https://www.google.com/maps?q=${MAP_QUERY}&output=embed`}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              ></iframe>
            ) : (
              <span className="as-map-off"><MapPinIcon size={26} /> Tap to see the studio on Google Maps</span>
            )}
          </a>
          <a
            className="as-map-link"
            href={`https://www.google.com/maps/search/?api=1&query=${MAP_QUERY}`}
            target="_blank"
            rel="noreferrer"
          >
            Open in Google Maps →
          </a>
        </div>
        <div className="as-contact-form">
          <h3 className="as-contact-title">Booking &amp; enquiry form</h3>
          <input
            type="text"
            placeholder="Full name"
            maxLength={120}
            value={form.name}
            onChange={(e) => onFormChange({ ...form, name: e.target.value })}
          />
          <input
            type="tel"
            placeholder="Phone number"
            maxLength={30}
            value={form.phone}
            onChange={(e) => onFormChange({ ...form, phone: e.target.value })}
          />
          <input
            type="email"
            placeholder="Email address"
            maxLength={320}
            value={form.email}
            onChange={(e) => onFormChange({ ...form, email: e.target.value })}
          />
          <select value={form.type} onChange={(e) => onFormChange({ ...form, type: e.target.value })}>
            <option>Studio Booking</option>
            <option>Custom Order Enquiry</option>
            <option>Bulk / Corporate Gifting</option>
            <option>General Enquiry</option>
          </select>
          <input
            type="date"
            aria-label="Preferred booking date"
            value={form.bookingDate}
            onChange={(e) => onFormChange({ ...form, bookingDate: e.target.value })}
          />
          <input
            type="text"
            placeholder="Event or delivery location (optional)"
            maxLength={300}
            value={form.location}
            onChange={(e) => onFormChange({ ...form, location: e.target.value })}
          />
          <textarea
            placeholder="Event details or special instructions (optional)"
            maxLength={2000}
            value={form.eventDetails}
            onChange={(e) => onFormChange({ ...form, eventDetails: e.target.value })}
          />
          <input
            type="text"
            placeholder="Product of interest (optional)"
            maxLength={200}
            value={form.product}
            onChange={(e) => onFormChange({ ...form, product: e.target.value })}
          />
          <button onClick={onSubmit}>Send booking / enquiry</button>
          <div className="as-form-note">Your details are saved and the studio is notified. WhatsApp also opens with your details pre-filled for confirmation.</div>
          <PrivacyNote>See how we handle your information:</PrivacyNote>
        </div>
      </div>
    </section>
  );
}
