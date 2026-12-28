import React, { useEffect, useMemo, useState } from "react";
import { GALLERY_CATEGORIES, WHATSAPP_NUMBER } from "../data/constants";
import { ArrowRightIcon, ChevronLeftIcon, ChevronRightIcon, CloseIcon, ImageIcon, WhatsAppIcon } from "../components/Icons";

// Event types in a sensible order: the suggested ones first, then any the admin has typed in.
export function galleryCategoryNames(photos) {
  const names = [...GALLERY_CATEGORIES];
  photos.forEach((p) => {
    if (p.category && !names.some((n) => n.toLowerCase() === p.category.toLowerCase())) names.push(p.category);
  });
  return names;
}

// Full-screen photo viewer with previous/next, keyboard arrows, Esc and swipe.
function Lightbox({ photos, index, onClose, onMove }) {
  const photo = photos[index];
  const [touchX, setTouchX] = useState(null);

  useEffect(() => {
    function onKey(event) {
      if (event.key === "Escape") onClose();
      if (event.key === "ArrowRight") onMove(1);
      if (event.key === "ArrowLeft") onMove(-1);
    }
    window.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [onClose, onMove]);

  if (!photo) return null;

  return (
    <div
      className="ap-lightbox"
      role="dialog"
      aria-modal="true"
      aria-label={photo.title || photo.category}
      onClick={onClose}
      onTouchStart={(e) => setTouchX(e.touches[0].clientX)}
      onTouchEnd={(e) => {
        if (touchX === null) return;
        const dx = e.changedTouches[0].clientX - touchX;
        if (Math.abs(dx) > 50) onMove(dx < 0 ? 1 : -1);
        setTouchX(null);
      }}
    >
      <button type="button" className="ap-lightbox-close" aria-label="Close" onClick={onClose}><CloseIcon size={22} /></button>
      {photos.length > 1 && (
        <>
          <button type="button" className="ap-lightbox-nav prev" aria-label="Previous photo" onClick={(e) => { e.stopPropagation(); onMove(-1); }}>
            <ChevronLeftIcon size={26} />
          </button>
          <button type="button" className="ap-lightbox-nav next" aria-label="Next photo" onClick={(e) => { e.stopPropagation(); onMove(1); }}>
            <ChevronRightIcon size={26} />
          </button>
        </>
      )}
      <figure className="ap-lightbox-figure" onClick={(e) => e.stopPropagation()}>
        <img key={photo.id} src={photo.image} alt={photo.title || `${photo.category} photo`} />
        <figcaption>
          <span className="ap-lightbox-cat">{photo.category}</span>
          {photo.title && <strong>{photo.title}</strong>}
          <small>{index + 1} / {photos.length}</small>
        </figcaption>
      </figure>
    </div>
  );
}

export default function Gallery({ photos, onNavigate }) {
  const [filter, setFilter] = useState("All");
  const [openIndex, setOpenIndex] = useState(null);

  const categories = useMemo(() => galleryCategoryNames(photos).filter((name) => photos.some((p) => p.category.toLowerCase() === name.toLowerCase())), [photos]);
  const shown = filter === "All" ? photos : photos.filter((p) => p.category.toLowerCase() === filter.toLowerCase());

  // Drop a filter whose photos have all been removed.
  useEffect(() => {
    if (filter !== "All" && !categories.some((c) => c.toLowerCase() === filter.toLowerCase())) setFilter("All");
  }, [categories, filter]);

  const move = React.useCallback((delta) => setOpenIndex((i) => (i === null ? i : (i + delta + shown.length) % shown.length)), [shown.length]);
  const close = React.useCallback(() => setOpenIndex(null), []);

  const whatsappUrl = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent("Hi Amman Studios, I'd like to book photography for my event.")}`;

  return (
    <div className="ap-gallery">
      <header className="ap-wrap ap-gallery-intro">
        <p className="as-eyebrow">Photo gallery</p>
        <h1>Moments we've captured</h1>
        <p>Weddings, receptions, birthdays and more, photographed by our studio. Tap any photo to see it full size.</p>
      </header>

      {photos.length === 0 ? (
        <div className="ap-wrap">
          <div className="ap-gallery-empty">
            <span className="ap-about-icon"><ImageIcon size={26} strokeWidth={1.7} /></span>
            <h2>Our gallery is coming soon</h2>
            <p>We're adding photos from our recent events. Want us to photograph yours?</p>
            <a className="ap-btn ap-about-wa" href={whatsappUrl} target="_blank" rel="noreferrer">
              <WhatsAppIcon size={18} /> Ask on WhatsApp
            </a>
          </div>
        </div>
      ) : (
        <>
          <nav className="ap-wrap ap-gallery-filters" aria-label="Filter photos by event">
            {["All", ...categories].map((name, index) => {
              const count = name === "All" ? photos.length : photos.filter((p) => p.category.toLowerCase() === name.toLowerCase()).length;
              return (
                <button
                  type="button"
                  key={name}
                  style={{ "--i": index }}
                  className={filter === name ? "active" : ""}
                  aria-pressed={filter === name}
                  onClick={() => setFilter(name)}
                >
                  {name} <span>{count}</span>
                </button>
              );
            })}
          </nav>

          <div className="ap-wrap">
            <div className="ap-gallery-grid" key={filter}>
              {shown.map((photo, index) => (
                <button
                  type="button"
                  key={photo.id}
                  className="ap-gallery-item"
                  style={{ "--i": Math.min(index, 12) }}
                  onClick={() => setOpenIndex(index)}
                  aria-label={`Open ${photo.title || photo.category} photo`}
                >
                  <img src={photo.image} alt={photo.title || `${photo.category} photo`} loading="lazy" />
                  <span className="ap-gallery-caption">
                    <small>{photo.category}</small>
                    {photo.title && <strong>{photo.title}</strong>}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </>
      )}

      <section className="ap-wrap ap-gallery-cta">
        <div>
          <h2>Planning a wedding, reception or birthday?</h2>
          <p>Book our studio to capture it, then turn your favourite shots into frames, albums and gifts.</p>
        </div>
        <button type="button" className="ap-btn ap-btn-primary" onClick={() => onNavigate("contact")}>
          Book your event <ArrowRightIcon size={17} strokeWidth={2} />
        </button>
      </section>

      {openIndex !== null && <Lightbox photos={shown} index={openIndex} onClose={close} onMove={move} />}
    </div>
  );
}

// Home page teaser: the latest photos with a link to the full gallery.
export function GalleryTeaser({ photos, onOpen, onBook }) {
  // Before any photos are uploaded, invite visitors to book instead of showing an empty grid.
  if (!photos.length) {
    return (
      <section className="ap-wrap ap-block ap-gallery-teaser">
        <div className="ap-section-head">
          <div>
            <p className="ap-section-eyebrow">Photo gallery</p>
            <h2>Moments we've captured</h2>
          </div>
        </div>
        <div className="ap-gallery-teaser-empty">
          <span className="ap-about-icon"><ImageIcon size={26} strokeWidth={1.7} /></span>
          <div>
            <h3>Wedding, reception and birthday photos coming soon</h3>
            <p>We're adding photos from our recent events. Planning one of your own? Let us capture it.</p>
          </div>
          <button type="button" className="ap-btn ap-btn-primary" onClick={onBook}>
            Book your event <ArrowRightIcon size={17} strokeWidth={2} />
          </button>
        </div>
      </section>
    );
  }
  return (
    <section className="ap-wrap ap-block ap-gallery-teaser">
      <div className="ap-section-head">
        <div>
          <p className="ap-section-eyebrow">From our studio</p>
          <h2>Moments we've captured</h2>
        </div>
        <button type="button" className="ap-section-link" onClick={onOpen}>
          View gallery <ArrowRightIcon size={15} strokeWidth={2} />
        </button>
      </div>
      <div className="ap-gallery-teaser-grid">
        {photos.slice(0, 6).map((photo, index) => (
          <button type="button" key={photo.id} className="ap-gallery-item" style={{ "--i": index }} onClick={onOpen} aria-label="Open the photo gallery">
            <img src={photo.image} alt={photo.title || `${photo.category} photo`} loading="lazy" />
            <span className="ap-gallery-caption"><small>{photo.category}</small>{photo.title && <strong>{photo.title}</strong>}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
