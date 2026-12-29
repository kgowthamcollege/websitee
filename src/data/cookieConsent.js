import { useSyncExternalStore } from "react";

// The visitor's cookie choice: "all", "essential" or "" (not chosen yet). Used by the website and
// the Android app (which shows the website). Sign-in and this choice itself are essential; the
// wishlist, recent order IDs and the embedded Google map are optional.
const CHOICE_KEY = "amman-studios-cookies";
const OPTIONAL_KEYS = ["wishlist", "amman-studios-orders"];

function readChoice() {
  try {
    const saved = localStorage.getItem(CHOICE_KEY);
    return saved === "all" || saved === "essential" ? saved : "";
  } catch {
    return "";
  }
}

let choice = readChoice();
// Optional values set during this visit. Without consent they live only here, until the page closes.
const memory = new Map();
const listeners = new Set();

function store(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Works for this visit only if storage is unavailable.
  }
}

export function getOptional(key) {
  if (memory.has(key)) return memory.get(key);
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function setOptional(key, value) {
  memory.set(key, value);
  if (choice === "all") store(key, value);
}

export function setCookieChoice(next) {
  choice = next;
  store(CHOICE_KEY, next);
  OPTIONAL_KEYS.forEach((key) => {
    const value = getOptional(key);
    if (value === null) return;
    memory.set(key, value);
    if (next === "all") {
      store(key, value);
      return;
    }
    try {
      localStorage.removeItem(key);
    } catch {
      // Nothing saved if storage is unavailable.
    }
  });
  listeners.forEach((listener) => listener());
}

export function useCookieChoice() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => choice
  );
}
