import React from "react";
import { HOME_CATEGORIES, PROCESS_STEPS, STUDIO_ADDRESS, WHATSAPP_NUMBER } from "../data/constants";
import {
  ArrowRightIcon,
  ClockIcon,
  GiftIcon,
  ImageIcon,
  LockIcon,
  MapPinIcon,
  PhoneIcon,
  PrinterIcon,
  ShieldIcon,
  TruckIcon,
  WhatsAppIcon,
} from "../components/Icons";

// Everything said here comes from the studio's own details used elsewhere on the site.
const PROMISES = [
  { icon: PrinterIcon, title: "Printed in-house", text: "Every gift is printed in our own Chennai studio, never outsourced." },
  { icon: ShieldIcon, title: "Quality-checked", text: "Each piece is checked by hand before it is packed." },
  { icon: GiftIcon, title: "Ready to give", text: "Gift wrapping on request, so it arrives ready to hand over." },
  { icon: TruckIcon, title: "Fast delivery", text: "48 hours within Chennai, 3–5 days anywhere in India." },
  { icon: LockIcon, title: "Secure payments", text: "Pay with Razorpay, UPI or order over WhatsApp." },
];

const SERVICES = [
  {
    icon: GiftIcon,
    title: "Personalised gifts",
    text: "Mugs, frames, cushions, keychains, photo books, pens and pen stands, made from your own photos.",
    action: "Shop gifts",
    target: "shop",
  },
  {
    icon: ImageIcon,
    title: "Studio sessions",
    text: "Visit our Arumbakkam studio for a photo session, then turn your favourite shots into keepsakes.",
    action: "Book a session",
    target: "contact",
  },
  {
    icon: PrinterIcon,
    title: "Bulk & corporate gifting",
    text: "Branded pens, mugs and hampers for teams and events, quoted by quantity.",
    action: "Get a quote",
    target: "contact",
  },
];

// Categories that have products to show, as a quick "what we make" row.
const MADE_HERE = HOME_CATEGORIES.filter((c) => c.products.length || c.frame).slice(0, 6);

// Home page version: the intro and the promises, with a link to the full About page.
export function AboutTeaser({ onNavigate }) {
  return (
    <section className="ap-about ap-about-teaser" id="home-about">
      <div className="ap-wrap ap-about-hero">
        <div className="ap-about-hero-text">
          <p className="as-eyebrow">About us</p>
          <h2 className="ap-about-teaser-title">
            Your photos, <span>turned into keepsakes.</span>
          </h2>
          <p>
            Amman Digital Studio Gifts is a photo studio and gift shop in Arumbakkam, Chennai. Everything is
            printed, checked and packed in our own studio, from your photo to the parcel at your door.
          </p>
          <div className="ap-about-ctas">
            <button type="button" className="ap-btn ap-btn-primary" onClick={() => onNavigate("about")}>
              More about us <ArrowRightIcon size={17} strokeWidth={2} />
            </button>
            <button type="button" className="ap-btn ap-btn-ghost" onClick={() => onNavigate("contact")}>
              Visit the studio
            </button>
          </div>
        </div>
        <div className="ap-about-hero-art">
          <img src="/assets/ui/hero-1.jpg" alt="Personalised photo gifts from Amman Studios" loading="lazy" />
          <div className="ap-about-badge">
            <MapPinIcon size={16} /> Made in Chennai
          </div>
        </div>
      </div>
      <div className="ap-wrap ap-about-promises ap-about-teaser-promises">
        {PROMISES.map(({ icon: Icon, title, text }, index) => (
          <div key={title} className="ap-about-promise" style={{ "--i": index }}>
            <span className="ap-about-icon"><Icon size={22} strokeWidth={1.7} /></span>
            <h3>{title}</h3>
            <p>{text}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

export default function About({ onNavigate, onCategoryClick }) {
  const whatsappUrl = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent("Hi Amman Studios, I'd like to know more about your studio.")}`;

  return (
    <div className="ap-about">
      <section className="ap-wrap ap-about-hero">
        <div className="ap-about-hero-text">
          <p className="as-eyebrow">About us</p>
          <h1>
            Your photos, <span>turned into keepsakes.</span>
          </h1>
          <p>
            Amman Digital Studio Gifts is a photo studio and gift shop in Arumbakkam, Chennai. We take the
            pictures that matter to you and print them onto gifts people keep for years: mugs, frames,
            cushions, keychains, photo books and more.
          </p>
          <p>
            Everything is printed, checked and packed in our own studio, so we can see every order through
            from your photo to the parcel at your door.
          </p>
          <div className="ap-about-ctas">
            <button type="button" className="ap-btn ap-btn-primary" onClick={() => onNavigate("shop")}>
              Shop gifts <ArrowRightIcon size={17} strokeWidth={2} />
            </button>
            <button type="button" className="ap-btn ap-btn-ghost" onClick={() => onNavigate("upload")}>
              Upload your photo
            </button>
          </div>
        </div>
        <div className="ap-about-hero-art">
          <img src="/assets/ui/hero-1.jpg" alt="Personalised photo gifts from Amman Studios" />
          <div className="ap-about-badge">
            <MapPinIcon size={16} /> Made in Chennai
          </div>
        </div>
      </section>

      <section className="ap-wrap ap-about-block">
        <div className="ap-about-head">
          <p className="as-eyebrow">Why people choose us</p>
          <h2>What we promise with every order</h2>
        </div>
        <div className="ap-about-promises">
          {PROMISES.map(({ icon: Icon, title, text }, index) => (
            <div key={title} className="ap-about-promise" style={{ "--i": index }}>
              <span className="ap-about-icon"><Icon size={22} strokeWidth={1.7} /></span>
              <h3>{title}</h3>
              <p>{text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="ap-wrap ap-about-block">
        <div className="ap-about-head">
          <p className="as-eyebrow">What we do</p>
          <h2>One studio, three ways to help</h2>
        </div>
        <div className="ap-about-services">
          {SERVICES.map(({ icon: Icon, title, text, action, target }, index) => (
            <article key={title} className="ap-about-service" style={{ "--i": index }}>
              <span className="ap-about-icon"><Icon size={24} strokeWidth={1.7} /></span>
              <h3>{title}</h3>
              <p>{text}</p>
              <button type="button" className="ap-about-link" onClick={() => onNavigate(target)}>
                {action} <ArrowRightIcon size={15} strokeWidth={2} />
              </button>
            </article>
          ))}
        </div>
      </section>

      <section className="ap-wrap ap-about-block">
        <div className="ap-about-head">
          <p className="as-eyebrow">Made in our studio</p>
          <h2>Gifts we make every day</h2>
        </div>
        <div className="ap-about-made">
          {MADE_HERE.map((c, index) => (
            <button type="button" key={c.id} className="ap-about-made-item" style={{ "--i": index }} onClick={() => onCategoryClick(c.id)}>
              <span><img src={c.image} alt="" loading="lazy" /></span>
              {c.name}
            </button>
          ))}
        </div>
      </section>

      <section className="ap-wrap ap-about-block">
        <div className="ap-about-head">
          <p className="as-eyebrow">How it works</p>
          <h2>From your photo to your door</h2>
        </div>
        <ol className="ap-about-steps">
          {PROCESS_STEPS.map(([num, title, body], index) => (
            <li key={num} style={{ "--i": index }}>
              <span className="ap-about-step-num">{num}</span>
              <h3>{title}</h3>
              <p>{body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="ap-wrap ap-about-block">
        <div className="ap-about-visit">
          <div>
            <p className="as-eyebrow">Visit the studio</p>
            <h2>Come and say hello</h2>
            <ul>
              <li><MapPinIcon size={18} /> <span>{STUDIO_ADDRESS}</span></li>
              <li><ClockIcon size={18} /> <span>Mon–Sat, 10:00 AM – 7:30 PM</span></li>
              <li><PhoneIcon size={18} /> <a href="tel:+918682001729">+91 86820 01729</a></li>
            </ul>
          </div>
          <div className="ap-about-visit-actions">
            <a className="ap-btn ap-about-wa" href={whatsappUrl} target="_blank" rel="noreferrer">
              <WhatsAppIcon size={18} /> Chat on WhatsApp
            </a>
            <button type="button" className="ap-btn ap-btn-ghost" onClick={() => onNavigate("contact")}>
              Directions &amp; enquiries
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
