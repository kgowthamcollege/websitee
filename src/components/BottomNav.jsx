import React from "react";
import { CartIcon, ChatIcon, HomeIcon, ShopIcon, UploadIcon, UserIcon } from "./Icons";

// Signed-in customers see their Google photo on the Profile button; everyone else sees the outline icon.
function ProfileIcon({ user, ...props }) {
  if (user?.picture) {
    return <img className="as-bnav-avatar" src={user.picture} alt="" referrerPolicy="no-referrer" />;
  }
  return <UserIcon {...props} />;
}

export default function BottomNav({ cartCount, activeItem, user, onHome, onShop, onUpload, onCart, onChat, onProfile }) {
  const items = [
    { id: "home", label: "Home", icon: HomeIcon, onClick: onHome },
    { id: "shop", label: "Shop", icon: ShopIcon, onClick: onShop },
    { id: "upload", label: "Upload", icon: UploadIcon, onClick: onUpload },
    { id: "cart", label: "Cart", icon: CartIcon, onClick: onCart },
    { id: "chat", label: "Chat", icon: ChatIcon, onClick: onChat },
    { id: "profile", label: "Profile", icon: (props) => <ProfileIcon user={user} {...props} />, onClick: onProfile },
  ];

  const activeIndex = items.findIndex((item) => item.id === activeItem);

  return (
    <nav className="as-bottom-nav" aria-label="Mobile navigation">
      {/* The bubble that glides to the active item; its key restarts the hop on every move. */}
      <span
        className={`as-bnav-slot ${activeIndex < 0 ? "hidden" : ""}`}
        style={{ "--idx": Math.max(activeIndex, 0), "--count": items.length }}
        aria-hidden="true"
      >
        <span key={activeIndex} className="as-bnav-bubble" />
      </span>
      {items.map(({ id, label, icon: Icon, onClick }) => {
        const active = activeItem === id;
        return (
          <button
            key={id}
            data-item={id}
            className={`as-bnav-item ${active ? "active" : ""}`}
            onClick={onClick}
            aria-label={
              id === "cart" && cartCount > 0
                ? `${label}, ${cartCount} items`
                : id === "profile" && !user
                  ? "Profile (sign in with Google)"
                  : label
            }
            aria-current={active && id !== "cart" && id !== "chat" ? "page" : undefined}
            aria-pressed={id === "cart" || id === "chat" ? active : undefined}
          >
            <span className="as-bnav-icon">
              <Icon size={21} strokeWidth={1.9} />
              {id === "cart" && cartCount > 0 && <span key={cartCount} className="as-bnav-badge">{cartCount > 99 ? "99+" : cartCount}</span>}
            </span>
            <span className="as-bnav-label">{label}</span>
          </button>
        );
      })}
    </nav>
  );
}
