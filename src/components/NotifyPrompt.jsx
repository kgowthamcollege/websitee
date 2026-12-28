import React, { useEffect, useState } from "react";
import { notificationPermission } from "../data/pushNotifications";
import { CloseIcon } from "./Icons";

const DISMISS_KEY = "notify-prompt-dismissed";
const SHOW_AFTER_MS = 6000; // let visitors look around first
const ASK_AGAIN_AFTER_DAYS = 7; // after "Not now"

function recentlyDismissed() {
  try {
    const at = Number(localStorage.getItem(DISMISS_KEY) || 0);
    return Date.now() - at < ASK_AGAIN_AFTER_DAYS * 24 * 60 * 60 * 1000;
  } catch {
    return false;
  }
}

// Small card inviting visitors to turn on alerts for new products and offers.
// Tapping "Allow" shows the browser's (or phone's) own permission prompt.
export default function NotifyPrompt({ hidden, onAllow }) {
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (hidden || recentlyDismissed()) return undefined;
    let active = true;
    const timer = setTimeout(async () => {
      const permission = await notificationPermission().catch(() => "unsupported");
      if (active && permission === "default") setVisible(true);
    }, SHOW_AFTER_MS);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [hidden]);

  function dismiss() {
    try {
      localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {
      // Not remembered on this visit if storage is unavailable.
    }
    setVisible(false);
  }

  async function allow() {
    setBusy(true);
    setMessage("");
    try {
      const result = await onAllow();
      if (result === "granted") {
        setVisible(false);
      } else if (result === "denied") {
        setMessage("Notifications are blocked. You can turn them on in your browser's site settings.");
      } else {
        dismiss();
      }
    } catch (error) {
      setMessage(`Could not turn on notifications: ${error.message}`);
    } finally {
      setBusy(false);
    }
  }

  if (hidden || !visible) return null;

  return (
    <div className="as-notify-prompt" role="dialog" aria-labelledby="as-notify-title" aria-describedby="as-notify-text">
      <button type="button" className="as-notify-close" aria-label="Close" onClick={dismiss}>
        <CloseIcon size={16} />
      </button>
      <span className="as-notify-bell" aria-hidden="true">🔔</span>
      <div className="as-notify-body">
        <strong id="as-notify-title">Get notified about new gifts and offers</strong>
        <p id="as-notify-text">Be the first to hear about new products, festival offers and discounts. No spam.</p>
        {message && <p className="as-notify-msg" role="alert">{message}</p>}
        <div className="as-notify-actions">
          <button type="button" className="as-notify-allow" onClick={allow} disabled={busy}>
            {busy ? "Turning on…" : "Allow"}
          </button>
          <button type="button" className="as-notify-later" onClick={dismiss}>Not now</button>
        </div>
      </div>
    </div>
  );
}
