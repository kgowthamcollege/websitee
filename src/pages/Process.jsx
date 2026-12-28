import React, { useEffect, useState } from "react";
import { PROCESS_STEPS, TESTIMONIALS } from "../data/constants";

export default function Process() {
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setActiveIndex((current) => (current + 1) % TESTIMONIALS.length);
    }, 4200);

    return () => window.clearInterval(timer);
  }, []);

  return (
    <>
      <section id="section-process" className="as-section as-section-dark">
        <div className="as-wrap">
          <div className="as-section-head">
            <div className="as-eyebrow">How it works</div>
            <h2>From Photo to Package</h2>
          </div>
          <div className="as-process-grid">
            {PROCESS_STEPS.map(([num, title, body]) => (
              <div key={num} className="as-process-card">
                <div className="as-process-num">{num}</div>
                <h3>{title}</h3>
                <p>{body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="as-section as-section-review">
        <div className="as-wrap">
          <div className="as-section-head">
            <div className="as-eyebrow">Happy customers</div>
            <h2>What People Say</h2>
          </div>

          <div className="as-review-carousel">
            <div
              className="as-review-track"
              style={{ transform: `translateX(-${activeIndex * 100}%)` }}
            >
              {TESTIMONIALS.map(([quote, name], index) => (
                <div key={`${name}-${index}`} className="as-review-slide">
                  <div className={`as-testi-card ${index === activeIndex ? "as-testi-card--featured" : ""}`}>
                    <div className="as-testi-mark">“</div>
                    <p className="as-testi-quote">{quote}</p>
                    <div className="as-testi-name">— {name}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="as-review-nav" aria-label="Review navigation">
            {TESTIMONIALS.map(([, name], index) => (
              <button
                key={`${name}-dot`}
                type="button"
                className={`as-review-dot ${index === activeIndex ? "active" : ""}`}
                onClick={() => setActiveIndex(index)}
                aria-label={`Show review ${index + 1}`}
              />
            ))}
          </div>
        </div>
      </section>
    </>
  );
}

