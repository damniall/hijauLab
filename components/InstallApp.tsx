"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Check, Download, EllipsisVertical, Share, SquarePlus, X } from "lucide-react";
import { useT } from "./LangProvider";
import { getInstallState, getServerInstallState, promptInstall, subscribeInstall } from "@/lib/install-prompt";

function isIOS() {
  return /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

/** Step-by-step install help for browsers without an install prompt (Safari on iPhone, Firefox). */
function InstallHelp({ onClose }: { onClose: () => void }) {
  const { t } = useT();
  const ref = useRef<HTMLDialogElement>(null);
  const ios = isIOS();
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
    return () => d?.close();
  }, []);
  const steps = ios
    ? [
        { Icon: Share, text: t("install.ios1") },
        { Icon: SquarePlus, text: t("install.ios2") },
        { Icon: Check, text: t("install.ios3") },
      ]
    : [
        { Icon: EllipsisVertical, text: t("install.other1") },
        { Icon: Download, text: t("install.other2") },
        { Icon: Check, text: t("install.other3") },
      ];
  return (
    <dialog
      ref={ref}
      aria-labelledby="install-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      className="m-auto w-[min(92vw,26rem)] rounded-2xl border border-line bg-surface p-0 text-ink backdrop:bg-black/40"
    >
      <div className="space-y-4 p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="install-title" className="text-lg font-bold">{t("install.title")}</h2>
            <p className="text-sm text-muted">{t("install.intro")}</p>
          </div>
          <button type="button" onClick={onClose} aria-label={t("install.close")} className="rounded-full p-1 text-muted hover:text-ink">
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        <ol className="space-y-3">
          {steps.map((s, i) => (
            <li key={i} className="flex items-center gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-light text-brand-dark">
                <s.Icon className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="text-sm">
                <span className="font-semibold">{i + 1}.</span> {s.text}
              </span>
            </li>
          ))}
        </ol>
        <p className="text-xs text-muted">{ios ? t("install.iosNote") : t("install.otherNote")}</p>
        <button type="button" onClick={onClose} className="btn-primary w-full">{t("install.ok")}</button>
      </div>
    </dialog>
  );
}

/**
 * "Download app" button. Chrome and Edge open their own install prompt;
 * elsewhere it shows how to add HijauLab to the home screen. Hidden once the
 * app runs installed. `variant="menu"` is the row in the phone menu panel.
 */
export function InstallApp({ variant = "pill" }: { variant?: "pill" | "menu" }) {
  const { t } = useT();
  const { canPrompt, installed } = useSyncExternalStore(subscribeInstall, getInstallState, getServerInstallState);
  const [help, setHelp] = useState(false);
  if (installed) return null;

  async function onClick() {
    if (canPrompt && (await promptInstall())) return;
    setHelp(true);
  }

  const label = t("install.cta");
  return (
    <>
      {variant === "menu" ? (
        <button type="button" onClick={onClick} className="nav-menu-item nav-menu-install w-full">
          <Download className="h-4 w-4" aria-hidden="true" />
          {label}
        </button>
      ) : (
        <button type="button" onClick={onClick} aria-label={label} title={label} className="nav-pill nav-pill-sm mr-1.5 hidden items-center gap-1.5 lg:flex">
          <Download className="h-4 w-4" aria-hidden="true" />
          <span className="hidden xl:inline">{label}</span>
        </button>
      )}
      {help && <InstallHelp onClose={() => setHelp(false)} />}
    </>
  );
}
