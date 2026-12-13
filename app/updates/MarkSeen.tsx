"use client";

import { useEffect } from "react";
import { UPDATES_SEEN_COOKIE, UPDATES_SEEN_EVENT } from "@/lib/updates";

/**
 * Records this visit so the header bell resets. Written from the browser,
 * not a server action, so this page keeps its "New" marks until you leave.
 */
export function MarkSeen() {
  useEffect(() => {
    document.cookie = `${UPDATES_SEEN_COOKIE}=${encodeURIComponent(new Date().toISOString())}; path=/; max-age=31536000; samesite=lax`;
    window.dispatchEvent(new Event(UPDATES_SEEN_EVENT));
  }, []);
  return null;
}
