import React, { useRef, useState } from "react";
import { HERO_SLIDES, HOME_CATEGORIES, PRODUCTS, currency } from "../data/constants";
import {
  ArrowRightIcon,
  GiftIcon,
  LockIcon,
  PrinterIcon,
  TruckIcon,
  UploadIcon,
} from "../components/Icons";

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

// The banner. Each slide moves on when its tab's progress bar finishes filling (see .ap-hero-tab in
// theme.css), so pausing the bar (hover, keyboard focus) pauses the slides, and people who prefer
// reduced motion only change slides themselves.
function Hero({ onShopClick, onUploadClick, onCategoryClick }) {
  const [slide, setSlide] = useState(0);
  const touchStart = useRef(null);
  const go = (delta) => setSlide((s) => (s + delta + HERO_SLIDES.length) % HERO_SLIDES.length);

  function endSwipe(event) {
    const start = touchStart.current;
    touchStart.current = null;
    if (!start) return;
    const dx = event.changedTouches[0].clientX - start.x;
    const dy = event.changedTouches[0].clientY - start.y;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.5) go(dx < 0 ? 1 : -1);
  }

  return (
    <header
      id="section-home"
      className="ap-hero"
      onTouchStart={(e) => { touchStart.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }; }}
      onTouchEnd={endSwipe}
    >
      {HERO_SLIDES.map((s, i) => {
        const Heading = i === 0 ? "h1" : "h2";
        const product = PRODUCTS.find((p) => p.id === s.product);
        return (
          <div key={s.tab} className={`ap-slide ${i === slide ? "active" : ""}`} aria-hidden={i !== slide}>
            <div className="ap-hero-content">
              <p className="ap-hero-eyebrow">{s.eyebrow}</p>
              <Heading className="ap-hero-title">
                <span>{s.line1}</span> <span className="ap-hero-accent">{s.line2}</span>
              </Heading>
              <p className="ap-hero-sub">{s.sub}</p>
              <div className="ap-hero-ctas">
                <button type="button" className="ap-btn ap-btn-primary" onClick={() => (s.category ? onCategoryClick(s.category) : onShopClick())}>
                  {s.cta} <ArrowRightIcon size={17} strokeWidth={2} />
                </button>
                <button type="button" className="ap-btn ap-btn-ghost" onClick={onUploadClick}>
                  <UploadIcon size={17} strokeWidth={2} /> Upload photo
                </button>
              </div>
            </div>
            <div className="ap-hero-art">
              <img src={s.image} alt={s.alt} style={{ objectPosition: s.focus }} />
              {product && <p className="ap-hero-price">{product.name} <strong>{currency(product.price)}</strong></p>}
            </div>
          </div>
        );
      })}
      <div className="ap-hero-tabs" role="group" aria-label="Choose a slide">
        {HERO_SLIDES.map((s, i) => (
          <button type="button" key={s.tab} className={`ap-hero-tab ${i === slide ? "active" : ""}`} aria-pressed={i === slide} onClick={() => setSlide(i)}>
            <span className="ap-hero-bar"><i onAnimationEnd={() => go(1)} /></span>
            {s.tab}
          </button>
        ))}
      </div>
    </header>
  );
}

export default function Home({ activeCategory, onCategoryClick, notice, onShopClick, onUploadClick, onNavigate }) {
  return (
    <div className="ap-home">
      <div className="ap-wrap ap-hero-wrap">
        <Hero onShopClick={onShopClick} onUploadClick={onUploadClick} onCategoryClick={onCategoryClick} />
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
