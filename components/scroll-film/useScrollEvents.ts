"use client";

import { useEffect, useRef } from "react";

export type ScrollEvents = {
  /** Fires with true once the page is scrolled past 10px, false back at the top. */
  pastTop?: (past: boolean) => void;
  /** 80px of scrolling down in one direction (wide screens with a mouse or trackpad only). */
  collapse?: () => void;
  /** 30px of scrolling up, the top 80px, or the screen getting narrow. */
  expand?: () => void;
};

const TOP = 10;
const DOWN = 80;
const UP = 30;

/**
 * Scroll state for the header: past-top, collapse and expand.
 * The distance travelled resets whenever the direction flips, so small
 * trackpad jitters never toggle the header. Lenis scrolls the window, so the
 * native scroll event sees every smoothed frame. Collapse is disabled below
 * `minWidth` and on touch screens (the header stays open on phones and tablets).
 */
export function useScrollEvents(events: ScrollEvents, minWidth = 1024) {
  const ref = useRef(events);
  useEffect(() => {
    ref.current = events;
  });

  useEffect(() => {
    // Touch screens (iPad) never fold: there is no hover and scrolling back up to find
    // the pills again is not obvious there.
    const wide = window.matchMedia(`(min-width: ${minWidth}px) and (hover: hover) and (pointer: fine)`);
    let last = window.scrollY;
    let acc = 0;
    let dir = 0;
    let past: boolean | null = null;
    let collapsed = false;
    let raf = 0;

    const update = () => {
      raf = 0;
      const y = window.scrollY;
      const d = y - last;
      last = y;
      if (y > TOP !== past) {
        past = y > TOP;
        ref.current.pastTop?.(past);
      }
      if (y < DOWN || !wide.matches) {
        acc = 0;
        if (collapsed) {
          collapsed = false;
          ref.current.expand?.();
        }
        return;
      }
      const direction = Math.sign(d);
      if (!direction) return;
      if (direction !== dir) {
        acc = 0;
        dir = direction;
      }
      acc += Math.abs(d);
      if (acc < (direction > 0 ? DOWN : UP)) return;
      if (direction > 0 && !collapsed) {
        collapsed = true;
        ref.current.collapse?.();
      } else if (direction < 0 && collapsed) {
        collapsed = false;
        ref.current.expand?.();
      }
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    wide.addEventListener("change", update);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      wide.removeEventListener("change", update);
    };
  }, [minWidth]);
}
