import React, { useEffect, useState } from "react";

const SHOW_MS = 3600; // how long the splash stays before lifting away
const EXIT_MS = 700; // length of the lift-away animation (matches the CSS)

const TITLE = "Amman Studios Gifts";

// Product photos that orbit the logo.
const ORBIT = [
  "/assets/photo-mug.jpeg",
  "/assets/custom-photo-frame.jpeg",
  "/assets/photo-cushion-cover.jpeg",
  "/assets/keychain-photo.jpeg",
  "/assets/mini-photo-book.jpeg",
  "/assets/pen-stand.jpeg",
];

function reducedMotion() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

// Opening screen: logo, orbiting gifts and the shop name, then it lifts away to reveal the site.
export default function Splash({ hidden, onDone }) {
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    if (hidden) return undefined;
    const t = setTimeout(() => setLeaving(true), reducedMotion() ? 1200 : SHOW_MS);
    return () => clearTimeout(t);
  }, [hidden]);

  useEffect(() => {
    if (!leaving) return undefined;
    const t = setTimeout(onDone, reducedMotion() ? 0 : EXIT_MS);
    return () => clearTimeout(t);
  }, [leaving, onDone]);

  if (hidden) return null;

  return (
    <div className={`as-splash2 ${leaving ? "is-leaving" : ""}`} style={{ "--show": `${SHOW_MS}ms` }} role="status" aria-label="Loading Amman Studios Gifts">
      <span className="as-splash2-blob b1" aria-hidden="true" />
      <span className="as-splash2-blob b2" aria-hidden="true" />
      <span className="as-splash2-blob b3" aria-hidden="true" />

      <div className="as-splash2-stage" aria-hidden="true">
        <div className="as-splash2-orbit">
          {ORBIT.map((src, i) => (
            <span key={src} className="as-splash2-gift" style={{ "--i": i, "--n": ORBIT.length }}>
              <img src={src} alt="" />
            </span>
          ))}
        </div>
        <div className="as-splash2-logo">
          <span className="as-splash2-ring" />
          <span className="as-splash2-ring r2" />
          <img src="/assets/logo-mark.png" alt="" />
        </div>
      </div>

      <h1 className="as-splash2-title">
        {TITLE.split("").map((ch, i) => (
          <span key={i} style={{ "--i": i }}>{ch === " " ? "\u00A0" : ch}</span>
        ))}
      </h1>
      <p className="as-splash2-tag">Your photos, turned into keepsakes</p>

      <div className="as-splash2-progress" aria-hidden="true"><span /></div>

    </div>
  );
}
