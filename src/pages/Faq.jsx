import React from "react";
import { FAQS } from "../data/constants";
import { ChevronDownIcon } from "../components/Icons";

export default function Faq({ openIndex, onToggle }) {
  return (
    <section id="section-faq" className="as-section">
      <div className="as-wrap">
        <div className="as-section-head">
          <div className="as-eyebrow">Good to know</div>
          <h2>Frequently Asked Questions</h2>
        </div>
        <div className="as-faq-list">
          {FAQS.map((f, i) => (
            <div key={i} className={`as-faq-item ${openIndex === i ? "open" : ""}`}>
              <button className="as-faq-q" onClick={() => onToggle(i)} aria-expanded={openIndex === i}>
                {f.q}
                <span className="as-plus"><ChevronDownIcon size={18} /></span>
              </button>
              {openIndex === i && (
                <div className="as-faq-a">
                  <p>{f.a}</p>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

