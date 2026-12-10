"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { Play, X } from "lucide-react";
import { useT } from "@/components/LangProvider";

// The player (~200 kB) loads only when someone opens the video.
const MuxPlayer = dynamic(() => import("@mux/mux-player-react"), { ssr: false });

/**
 * Pitch video, played with Mux (NEXT_PUBLIC_MUX_PLAYBACK_ID).
 * - "card": a small glass card with a muted looping preview (an animated image Mux
 *   cuts from the same video), for the desktop hero.
 * - "button": a compact text button, for phones.
 * Either opens a full-screen <dialog>: black 90% backdrop (click to close), 64px of
 * padding, a 40px close button, the player in HijauLab colours with Mux tracking and
 * cookies turned off. The player unmounts on close, so playback stops.
 */
export function PitchVideo({ playbackId, variant }: { playbackId: string; variant: "card" | "button" }) {
  const { t } = useT();
  const ref = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time read of a media query
    setReduced(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }, []);

  const show = () => {
    ref.current?.showModal();
    setOpen(true);
  };
  const close = () => ref.current?.close();

  const preview = reduced
    ? `https://image.mux.com/${playbackId}/thumbnail.webp?width=400&time=2`
    : `https://image.mux.com/${playbackId}/animated.webp?width=400&start=0&end=6&fps=15`;

  return (
    <>
      {variant === "card" ? (
        <button
          type="button"
          onClick={show}
          className="group block w-[200px] overflow-hidden rounded-md bg-white/5 p-1.5 text-left shadow-[inset_0_0_0_1px_rgb(255_255_255/0.14)] backdrop-blur-md transition hover:bg-white/10"
        >
          <span className="relative block h-[112px] overflow-hidden rounded-[3px] bg-black/40">
            <img src={preview} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
            <span className="absolute inset-0 flex items-center justify-center">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#4ade80] text-[#0a120f] shadow-lg">
                <Play className="ml-0.5 h-4 w-4" fill="currentColor" aria-hidden="true" />
              </span>
            </span>
          </span>
          <span className="flex items-center gap-2 px-1 pb-0.5 pt-2 font-mono text-[11px] uppercase tracking-[0.05em] text-white/85">
            <span className="h-2 w-2 rounded-[1px] bg-[#4ade80]" />
            {t("video.watch")}
          </span>
        </button>
      ) : (
        <button
          type="button"
          onClick={show}
          className="inline-flex items-center gap-2 rounded-full border border-white/25 px-5 py-3 text-sm font-bold text-white transition hover:border-white"
        >
          <Play className="h-4 w-4" fill="currentColor" aria-hidden="true" />
          {t("video.watch")}
        </button>
      )}

      <dialog
        ref={ref}
        aria-label={t("video.title")}
        onClose={() => setOpen(false)}
        onClick={(e) => e.target === e.currentTarget && close()}
        className="video-dialog fixed inset-0 m-0 h-full max-h-none w-full max-w-none bg-black/90 p-4 sm:p-16"
      >
        <button
          type="button"
          onClick={close}
          aria-label={t("video.close")}
          className="absolute right-4 top-4 z-10 flex h-10 w-10 items-center justify-center rounded-[3px] text-[#eef5ef] transition hover:bg-white/10 sm:right-6 sm:top-6"
        >
          <X className="h-6 w-6" aria-hidden="true" />
        </button>
        <div className="pointer-events-none flex h-full w-full items-center justify-center">
          {open && (
            <MuxPlayer
              className="pointer-events-auto aspect-video w-full max-w-6xl"
              playbackId={playbackId}
              streamType="on-demand"
              autoPlay
              accentColor="#4ade80"
              primaryColor="#eef5ef"
              secondaryColor="transparent"
              disableTracking
              disableCookies
              title={t("video.title")}
              metadata={{ video_title: t("video.title") }}
            />
          )}
        </div>
      </dialog>
    </>
  );
}
