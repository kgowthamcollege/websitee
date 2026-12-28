import React, { useEffect, useRef } from "react";

// 3D effects only run for a mouse/trackpad and when the visitor hasn't asked for reduced motion.
export function motionAllowed() {
  return typeof window !== "undefined" && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function canTilt() {
  return motionAllowed() && window.matchMedia("(hover: hover) and (pointer: fine)").matches;
}

// A card that tilts toward the pointer in 3D, with a moving glare and shadow.
// Values go straight into CSS variables, so moving the mouse never re-renders React.
export function Tilt({ as: Tag = "div", className = "", max = 8, children, ...rest }) {
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || !canTilt()) return undefined;
    let frame = 0;

    function move(event) {
      const box = el.getBoundingClientRect();
      const x = (event.clientX - box.left) / box.width;
      const y = (event.clientY - box.top) / box.height;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        el.classList.add("is-tilting");
        el.style.setProperty("--rx", `${((0.5 - y) * max * 2).toFixed(2)}deg`);
        el.style.setProperty("--ry", `${((x - 0.5) * max * 2).toFixed(2)}deg`);
        el.style.setProperty("--gx", `${(x * 100).toFixed(1)}%`);
        el.style.setProperty("--gy", `${(y * 100).toFixed(1)}%`);
        el.style.setProperty("--sx", `${((0.5 - x) * 22).toFixed(1)}px`);
        el.style.setProperty("--sy", `${(12 + (0.5 - y) * 10).toFixed(1)}px`);
      });
    }

    function leave() {
      cancelAnimationFrame(frame);
      el.classList.remove("is-tilting");
      ["--rx", "--ry", "--sx", "--sy"].forEach((name) => el.style.removeProperty(name));
    }

    el.addEventListener("pointermove", move);
    el.addEventListener("pointerleave", leave);
    return () => {
      cancelAnimationFrame(frame);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerleave", leave);
    };
  }, [max]);

  return (
    <Tag ref={ref} className={`ap-tilt ${className}`} {...rest}>
      {children}
      <span className="ap-tilt-glare" aria-hidden="true" />
    </Tag>
  );
}

// Adds "is-in" once the element scrolls into view, so its children can flip in.
// Content stays visible if this never runs (no JS, or no IntersectionObserver).
export function useReveal() {
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || !motionAllowed() || !("IntersectionObserver" in window)) return undefined;
    el.classList.add("ap-reveal-ready");
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          el.classList.add("is-in");
          observer.disconnect();
        }
      },
      { threshold: 0.15 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return ref;
}

// Sets --hx/--hy (-1 to 1) on an element from the pointer position, for layered parallax.
export function useParallax() {
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || !canTilt()) return undefined;
    let frame = 0;

    function move(event) {
      const box = el.getBoundingClientRect();
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        el.style.setProperty("--hx", (((event.clientX - box.left) / box.width) * 2 - 1).toFixed(3));
        el.style.setProperty("--hy", (((event.clientY - box.top) / box.height) * 2 - 1).toFixed(3));
      });
    }

    function leave() {
      cancelAnimationFrame(frame);
      el.style.setProperty("--hx", "0");
      el.style.setProperty("--hy", "0");
    }

    el.addEventListener("pointermove", move);
    el.addEventListener("pointerleave", leave);
    return () => {
      cancelAnimationFrame(frame);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerleave", leave);
    };
  }, []);

  return ref;
}
