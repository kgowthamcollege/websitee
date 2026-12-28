import React, { useEffect, useState } from "react";
import { HERO_SLIDES, HOME_CATEGORIES } from "../data/constants";
import {
  ArrowRightIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  GiftIcon,
  HeartIcon,
  LockIcon,
  PrinterIcon,
  TruckIcon,
} from "../components/Icons";
const SLIDE_MS = 6000;

// Every claim here comes from the studio's own delivery and payment details.
const TRUST_POINTS = [
  { icon: TruckIcon, title: "Fast delivery", text: "48 hours in Chennai, 3–5 days across India" },
  { icon: PrinterIcon, title: "Printed in-house", text: "Made and quality-checked in our Chennai studio" },
  { icon: GiftIcon, title: "Gift wrapping", text: "Ready to give, wrapped on request" },
  { icon: LockIcon, title: "Secure payments", text: "Razorpay, UPI and WhatsApp checkout" },
];

export function SectionHead({ eyebrow, title, action, onAction }) {
  return (
    <div className="ap-section-head">
      <div>
        {eyebrow && <p className="ap-section-eyebrow">{eyebrow}</p>}
        <h2>{title}</h2>
      </div>
      {action && (
        <button type="button" className="ap-section-link" onClick={onAction}>
          {action} <ArrowRightIcon size={15} strokeWidth={2} />
        </button>
      )}
    </div>
  );
}

// The row of category tiles; clicking one opens that category's own page.
export function CategoryStrip({ activeCategory, onCategoryClick }) {
  return (
    <div id="section-categories" className="ap-wrap ap-cats">
      {HOME_CATEGORIES.map((c, index) => (
        <button
          type="button"
          key={c.id}
          style={{ "--i": index }}
          className={`ap-cat ${activeCategory === c.id ? "active" : ""}`}
          aria-pressed={activeCategory === c.id}
          onClick={() => onCategoryClick(c.id)}
        >
          <span className="ap-cat-img"><img src={c.image} alt="" loading="lazy" /></span>
          <span className="ap-cat-name">{c.name}</span>
        </button>
      ))}
    </div>
  );
}

export default function Home({ activeCategory, onCategoryClick, notice, onShopClick, onUploadClick, onNavigate }) {
  const [slide, setSlide] = useState(0);

  // Restarting the timer on every change keeps a manual click from being followed by an instant auto-advance.
  useEffect(() => {
    const t = setTimeout(() => setSlide((s) => (s + 1) % HERO_SLIDES.length), SLIDE_MS);
    return () => clearTimeout(t);
  }, [slide]);

  const go = (delta) => setSlide((s) => (s + delta + HERO_SLIDES.length) % HERO_SLIDES.length);

  return (
    <div className="ap-home">
      <div className="ap-wrap ap-hero-wrap">
        <header id="section-home" className="ap-hero">
          {HERO_SLIDES.map((s, i) => (
            <div key={s.image} className={`ap-slide ${i === slide ? "active" : ""}`} aria-hidden={i !== slide}>
              <div className="ap-slide-art" style={{ backgroundImage: `url(${s.image})` }} />
              {s.note && (
                <p className="ap-hero-note">
                  More than a gift — it's a memory <HeartIcon size={16} strokeWidth={1.8} />
                </p>
              )}
              <div className="ap-hero-content">
                <p className="ap-hero-eyebrow">{s.eyebrow}</p>
                <h1>
                  <span className="ap-hero-l1">{s.line1}</span>{" "}
                  <span className="ap-hero-l2">{s.line2}</span>
                </h1>
                <p className="ap-hero-sub">{s.sub}</p>
                <div className="ap-hero-ctas">
                  <button className="ap-btn ap-btn-primary" onClick={onShopClick} tabIndex={i === slide ? 0 : -1}>
                    Shop now <ArrowRightIcon size={17} strokeWidth={2} />
                  </button>
                  <button className="ap-btn ap-btn-ghost" onClick={onUploadClick} tabIndex={i === slide ? 0 : -1}>
                    Upload your photo
                  </button>
                </div>
              </div>
            </div>
          ))}

          <button className="ap-hero-arrow prev" aria-label="Previous slide" onClick={() => go(-1)}>
            <ChevronLeftIcon size={18} />
          </button>
          <button className="ap-hero-arrow next" aria-label="Next slide" onClick={() => go(1)}>
            <ChevronRightIcon size={18} />
          </button>
          <div className="ap-hero-dots">
            {HERO_SLIDES.map((s, i) => (
              <button
                key={s.image}
                className={i === slide ? "active" : ""}
                aria-label={`Go to slide ${i + 1}`}
                onClick={() => setSlide(i)}
              />
            ))}
          </div>
        </header>
      </div>

      <section className="ap-wrap ap-trust" aria-label="Why shop with us">
        {TRUST_POINTS.map(({ icon: Icon, title, text }, index) => (
          <div key={title} className="ap-trust-item" style={{ "--i": index }}>
            <span className="ap-trust-icon"><Icon size={22} strokeWidth={1.6} /></span>
            <div>
              <strong>{title}</strong>
              <span>{text}</span>
            </div>
          </div>
        ))}
      </section>

      <section className="ap-block">
        <div className="ap-wrap">
          <SectionHead eyebrow="Browse" title="Shop by category" action="All categories" onAction={() => onNavigate("categories")} />
        </div>
        <CategoryStrip activeCategory={activeCategory} onCategoryClick={onCategoryClick} />
        {notice && <p className="ap-wrap ap-slot-notice">{notice}</p>}
      </section>

    </div>
  );
}

// Bulk-order banner, shown once below the product grid on the home page.
export function CorporatePromo({ onClick }) {
  return (
    <section className="ap-wrap ap-block ap-promos ap-promos-single">
      <button type="button" className="ap-promo ap-promo-corporate" onClick={onClick}>
        <img src="/assets/hamper-box-opening.jpeg" alt="" loading="lazy" />
        <span className="ap-promo-text">
          <small>Bulk &amp; corporate</small>
          <strong>Gifting for teams and events</strong>
          <span>Branded pens, mugs and hampers — quoted by quantity</span>
          <em>Get a quote <ArrowRightIcon size={15} strokeWidth={2} /></em>
        </span>
      </button>
    </section>
  );
}
