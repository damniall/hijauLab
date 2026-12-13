"use client";

import { useCallback, useEffect, useState } from "react";
import { BellOff, BellRing } from "lucide-react";
import { useT } from "./LangProvider";

const KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";

type State = "loading" | "unsupported" | "ios" | "blocked" | "off" | "on";

function keyBytes(base64: string) {
  const padded = (base64 + "=".repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(padded);
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

async function saveSub(sub: PushSubscription, lang: string) {
  const json = sub.toJSON();
  const res = await fetch("/api/push", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ endpoint: json.endpoint, keys: json.keys, lang }),
  });
  return res.ok;
}

/**
 * Web push opt-in for "new idea" notifications (public/sw.js shows them).
 * iPhone and iPad only allow push for a site added to the Home Screen, so
 * there it explains that step instead of a button that cannot work.
 */
export function PushToggle() {
  const { t, lang } = useT();
  const [state, setState] = useState<State>("loading");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const check = useCallback(async () => {
    const supported = KEY && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
    if (!supported) {
      const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
      setState(KEY && ios ? "ios" : "unsupported");
      return;
    }
    if (Notification.permission === "denied") return setState("blocked");
    const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" });
    const sub = await reg.pushManager.getSubscription();
    if (sub && Notification.permission === "granted") {
      // Keep the stored language in step with the site language.
      void saveSub(sub, lang);
      setState("on");
    } else setState("off");
  }, [lang]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reads browser push state once
    check().catch(() => setState("unsupported"));
  }, [check]);

  async function turnOn() {
    setBusy(true);
    setError(null);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setState(permission === "denied" ? "blocked" : "off");
        return;
      }
      const reg = await navigator.serviceWorker.ready;
      // Some browsers never settle subscribe() when their push service is unreachable.
      const subscribe = reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(KEY) });
      const timeout = new Promise<never>((_, reject) => setTimeout(() => reject(new Error("timeout")), 20_000));
      const sub = (await reg.pushManager.getSubscription()) ?? (await Promise.race([subscribe, timeout]));
      if (!(await saveSub(sub, lang))) throw new Error("save");
      setState("on");
    } catch {
      setError(t("push.failed"));
    } finally {
      setBusy(false);
    }
  }

  async function turnOff() {
    setBusy(true);
    setError(null);
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (sub) {
        await fetch("/api/push", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ endpoint: sub.endpoint }) });
        await sub.unsubscribe();
      }
      setState("off");
    } finally {
      setBusy(false);
    }
  }

  if (state === "loading" || state === "unsupported") return null;

  return (
    <section aria-labelledby="push-title" className="card flex flex-col gap-3 sm:flex-row sm:items-center">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-light text-brand-dark">
        {state === "on" ? <BellRing className="h-5 w-5" aria-hidden="true" /> : <BellOff className="h-5 w-5" aria-hidden="true" />}
      </span>
      <div className="min-w-0 flex-1">
        <h2 id="push-title" className="font-bold">{t("push.title")}</h2>
        <p className="text-sm text-muted">
          {state === "on" ? t("push.enabled") : state === "blocked" ? t("push.blocked") : state === "ios" ? t("push.ios") : t("push.hint")}
        </p>
        {error && <p role="alert" className="mt-1 text-sm text-red-700">{error}</p>}
      </div>
      {state === "off" && (
        <button type="button" onClick={turnOn} disabled={busy} className="btn-primary shrink-0">
          {busy ? t("push.working") : t("push.on")}
        </button>
      )}
      {state === "on" && (
        <button type="button" onClick={turnOff} disabled={busy} className="btn-outline shrink-0">
          {busy ? t("push.working") : t("push.off")}
        </button>
      )}
    </section>
  );
}
