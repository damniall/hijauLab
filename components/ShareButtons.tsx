"use client";

import { useState, useSyncExternalStore } from "react";
import { Check, Link2, MessageCircle, Share2 } from "lucide-react";
import { useT } from "./LangProvider";

const noop = () => () => {};
const canShare = () => typeof navigator !== "undefined" && typeof navigator.share === "function";

/**
 * Share a link: the phone's own share sheet (when the browser has one),
 * WhatsApp, and copy link. `message` goes before the link in WhatsApp and the
 * share sheet.
 */
export function ShareButtons({ url, title, message, className = "" }: { url: string; title: string; message: string; className?: string }) {
  const { t } = useT();
  const native = useSyncExternalStore(noop, canShare, () => false);
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt(t("share.copyLink"), url);
    }
  };

  return (
    <div className={`flex flex-wrap gap-2 ${className}`}>
      {native && (
        <button
          type="button"
          className="btn-primary px-3 py-1.5 text-xs"
          onClick={() => navigator.share({ title, text: message, url }).catch(() => {})}
        >
          <Share2 className="h-3.5 w-3.5" aria-hidden="true" /> {t("share.native")}
        </button>
      )}
      <a
        href={`https://wa.me/?text=${encodeURIComponent(`${message} ${url}`)}`}
        target="_blank"
        rel="noreferrer"
        className={`${native ? "btn-outline" : "btn-primary"} px-3 py-1.5 text-xs`}
      >
        <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" /> WhatsApp
      </a>
      <button type="button" className="btn-outline px-3 py-1.5 text-xs" onClick={copy}>
        {copied ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Link2 className="h-3.5 w-3.5" aria-hidden="true" />}
        {copied ? t("dash.copied") : t("share.copyLink")}
      </button>
    </div>
  );
}
