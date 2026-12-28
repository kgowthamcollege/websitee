import React, { useEffect, useRef, useState } from "react";
import { motionAllowed } from "./Tilt";
import { ArrowRightIcon, ChevronLeftIcon, ChevronRightIcon } from "./Icons";

// A 3D ring of cards that slowly spins. Drag or swipe to turn it, use the arrows to step,
// and click the card in front to open it. The ring is moved with a direct style write
// each frame, so spinning never re-renders React.
export default function Showcase3D({ items, onSelect }) {
  const stageRef = useRef(null);
  const ringRef = useRef(null);
  const captionRef = useRef(null);
  const motion = useRef({ angle: 0, velocity: 0, target: null, dragging: false, hovering: false, visible: false, lastX: 0, moved: 0, front: -1 });
  const [radius, setRadius] = useState(380);
  const step = 360 / items.length;

  // The ring's radius follows the card width so the cards just touch at every screen size.
  useEffect(() => {
    function measure() {
      const card = ringRef.current?.firstElementChild;
      if (!card) return;
      const width = card.offsetWidth;
      setRadius(Math.round(width / 2 / Math.tan(Math.PI / items.length) + width * 0.55));
    }
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [items.length]);

  // Only animate while the showcase is on screen.
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => {
      motion.current.visible = entry.isIntersecting;
    });
    observer.observe(stageRef.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const autoSpin = motionAllowed();
    let frame = 0;

    function tick() {
      const m = motion.current;
      if (m.visible) {
        if (m.target !== null) {
          m.angle += (m.target - m.angle) * 0.12;
          if (Math.abs(m.target - m.angle) < 0.05) {
            m.angle = m.target;
            m.target = null;
          }
        } else if (!m.dragging) {
          m.angle += m.velocity;
          m.velocity *= 0.94;
          if (autoSpin && !m.hovering && Math.abs(m.velocity) < 0.05) m.angle -= 0.1;
        }
        // A slight downward tilt shows the ring as a 3D carousel rather than a flat row.
        ringRef.current.style.transform = `translateZ(${-radius}px) rotateX(-7deg) rotateY(${m.angle}deg)`;

        // Highlight whichever card is facing the viewer.
        const front = ((Math.round(-m.angle / step) % items.length) + items.length) % items.length;
        if (front !== m.front) {
          ringRef.current.children[m.front]?.classList.remove("is-front");
          ringRef.current.children[front]?.classList.add("is-front");
          if (captionRef.current) captionRef.current.textContent = items[front].name;
          m.front = front;
        }
      }
      frame = requestAnimationFrame(tick);
    }

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [radius, step, items]);

  // Dragging listens on the window so the pointer can leave the ring mid-drag.
  useEffect(() => {
    function move(event) {
      const m = motion.current;
      if (!m.dragging) return;
      const dx = event.clientX - m.lastX;
      m.lastX = event.clientX;
      m.moved += Math.abs(dx);
      m.angle += dx * 0.3;
      m.velocity = dx * 0.3;
    }
    function up() {
      motion.current.dragging = false;
    }
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
    };
  }, []);

  function startDrag(event) {
    const m = motion.current;
    m.dragging = true;
    m.target = null;
    m.velocity = 0;
    m.moved = 0;
    m.lastX = event.clientX;
  }

  // Turns the ring so card `index` faces the front, taking the shortest way round.
  function turnTo(index) {
    const m = motion.current;
    const goal = -index * step;
    const turns = Math.round((m.angle - goal) / 360);
    m.velocity = 0;
    m.target = goal + turns * 360;
  }

  function stepBy(delta) {
    const m = motion.current;
    turnTo(Math.round(-(m.target ?? m.angle) / step) + delta);
  }

  return (
    <div className="ap-showcase">
      <div
        ref={stageRef}
        className="ap-showcase-stage"
        onPointerDown={startDrag}
        onPointerEnter={() => (motion.current.hovering = true)}
        onPointerLeave={() => (motion.current.hovering = false)}
      >
        <div className="ap-showcase-floor" aria-hidden="true" />
        <div
          ref={ringRef}
          className="ap-showcase-ring"
          // Starting position, before the animation loop takes over.
          style={{ transform: `translateZ(${-radius}px) rotateX(-7deg) rotateY(${motion.current.angle}deg)` }}
        >
          {items.map((item, i) => (
            <button
              key={item.id}
              className="ap-showcase-card"
              style={{ transform: `rotateY(${i * step}deg) translateZ(${radius}px)` }}
              onFocus={() => turnTo(i)}
              onClick={() => {
                // A drag that ends over a card is not a click.
                if (motion.current.moved > 6) return;
                onSelect(item.id);
              }}
            >
              <span className="ap-showcase-img"><img src={item.image} alt="" draggable="false" /></span>
              <span className="ap-showcase-name">{item.name}</span>
              <span className="ap-showcase-go">Explore <ArrowRightIcon size={13} strokeWidth={2} /></span>
            </button>
          ))}
        </div>
      </div>

      <div className="ap-showcase-controls">
        <button aria-label="Turn left" onClick={() => stepBy(-1)}><ChevronLeftIcon size={18} /></button>
        <p ref={captionRef} className="ap-showcase-caption">{items[0].name}</p>
        <button aria-label="Turn right" onClick={() => stepBy(1)}><ChevronRightIcon size={18} /></button>
      </div>
    </div>
  );
}
