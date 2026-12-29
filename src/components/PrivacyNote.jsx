import React from "react";

// One-line notice shown wherever we ask for personal details. Opens separately so a
// half-filled form is never lost.
export default function PrivacyNote({ children }) {
  return (
    <p className="as-privacy-note">
      {children} <a href="/privacy" target="_blank" rel="noreferrer">Privacy Policy</a>
    </p>
  );
}
