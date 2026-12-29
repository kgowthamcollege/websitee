import React from "react";
import { setCookieChoice, useCookieChoice } from "../data/cookieConsent";

// Shown until the visitor chooses, and again from "Cookie settings" (`reopened`).
export default function CookieBanner({ hidden, reopened, onDone, onPrivacy }) {
  const choice = useCookieChoice();
  if (hidden || (choice && !reopened)) return null;

  function choose(next) {
    setCookieChoice(next);
    onDone();
  }

  return (
    <section className="as-cookie" aria-labelledby="as-cookie-title">
      <div className="as-cookie-text">
        <strong id="as-cookie-title">Cookies and your privacy</strong>
        <p>
          We use essential storage to keep you signed in. With your OK, we also remember your wishlist and recent
          orders on this device and show Google Maps, which may set Google cookies. We don't use advertising cookies.{" "}
          <a
            href="/privacy"
            onClick={(e) => {
              e.preventDefault();
              onPrivacy();
            }}
          >
            Privacy &amp; cookie policy
          </a>
        </p>
        {choice && <p>Current choice: <b>{choice === "all" ? "Accept all" : "Essential only"}</b></p>}
      </div>
      <div className="as-cookie-actions">
        <button type="button" onClick={() => choose("essential")}>Essential only</button>
        <button type="button" onClick={() => choose("all")}>Accept all</button>
      </div>
    </section>
  );
}
