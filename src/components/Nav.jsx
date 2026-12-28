import React, { useState } from "react";
import GoogleSignIn from "./GoogleSignIn";
import { HOME_NAV_LINKS } from "../data/constants";
import { CartIcon, HeartIcon, PhoneIcon, SearchIcon, TruckIcon } from "./Icons";

export default function Nav({
  user,
  onSignIn,
  onSignOut,
  onProfileClick,
  sidebarOpen,
  onToggleSidebar,
  cartCount,
  wishlistCount,
  bump,
  activeLink,
  onNavClick,
  onSearch,
  onWishlistClick,
  onTrackClick,
  onCartClick,
  onLogoClick,
  chatOpen,
  onChatClick,
}) {
  const [query, setQuery] = useState("");

  function submitSearch(event) {
    event.preventDefault();
    onSearch(query.trim());
  }

  return (
    <header className="ap-nav">
      <div className="ap-announce">
        <div className="ap-announce-inner">
          <span className="ap-announce-msg">
            <TruckIcon size={15} strokeWidth={1.8} /> 48-hour delivery in Chennai · 3–5 days across India
          </span>
          <span className="ap-announce-links">
            <a href="tel:+918682001729"><PhoneIcon size={13} strokeWidth={1.8} /> +91 86820 01729</a>
            <a
              href="#"
              onClick={(e) => {
                e.preventDefault();
                onTrackClick();
              }}
            >
              Track order
            </a>
          </span>
        </div>
      </div>

      <div className="ap-nav-inner">
        <button
          className={`as-sidebar-toggle ap-nav-burger ${sidebarOpen ? "active" : ""}`}
          aria-label="Menu"
          aria-expanded={sidebarOpen}
          aria-controls="site-sidebar"
          onClick={onToggleSidebar}
        >
          <span /><span /><span />
        </button>

        <a
          href="#"
          className="ap-logo"
          onClick={(e) => {
            e.preventDefault();
            onLogoClick();
          }}
        >
          <img src="/assets/logo-full.png" alt="Amman Digital Studio Gifts" className="ap-logo-img" />
        </a>

        <nav className="ap-nav-links" aria-label="Main">
          {HOME_NAV_LINKS.map((l) => (
            <a
              key={l.id}
              href="#"
              className={activeLink === l.id ? "active" : ""}
              aria-current={activeLink === l.id ? "page" : undefined}
              onClick={(e) => {
                e.preventDefault();
                onNavClick(l.id);
              }}
            >
              {l.label}
            </a>
          ))}
          {/* Opens the chat assistant (phones use Chat in the bottom menu instead). */}
          <a
            href="#"
            className={chatOpen ? "active" : ""}
            aria-pressed={chatOpen}
            onClick={(e) => {
              e.preventDefault();
              onChatClick();
            }}
          >
            Chat
          </a>
        </nav>

        <form className="ap-search" onSubmit={submitSearch} role="search">
          <SearchIcon size={17} className="ap-search-lead" />
          <input
            type="search"
            placeholder="Search mugs, frames, cushions…"
            aria-label="Search photo gifts"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </form>

        <div className="ap-nav-icons">
          <button className="ap-icon-btn ap-hide-sm" aria-label="Track order" title="Track order" onClick={onTrackClick}>
            <TruckIcon size={22} />
          </button>
          <button className="ap-icon-btn ap-hide-sm" aria-label="Wishlist" title="Wishlist" onClick={onWishlistClick}>
            <HeartIcon size={22} />
            {wishlistCount > 0 && <span className="ap-badge">{wishlistCount}</span>}
          </button>
          <GoogleSignIn user={user} onSignIn={onSignIn} onSignOut={onSignOut} onProfile={onProfileClick} />
          <button className="ap-icon-btn ap-cart-btn" onClick={onCartClick} aria-label={`Cart, ${cartCount} item${cartCount === 1 ? "" : "s"}`} title="Cart">
            <CartIcon size={22} />
            {cartCount > 0 && <span className={`ap-badge ${bump ? "pop" : ""}`}>{cartCount}</span>}
          </button>
        </div>
      </div>
    </header>
  );
}
