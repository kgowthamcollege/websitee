import React from "react";
import { HOME_CATEGORIES, STUDIO_ADDRESS, WHATSAPP_NUMBER } from "../data/constants";
import { ClockIcon, MapPinIcon, PhoneIcon, WhatsAppIcon } from "./Icons";

const FOOTER_CATEGORIES = ["frames", "mugs", "keychains", "cushions", "albums", "pens", "giftsets"];

const HELP_LINKS = [
  ["track", "Track your order"],
  ["upload", "Upload photos"],
  ["gallery", "Photo gallery"],
  ["about", "About us"],
  ["process", "How it works"],
  ["faq", "FAQ"],
  ["contact", "Contact & bookings"],
  ["privacy", "Privacy & cookie policy"],
];

function FooterLink({ onClick, children }) {
  return (
    <li>
      <a
        href="#"
        onClick={(e) => {
          e.preventDefault();
          onClick();
        }}
      >
        {children}
      </a>
    </li>
  );
}

export default function Footer({ onLogoClick, onNavClick, onCategoryClick, onCookieSettings }) {
  return (
    <footer className="as-footer">
      <div className="ap-wrap as-footer-grid">
        <div className="as-footer-brand">
          <button type="button" className="as-footer-logo" onClick={onLogoClick} aria-label="Amman Studios Gifts home">
            <img src="/assets/logo-mark.png" alt="" />
            <span>Amman Studios <em>Gifts</em></span>
          </button>
          <p>Personalised photo gifts, printed in-house in Chennai and delivered across India.</p>
          <a
            className="as-footer-wa"
            href={`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent("Hi Amman Studios, I want to know more about your gifts.")}`}
            target="_blank"
            rel="noreferrer"
          >
            <WhatsAppIcon size={18} /> Chat on WhatsApp
          </a>
        </div>

        <div>
          <h4>Shop</h4>
          <ul>
            {FOOTER_CATEGORIES.map((id) => {
              const category = HOME_CATEGORIES.find((c) => c.id === id);
              return category && <FooterLink key={id} onClick={() => onCategoryClick(id)}>{category.name}</FooterLink>;
            })}
          </ul>
        </div>

        <div>
          <h4>Help</h4>
          <ul>
            {HELP_LINKS.map(([id, label]) => <FooterLink key={id} onClick={() => onNavClick(id)}>{label}</FooterLink>)}
            <FooterLink onClick={onCookieSettings}>Cookie settings</FooterLink>
          </ul>
        </div>

        <div>
          <h4>Visit the studio</h4>
          <ul className="as-footer-contact">
            <li><MapPinIcon size={16} /> <span>{STUDIO_ADDRESS}</span></li>
            <li><PhoneIcon size={16} /> <a href="tel:+918682001729">+91 86820 01729</a></li>
            <li><ClockIcon size={16} /> <span>Mon–Sat, 10:00 AM – 7:30 PM</span></li>
          </ul>
        </div>
      </div>

      <div className="ap-wrap as-footer-bottom">
        <span>© 2026 Amman Studios. All rights reserved.</span>
        <span className="as-footer-pay" aria-label="Payment methods">
          <b>UPI</b><b>Razorpay</b><b>Cards</b><b>Netbanking</b>
        </span>
        <a href="https://asteroic.com" target="_blank" rel="noreferrer">Powered by asteroic</a>
      </div>
    </footer>
  );
}
