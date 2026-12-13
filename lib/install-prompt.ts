/**
 * Browser-side store for "install the app". Chrome and Edge fire
 * beforeinstallprompt once, often before React hydrates, so an inline script
 * in app/layout.tsx parks it on window.__hlInstall and this store picks it up.
 * Safari (iPhone) has no such event: the button explains Add to Home Screen.
 */
export type InstallEvent = Event & {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

type W = Window & { __hlInstall?: InstallEvent | null };

/** Inline script for the root layout: runs before hydration. */
export const EARLY_INSTALL_SCRIPT =
  "window.addEventListener('beforeinstallprompt',function(e){e.preventDefault();window.__hlInstall=e;});";

export type InstallState = { canPrompt: boolean; installed: boolean };

let state: InstallState = { canPrompt: false, installed: false };
const SERVER_STATE: InstallState = { canPrompt: false, installed: false };
const subs = new Set<() => void>();
let started = false;

function set(next: Partial<InstallState>) {
  state = { ...state, ...next };
  subs.forEach((f) => f());
}

function start() {
  if (started || typeof window === "undefined") return;
  started = true;
  const w = window as W;
  const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
  state = { canPrompt: Boolean(w.__hlInstall), installed: standalone };
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    w.__hlInstall = e as InstallEvent;
    set({ canPrompt: true });
  });
  window.addEventListener("appinstalled", () => {
    w.__hlInstall = null;
    set({ canPrompt: false, installed: true });
  });
  // The push service worker (public/sw.js) also makes the site installable.
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => {});
}

export function subscribeInstall(cb: () => void) {
  start();
  subs.add(cb);
  return () => subs.delete(cb);
}
export const getInstallState = () => {
  start();
  return state;
};
export const getServerInstallState = () => SERVER_STATE;

/** Shows the browser's install prompt. Returns false when none is available. */
export async function promptInstall(): Promise<boolean> {
  const w = window as W;
  const e = w.__hlInstall;
  if (!e) return false;
  await e.prompt();
  const { outcome } = await e.userChoice;
  w.__hlInstall = null;
  set({ canPrompt: false, installed: outcome === "accepted" ? true : state.installed });
  return true;
}
