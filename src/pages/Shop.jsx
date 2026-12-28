import React, { useState } from "react";
import { createPortal } from "react-dom";
import { PRODUCTS, FRAME_SIZES, KEYCHAIN_SHAPES, PEN_COLORS, PEN_DETAILS, PEN_NAME_MAX, WHATSAPP_NUMBER, categoryOf, currency } from "../data/constants";
import { HeartIcon, WhatsAppIcon } from "../components/Icons";
import { useReveal } from "../components/Tilt";

const KEYCHAIN_IMAGE_SIZE = 736;

function shapeThumbStyle(image, { cx, cy, s }) {
  const range = KEYCHAIN_IMAGE_SIZE - s;
  return {
    backgroundImage: `url(${image})`,
    backgroundSize: `${(KEYCHAIN_IMAGE_SIZE / s) * 100}%`,
    backgroundPosition: `${((cx - s / 2) / range) * 100}% ${((cy - s / 2) / range) * 100}%`,
  };
}

export default function Shop({ category, extraProducts = [], onAddToCart, selectedFrame, onSelectFrame, onAddFrame, wishlist = [], onToggleWishlist, onlyIds }) {
  const [shapeProduct, setShapeProduct] = useState(null);
  const gridRef = useReveal();

  const [penProduct, setPenProduct] = useState(null);
  const [penColor, setPenColor] = useState(null);

  function handleAdd(p) {
    if (p.id === "keychain") setShapeProduct(p);
    else if (p.id === "pen") openPen(p);
    else onAddToCart(p);
  }

  const [penName, setPenName] = useState("");

  function openPen(p) {
    setPenColor(null);
    setPenName("");
    setPenProduct(p);
  }

  function addPen(event) {
    event.preventDefault();
    const text = penName.trim();
    if (!penColor || !text) return;
    onAddToCart({
      ...penProduct,
      id: `pen-${penColor.id}-${text.toLowerCase()}`,
      name: `${penProduct.name} (${penColor.name}) — Name: ${text}`,
      image: penColor.image,
    });
    setPenProduct(null);
  }

  // A category with `all` set lists every product (used for the home page's combined grid).
  // `onlyIds` (the wishlist page) lists just those products, whatever their category.
  const products = [...PRODUCTS, ...extraProducts].filter((p) =>
    onlyIds ? onlyIds.includes(p.id) : category.all || categoryOf(p) === category.id
  );
  const isEmpty = !products.length && !category.frame;

  function chooseShape(shape) {
    onAddToCart({ ...shapeProduct, id: `keychain-${shape.id}`, name: `${shapeProduct.name} (${shape.name})` });
    setShapeProduct(null);
  }

  return (
    <section id={`section-shop-${category.id}`} className="ap-wrap ap-slot">
      {category.name && (
        <div className="ap-section-head">
          <div><h2>{category.name}</h2></div>
        </div>
      )}

      {isEmpty && (
        <div className="ap-slot-empty">
          <p>{category.name} are made to order. Message us on WhatsApp with your photo and we'll send you a price.</p>
          <a href={`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(`Hi Amman Studios! I'd like to order ${category.name}.`)}`} target="_blank" rel="noreferrer">
            <WhatsAppIcon size={17} /> Ask on WhatsApp
          </a>
        </div>
      )}

      {products.length > 0 && (
        <div className="ap-product-grid" ref={gridRef}>
          {products.map((p, index) => (
            <article key={p.id} className="ap-product" style={{ "--i": index }}>
              <div
                className="ap-product-img ap-product-img-contain"
                style={{ cursor: p.id === "pen" ? "pointer" : undefined }}
                onClick={p.id === "pen" ? () => openPen(p) : undefined}
              >
                {p.image && <img src={p.image} alt={p.name} loading="lazy" />}
                {onToggleWishlist && (
                  <button
                    type="button"
                    className={`ap-like ${wishlist.includes(p.id) ? "liked" : ""}`}
                    aria-label={wishlist.includes(p.id) ? `Remove ${p.name} from wishlist` : `Add ${p.name} to wishlist`}
                    aria-pressed={wishlist.includes(p.id)}
                    onClick={(event) => {
                      event.stopPropagation();
                      onToggleWishlist(p.id);
                    }}
                  >
                    <HeartIcon size={17} strokeWidth={2} filled={wishlist.includes(p.id)} />
                  </button>
                )}
              </div>
              <div className="ap-product-body">
                <p className="ap-product-size">{p.cat}</p>
                <h3>{p.name}</h3>
                <div className="ap-price-row">
                  <span className="ap-price">{currency(p.price)}</span>
                </div>
                <button className="ap-add" onClick={() => handleAdd(p)}>
                  {p.id === "keychain" ? "Choose shape" : p.id === "pen" ? "Choose colour" : "Add to cart"}
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {category.frame && (
        <div className="as-product-grid as-frame-grid" style={{ marginTop: products.length ? 20 : 0 }}>
          <div className="as-gift-card as-frame-card">
            <div className="as-gift-photo">
              <img src="/assets/custom-photo-frame.jpeg" alt="Custom photo frame" />
            </div>
            <div className="as-gift-body">
              <div className="as-gift-cat">Wall Art</div>
              <h3>Custom Photo Frame — Choose a Size</h3>
              <div className="as-frame-size-grid">
                {FRAME_SIZES.map((fs) => (
                  <button
                    key={fs.size}
                    className={`as-size-btn ${selectedFrame?.size === fs.size ? "active" : ""}`}
                    onClick={() => onSelectFrame(fs)}
                  >
                    {fs.size}
                  </button>
                ))}
              </div>
              {selectedFrame && (
                <div className="as-frame-price-display">
                  <button className="as-fp-close" onClick={() => onSelectFrame(null)} aria-label="Clear size">✕</button>
                  <div className="as-fp-col">
                    <div className="as-fp-label">Frame Only</div>
                    <div className="as-fp-amount">
                      {selectedFrame.frame != null ? currency(selectedFrame.frame) : "—"}
                    </div>
                    {selectedFrame.frame != null && (
                      <button className="as-add-btn" onClick={() => onAddFrame("frame")}>Add to cart</button>
                    )}
                  </div>
                  <div className="as-fp-col">
                    <div className="as-fp-label">Glass + Frame</div>
                    <div className="as-fp-amount">
                      {selectedFrame.glass != null ? currency(selectedFrame.glass) : "—"}
                    </div>
                    {selectedFrame.glass != null && (
                      <button className="as-add-btn" onClick={() => onAddFrame("glass")}>Add to cart</button>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {shapeProduct && createPortal(
        <div className="as-customer-modal-overlay" onClick={() => setShapeProduct(null)}>
          <div
            className="as-customer-modal as-shape-modal"
            onClick={(event) => event.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="as-shape-modal-title"
          >
            <p className="as-eyebrow">{shapeProduct.name} — {currency(shapeProduct.price)}</p>
            <h2 id="as-shape-modal-title">Choose your keychain shape</h2>
            <div className="as-shape-grid">
              {KEYCHAIN_SHAPES.map((shape) => (
                <button key={shape.id} type="button" className="as-shape-btn" onClick={() => chooseShape(shape)}>
                  <span className="as-shape-thumb" style={shapeThumbStyle(shapeProduct.image, shape)} />
                  {shape.name}
                </button>
              ))}
            </div>
            <div className="as-customer-modal-actions">
              <button type="button" onClick={() => setShapeProduct(null)}>Cancel</button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {penProduct && createPortal(
        <div className="as-customer-modal-overlay" onClick={() => setPenProduct(null)}>
          <form
            className="as-customer-modal as-shape-modal"
            onClick={(event) => event.stopPropagation()}
            onSubmit={addPen}
            role="dialog"
            aria-modal="true"
            aria-labelledby="as-pen-modal-title"
          >
            <p className="as-eyebrow">{penProduct.name} — {currency(penProduct.price)}</p>
            <h2 id="as-pen-modal-title">Choose your pen colour</h2>
            <div className="as-pen-color-grid">
              {PEN_COLORS.map((color) => (
                <button
                  key={color.id}
                  type="button"
                  className={`as-shape-btn ${penColor?.id === color.id ? "active" : ""}`}
                  aria-pressed={penColor?.id === color.id}
                  onClick={() => setPenColor(color)}
                >
                  <img className="as-pen-thumb" src={color.image} alt={`${color.name} pen`} />
                  {color.name}
                </button>
              ))}
            </div>
            <label className="as-pen-name-label">
              Name to print on the pen
              <input
                type="text"
                value={penName}
                onChange={(event) => setPenName(event.target.value)}
                maxLength={PEN_NAME_MAX}
                placeholder="e.g. Brave Enterprises"
                required
              />
              <span className="as-pen-name-count">{penName.length}/{PEN_NAME_MAX}</span>
            </label>
            {penColor && (
              <div className="as-pen-details">
                <h3>{penProduct.name} — {penColor.name}</h3>
                <div className="as-gift-price">{currency(penProduct.price)}</div>
                <ul>
                  {PEN_DETAILS.map((line) => <li key={line}>{line}</li>)}
                </ul>
              </div>
            )}
            <div className="as-customer-modal-actions">
              <button type="button" onClick={() => setPenProduct(null)}>Cancel</button>
              <button type="submit" disabled={!penColor || !penName.trim()}>Add to cart</button>
            </div>
          </form>
        </div>,
        document.body
      )}
    </section>
  );
}
